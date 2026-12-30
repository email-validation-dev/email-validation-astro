# email-validation.org for Astro

Check the email address of a sign-up, contact or newsletter form on an Astro server (Astro 7.4.14 or later) with the
[email-validation.org](https://email-validation.org) API before your code runs: in an endpoint, in middleware for the
paths you list, or inside an action's handler. The route must be rendered on demand (an adapter, and
`export const prerender = false` unless your output is `server`): a prerendered page never sees a form post.

The package imports nothing from Astro and has no dependencies. Install it in your Astro project:

```bash
npm install @email-validation/astro
```

- **Server only.** The key is read from `EV_API_KEY` on the server (or the `apiKey` option, for example from
  `astro:env/server`, with `region` beside it). Never import it in a client script: in a browser bundle the package throws at once.
- **Fails open.** If our API cannot answer (timeout, network, our error, no key, a 429 pause), the request goes on as
  if the address were fine. `failOpen: false` refuses instead, with status 503.
- **Stops `invalid` and `disposable` by default** (`stopOn` changes it; `stopOnRemove: true` also stops
  known spam traps and complainers, which are `valid` with the action `remove`; an `unknown` caused by our
  own timeout or error never stops anyone).
- **Says when it cannot check.** With a missing or refused key, or no credits left, every address goes through and your
  server's log has one line, at most one an hour from each running instance, that starts with
  `email-validation.org: addresses are not checked`.
- **Never logs the address or the key.** The address and the key never reach a log, an error or the outcome you get (only the
  suggested correction, in `didYouMean` and in our own `message`, is an address: show it, do not log it).

## Quickstart: an endpoint

```ts
// src/pages/api/signup.ts
import type { APIRoute } from 'astro';
import { withEmailValidation } from '@email-validation/astro';

export const prerender = false;

export const POST: APIRoute = withEmailValidation(async ({ request }) => {
  const data = await request.formData(); // the body is still unread: the check read a clone
  // … create the account
  return Response.json({ ok: true });
}, { stopOnRemove: true });
```

A stopped address gets HTTP 422 (`Cache-Control: no-store`): `{"error":{"code","message","status"}}` for a JSON
request (or one that accepts JSON), else the message as plain text; `onStop(outcome, request)` returns your own
Response instead. `code` is `email_invalid`, `email_disposable`, `email_catch_all` or `email_unknown`. An address stopped only by
`stopOnRemove` has the code `email_refused` and a null `status`. With
`failOpen: false`, a check that cannot finish is refused with HTTP 503 and `email_unavailable` instead.

## Middleware for several paths

```ts
// src/middleware.ts
import { emailValidationMiddleware } from '@email-validation/astro';

export const onRequest = emailValidationMiddleware({
  paths: ['/api/signup', /^\/api\/invite\//],
  stopOnRemove: true,
});
// or inside Astro's sequence(…) with your own middleware
```

A POST to a listed path (`url.pathname`, exact, or a RegExp) is checked first; a stopped one is refused before the
route runs; otherwise the route runs with the outcome in `context.locals.emailCheck` (`Astro.locals.emailCheck` in an
`.astro` page; `null` when the request was not checked). For the types:

```ts
// src/env.d.ts
declare namespace App {
  interface Locals {
    emailCheck?: import('@email-validation/astro').EmailCheckOutcome | null;
  }
}
```

A form posted to a listed path with Astro's `?_action=` is checked too (since 1.1.0), because a visitor can add that
parameter to any address; a refused one gets the middleware's answer, not the action's. An action that checks the same
address itself with `createEmailCheck` gets the answer of the same request, so nothing is charged twice. Both check, and
both are charged, when the middleware runs apart from the action (the edge middleware of a hosting adapter, or a runtime
without `AsyncLocalStorage`), or when the action changes the address first (a schema with `toLowerCase()`). The check runs
before the action's own captcha or rate limit: give the key a daily cap. **Do all actions on these pages check the address themselves? `actionForms:
'leave'`** leaves such forms to them. An action's own route (an `_actions` path, under any `base`) is never checked by the
middleware, as its client expects the action's own answer: it throws at construction or goes on unchecked.

## In an action

```ts
// src/actions/index.ts
import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { createEmailCheck } from '@email-validation/astro';

const checkEmail = createEmailCheck({ stopOnRemove: true }); // once per module: a 429 pause is shared by its requests

