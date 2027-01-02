# Changelog

All notable changes to `@email-validation/astro`. Semantic Versioning.

## [1.2.3] - 2027-01-02

- An answer counts only when it is about the address that was asked and has a status and an action of ours. Any other is
  `unexpected_response`: the address counts as not checked, and `failOpen` decides. Before, its verdict was taken for the
  address that was asked. Our API does not send such an answer. Please update to 1.2.3.

## [1.2.2] - 2027-01-01

- The instructions in the download now install the package from npm. No change in the code. Please update to
  1.2.2.

## [1.2.1] - 2026-12-30

- Clearer documentation of `onResult`. Please do not log `didYouMean` or `message`.

## [1.2.0] - 2026-12-29

### Added

- `stopOnRemove`: also refuses every address whose result has the action `remove`, whatever its status and whatever
  `stopOn` says. A known spam trap or complainer is `valid` with the action `remove`; the person gets the code
  `email_refused` and a neutral sentence. An `unknown` result is never refused by it. It is off unless you set it, so
  an update alone refuses nobody else. To turn it on: `emailValidationMiddleware({ paths, stopOnRemove: true })`;
  `withEmailValidation` and `createEmailCheck` take it too. An outcome now also has `action`.

## [1.1.0] - 2026-12-26

### Security

- Security fixes. Please update to 1.1.0.

### Changed

- **The middleware now also checks a form that calls an action** (`?_action=`) on a path you list. Does your action check
  the address itself, with this package's `createEmailCheck`? It then gets the answer of the same request, and nothing is
  charged twice. The address **is** checked, and charged, twice when the middleware runs apart from the action (the edge
  middleware of a hosting adapter, or a runtime without `AsyncLocalStorage`), when the action changes the address first (a
  schema with `toLowerCase()`, for example), or when it checks in another way. **To turn the new check off:** `actionForms: 'leave'`, only where every action on those
  pages checks the address itself.
- **A refused form sent without JavaScript gets our short text with HTTP 422**, not your action's own message. `onStop`
  gives your own answer. Forms that Astro's client sends to `/_actions/` stay with the action, as before.
- **The check runs before your action's own captcha or rate limit.** A robot's posts that your action refused for free can now
  use a credit each. Give the key a daily cap in the dashboard: it is the most a day can cost.
- **A form with two different addresses in the field** (several inputs named `email`) is refused as an address that cannot
  receive email, also when its action takes a list. `field` can name another field, or `actionForms: 'leave'` leaves it.

## [1.0.6] - 2026-12-25

- Security fixes. Please update to 1.0.6.

## [1.0.5] - 2026-12-25

- Security fixes. Please update to 1.0.5.

## [1.0.4] - 2026-12-24

- Your server's log now says when addresses are not checked because of the API key or the credits, at most once an hour.
- Security fixes. Please update to 1.0.4.

## [1.0.2] - 2026-12-22

- Security fixes. Please update to 1.0.2.

## [1.0.1] - 2026-12-22

### Security

- Security fixes. Please update to 1.0.1.

### Changed

- Needs Astro 7.2.8 or later: the peer range is `^7.2.8` (was `^7.0.0`). On an older one, run `npm install astro@7`.
  This package's code is unchanged.

## [1.0.0] - 2026-11-27

First version, for Astro 7 (peer `astro ^7.0.0`: the version run; Astro 5 and 6 can be added after a run).

- `withEmailValidation(handler, options)`: checks the address of an endpoint's request (a JSON body, a URL-encoded or
  multipart form, read from a clone) and refuses a stopped one with 422.
- `emailValidationMiddleware({ paths, … })`: the same for the listed paths, with the outcome in
  `context.locals.emailCheck`; Astro actions are left to their handler.
- `createEmailCheck(options)`: the check on its own, for an action's handler or a page.
- Stops `invalid` and `disposable` by default; fails open; never logs the address or the key.
