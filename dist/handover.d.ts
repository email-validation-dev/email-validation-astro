/**
 * One request, one paid check: the middleware checked the address of a form that Astro then gives to an action (or a
 * page) whose own code checks it again with `createEmailCheck`. That second call gets the answer of the first.
 *
 * The answer belongs to the request it was paid for: it lies in that request's own async context, never in anything two
 * requests share, so no other visitor's request can take it. It is given once, only for the same address, key and
 * host, and is gone when the route has answered. The second check still decides by its own options. A runtime without
 * `AsyncLocalStorage` has no such context: there both check.
 */
import type { FetchFn } from './check.ts';
/** Runs one request with a place of its own for the answer, which is emptied when the request is done. */
export declare function forOneRequest<T>(work: () => Promise<T>): Promise<T>;
/** For the middleware's check: leaves a copy of a result for the rest of this request. */
export declare function leaving(fetch: FetchFn | undefined): FetchFn;
/** For `createEmailCheck`: takes the result this request already has, once, or asks. */
export declare function taking(fetch: FetchFn | undefined): FetchFn;
