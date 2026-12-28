/**
 * `@email-validation/astro`: check the email address of a form post on an Astro server (on-demand rendered: an
 * endpoint, an action or a page; Astro 7) with the email-validation.org API before your code runs. No Astro
 * import: an endpoint and a middleware are plain functions of Astro's context. Server only: the key comes from
 * `EV_API_KEY` or the `apiKey` option.
 *
 * - `withEmailValidation(handler, options)`: wraps an endpoint (`export const POST = …`);
 * - `emailValidationMiddleware(options)`: the same for the paths you list, in `src/middleware.ts`;
 * - `createEmailCheck(options)`: the check on its own, for an action's handler or a page's frontmatter.
 */
import { createEmailCheck as createCheck } from './check.js';
import { createGuard } from './guard.js';
import { forOneRequest, leaving, taking } from './handover.js';
import { PACKAGE } from './version.js';
export { DEFAULT_MAX_BODY_BYTES } from './body.js';
export { API_ORIGINS, DEFAULT_API_TIMEOUT, DEFAULT_STOP_ON, DEFAULT_TIMEOUT_MS, describeOutcome, MESSAGES, NEVER_STOP_REASONS, STATUSES, STOPPABLE, UNAVAILABLE, } from './check.js';
export { stopResponse } from './guard.js';
export { PACKAGE, USER_AGENT, VERSION } from './version.js';
/**
 * A check for one address, for an action's handler or a page's frontmatter: `await checkEmail(email)`. It never throws for
 * a check that fails (see `EmailCheckOutcome`); it throws at construction for a wrong option. Where
 * {@link emailValidationMiddleware} has just checked the same address of the same request, its answer is used and nothing
 * is charged again.
 */
export function createEmailCheck(options = {}) {
    // a wrong option is refused by the check itself, in its own words
    const fetch = options?.fetch;
    if (options === null || typeof options !== 'object' || (fetch !== undefined && typeof fetch !== 'function')) {
        return createCheck(options);
    }
    return createCheck({ ...options, fetch: taking(fetch) });
}
/**
 * Wraps an endpoint: `export const POST = withEmailValidation(async (context, outcome) => { … })`. A request with a
 * checked method (default POST) is checked first, from a clone of its body (your endpoint still reads
 * `request.formData()` or `request.json()` as usual); a stopped one gets the refusal (`stopResponse`: 422, JSON for a
 * JSON request, else text; or your `onStop`) and your endpoint does not run. Every other request reaches your endpoint
 * unchanged, with the outcome as a second argument (`null` for a method that is not checked).
 */
export function withEmailValidation(handler, options = {}) {
    if (typeof handler !== 'function')
        throw new TypeError(`${PACKAGE}: the handler must be a function.`);
    const guard = createGuard(options);
    return async (context) => {
        const request = context?.request;
        if (!(request instanceof Request))
            throw new TypeError(`${PACKAGE}: the endpoint was called without a request.`);
        if (!guard.covers(request))
            return handler(context, null);
        const outcome = await guard.inspect(request);
        if (outcome.stop)
            return guard.refuse(outcome, request);
        return handler(context, outcome);
    };
}
/**
 * An action's RPC route: `/_actions/<name>`, under the site's `base` too (Astro's client posts to
 * `${base}/_actions/<name>`), so any `_actions` path segment.
 */
const ACTIONS_SEGMENT = /(^|\/)_actions(\/|$)/;
/** Astro's query parameter for an HTML form posted to an action (`ACTION_QUERY_PARAMS.actionName`). */
export const ACTION_QUERY_PARAM = '_action';
/** Astro runs an action for `?_action=` only on a POST of a form; with anything else the parameter means nothing. */
function isActionForm(request) {
    const type = ((request.headers.get('content-type') ?? '').split(';')[0] ?? '').trim().toLowerCase();
    return request.method === 'POST' && ['application/x-www-form-urlencoded', 'multipart/form-data'].includes(type);
}
/**
 * Middleware for `src/middleware.ts`: `export const onRequest = emailValidationMiddleware({ paths: ['/api/signup'] })`
 * (or inside Astro's `sequence(…)`). A checked request to a listed path is checked first; a stopped one gets the
 * refusal and the route does not run; otherwise the route runs with the outcome in `context.locals.emailCheck`
 * (`null` when the request was not checked). A form posted to an action (`?_action=`) is checked too, unless
 * `actionForms` is `leave`; an action that then calls `createEmailCheck` for the same address gets the same answer.
 */
export function emailValidationMiddleware(options) {
    if (options === null || typeof options !== 'object')
        throw new TypeError(`${PACKAGE}: options must be an object.`);
    const { paths, actionForms = 'check', ...rest } = options;
    if (actionForms !== 'leave' && actionForms !== 'check') {
        throw new TypeError(`${PACKAGE}: actionForms must be 'leave' or 'check'.`);
    }
    if (!Array.isArray(paths) || paths.length === 0) {
        throw new TypeError(`${PACKAGE}: paths must list the paths to check (for example ['/api/signup']).`);
    }
    for (const p of paths) {
        if (p instanceof RegExp)
            continue;
        if (typeof p !== 'string' || !p.startsWith('/'))
            throw new TypeError(`${PACKAGE}: each path must start with /.`);
        if (ACTIONS_SEGMENT.test(p)) {
            throw new TypeError(`${PACKAGE}: ${p} is an Astro action: check inside the action with createEmailCheck.`);
        }
    }
    const { fetch } = rest;
    const guard = createGuard(fetch === undefined || typeof fetch === 'function' ? { ...rest, fetch: leaving(fetch) } : rest);
    const listed = (pathname) => paths.some((p) => (typeof p === 'string' ? p === pathname : p.test(pathname)));
    return async (context, next) => {
        const request = context?.request;
        if (!(request instanceof Request))
            throw new TypeError(`${PACKAGE}: the middleware was called without a request.`);
        const url = context.url instanceof URL ? context.url : new URL(request.url);
        const locals = (context.locals ?? {});
        const isAction = ACTIONS_SEGMENT.test(url.pathname) ||
            (actionForms === 'leave' && url.searchParams.has(ACTION_QUERY_PARAM) && isActionForm(request));
        if (isAction || !listed(url.pathname) || !guard.covers(request)) {
            locals.emailCheck = null;
            return next();
        }
        return forOneRequest(async () => {
            const outcome = await guard.inspect(request);
            if (outcome.stop)
                return guard.refuse(outcome, request);
            locals.emailCheck = outcome;
            return next();
        });
    };
}
