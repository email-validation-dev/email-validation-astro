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
import { type EmailCheckOptions, type EmailCheckOutcome } from './check.ts';
import { type GuardOptions } from './guard.ts';
export { type BodyOptions, DEFAULT_MAX_BODY_BYTES, type ParsedBody } from './body.ts';
export { type Action, API_ORIGINS, DEFAULT_API_TIMEOUT, DEFAULT_STOP_ON, DEFAULT_TIMEOUT_MS, describeOutcome, type EmailCheckOptions, type EmailCheckOutcome, type FetchFn, MESSAGES, NEVER_STOP_REASONS, type Region, STATUSES, STOPPABLE, type Status, type StoppableStatus, UNAVAILABLE, type Unchecked, type Verdict, } from './check.ts';
export { type GuardOptions, type OnStop, stopResponse } from './guard.ts';
export { PACKAGE, USER_AGENT, VERSION } from './version.ts';
/**
 * A check for one address, for an action's handler or a page's frontmatter: `await checkEmail(email)`. It never throws for
 * a check that fails (see `EmailCheckOutcome`); it throws at construction for a wrong option. Where
 * {@link emailValidationMiddleware} has just checked the same address of the same request, its answer is used and nothing
 * is charged again.
 */
export declare function createEmailCheck(options?: EmailCheckOptions): (email: unknown) => Promise<EmailCheckOutcome>;
/** The part of Astro's `APIContext` that is read: `request`, and `locals` for the middleware. */
export interface ContextLike {
    request: Request;
    locals?: object;
}
/**
 * Wraps an endpoint: `export const POST = withEmailValidation(async (context, outcome) => { … })`. A request with a
 * checked method (default POST) is checked first, from a clone of its body (your endpoint still reads
 * `request.formData()` or `request.json()` as usual); a stopped one gets the refusal (`stopResponse`: 422, JSON for a
 * JSON request, else text; or your `onStop`) and your endpoint does not run. Every other request reaches your endpoint
 * unchanged, with the outcome as a second argument (`null` for a method that is not checked).
 */
export declare function withEmailValidation<C extends ContextLike>(handler: (context: C, outcome: EmailCheckOutcome | null) => Response | Promise<Response>, options?: GuardOptions): (context: C) => Promise<Response>;
export interface MiddlewareOptions extends GuardOptions {
    /**
     * The paths whose requests are checked (`url.pathname`): an exact path such as `/api/signup`, or a RegExp. Required.
     * Never Astro's `/_actions/` routes (under any `base`): an action's client expects the action's own answer, so check inside its
     * handler with `createEmailCheck` instead.
     */
    paths: readonly (string | RegExp)[];
    /**
     * What to do with a form posted to a listed path with Astro's `?_action=`. `check` (default since 1.1.0): it is checked
     * like any other, because a visitor can add that parameter to any address. `leave`: it goes on unchecked; only for
     * pages whose actions all check the address themselves.
     */
    actionForms?: 'leave' | 'check';
}
/** Astro's query parameter for an HTML form posted to an action (`ACTION_QUERY_PARAMS.actionName`). */
export declare const ACTION_QUERY_PARAM = "_action";
/**
 * Middleware for `src/middleware.ts`: `export const onRequest = emailValidationMiddleware({ paths: ['/api/signup'] })`
 * (or inside Astro's `sequence(…)`). A checked request to a listed path is checked first; a stopped one gets the
 * refusal and the route does not run; otherwise the route runs with the outcome in `context.locals.emailCheck`
 * (`null` when the request was not checked). A form posted to an action (`?_action=`) is checked too, unless
 * `actionForms` is `leave`; an action that then calls `createEmailCheck` for the same address gets the same answer.
 */
export declare function emailValidationMiddleware(options: MiddlewareOptions): (context: ContextLike & {
    url?: URL;
}, next: () => Promise<Response>) => Promise<Response>;
