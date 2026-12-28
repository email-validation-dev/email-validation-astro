function requestContext() {
    try {
        // asked of the runtime, not imported: the package stays free of Node.js modules
        const runtime = process;
        const hooks = runtime.getBuiltinModule?.('node:async_hooks');
        return hooks ? new hooks.AsyncLocalStorage() : null;
    }
    catch {
        return null;
    }
}
const context = requestContext();
/** What a check is about: the host, the key and the address. Null for anything but our own call. */
function nameOf(url, init) {
    try {
        const { email } = JSON.parse(String(init.body));
        const { Authorization } = init.headers;
        return typeof email === 'string' && Authorization ? JSON.stringify([url, Authorization, email]) : null;
    }
    catch {
        return null;
    }
}
function drop(slot) {
    const left = slot.answer?.response.body;
    slot.answer = null;
    left?.cancel().catch(() => { });
}
/** Runs one request with a place of its own for the answer, which is emptied when the request is done. */
export async function forOneRequest(work) {
    if (!context)
        return work();
    const slot = { answer: null };
    try {
        return await context.run(slot, work);
    }
    finally {
        drop(slot);
    }
}
const real = (fetch) => fetch ?? ((url, init) => globalThis.fetch(url, init));
/** For the middleware's check: leaves a copy of a result for the rest of this request. */
export function leaving(fetch) {
    return async (url, init) => {
        const response = await real(fetch)(url, init);
        const slot = context?.getStore();
        const name = nameOf(url, init);
        if (slot && name && response.status === 200)
            slot.answer = { name, response: response.clone() };
        return response;
    };
}
/** For `createEmailCheck`: takes the result this request already has, once, or asks. */
export function taking(fetch) {
    return async (url, init) => {
        const slot = context?.getStore();
        const answer = slot?.answer;
        if (slot && answer && answer.name === nameOf(url, init)) {
            slot.answer = null;
            return answer.response;
        }
        return real(fetch)(url, init);
    };
}