export const server = {
  newsletter: defineAction({
    accept: 'form',
    input: z.object({ email: z.email() }),
    handler: async ({ email }) => {
      const outcome = await checkEmail(email);
      if (outcome.stop) throw new ActionError({ code: 'BAD_REQUEST', message: outcome.message ?? undefined });
      // …
    },
  }),
};
```

The same `checkEmail(value)` works in a page's frontmatter that handles its own form post
(`if (Astro.request.method === 'POST')`).

## Options

`withEmailValidation(handler, options)`, `emailValidationMiddleware(options)` and `createEmailCheck(options)`:

| Option | Default | What it does |
|---|---|---|
| `apiKey` | `EV_API_KEY` | your key; pass `region` beside it (keys need the "Validate addresses" permission) |
| `region` | `EV_REGION`, else `us` | `eu` sends checks to `https://api-eu.email-validation.org` (EU data residency; same key and credits); nothing is checked with any other value, a blank one too |
| `stopOn` | `['invalid', 'disposable']` | the statuses that stop: any of `invalid`, `disposable`, `catch_all`, `unknown`; `[]` stops nothing |
| `stopOnRemove` | `false` | `true`, as in the samples above, also stops every result with the action `remove`, whatever its status and whatever `stopOn` says: a known spam trap or complainer is `valid` with `remove`. An `unknown` result is never stopped by it |
| `failOpen` | `true` | `false`: a check that cannot finish refuses with 503 and `email_unavailable` |
| `timeoutMs` | `8000` | how long the request waits for our answer; nothing is retried |
| `apiTimeout` | `5` | seconds our API may spend on the check (5 to 15) |
| `messages` | the package's | your own sentences, by verdict (`invalid`, `disposable`, `refused`, `catch_all`, `unknown`, `unavailable`) |
| `onResult` | none | called once with each outcome: never the checked address or the key, but the suggested correction in `didYouMean` and in our own `message` is an address too, so do not log these two; its errors are ignored |
| `fetch` | global `fetch` | for tests |

The endpoint wrapper and the middleware also take `field` (the form field or JSON key, default `email`, or a function
of the parsed body), `maxBodyBytes` (default 1 MiB; a larger body goes through unchecked), `methods` (default
`['POST']`) and `onStop`; the middleware needs `paths` and takes `actionForms`
(default `check`; `leave`: a form with `?_action=` goes on unchecked).

## What it does

One `POST /v1/validate` per checked request, to `https://api.email-validation.org` (or the EU host) only, with
`Authorization: Bearer <key>`, `User-Agent: email-validation-astro/<version>`, the body `{"email": …, "timeout": 5}`,
and redirects never followed. The body is read from `request.clone()`, so your route (and an action's own clone) reads
it as usual. JSON is read under every content type, as `request.json()` does. Not an address, no field, a body that is
neither JSON nor a form, an encoded or oversized one: nothing is sent and the request goes on. A file, or a list
with an `@` in it (two different addresses too), is refused unless `stopOn` is empty and `stopOnRemove` is off. After a 429 or 503 no
check is sent for the `Retry-After` time (30 seconds without one, at most 300).
The outcome never holds the checked address or the key; `didYouMean` and our own `message` can hold the corrected one.

## Versions tested

On 2026-11-26, Astro 7.4.10 with `@astrojs/node` 11.1.12 (`output: 'server'`, standalone) on Node.js 24.22.3: the
four files above as written, with the package installed from its packed tarball, built by `astro build` and served by
the built server (our API stubbed). The endpoint refused `invalid` and `disposable` addresses with 422 (text for a
form, JSON for a JSON request) and ran for a valid one with its body unread; the middleware refused on a listed path
and set `locals.emailCheck` otherwise; the action answered `BAD_REQUEST` with the message for an invalid address.
The same on 2026-12-24 with Astro 7.4.14, the lowest it takes, and 7.5.2.
Astro 5 and 6 were not run, so the peer range is `astro ^7.4.14`; a later 1.0.x can widen it after the same run on
them.

**Have an Astro 7 older than 7.4.14? Update it: `npm install astro@7`.** Older versions have [published
weaknesses](https://github.com/withastro/astro/security/advisories), in Astro itself and not in
this package.

## Without `process.env`: pass the key and the region together

The package reads `EV_API_KEY` and `EV_REGION` from `process.env` only. Where your settings come from the framework
(on Cloudflare, for example), pass both:

```ts
import { EV_API_KEY } from 'astro:env/server';
import { createEmailCheck } from '@email-validation/astro';

const checkEmail = createEmailCheck({ apiKey: EV_API_KEY, region: 'eu', stopOnRemove: true }); // or 'us'
```

With the key alone, the package says once in the log that no region was given, and checks in the US. With a blank region
nothing is checked.

## Licence

MIT: see [LICENSE](LICENSE) (copyright Email Validation LLC).
