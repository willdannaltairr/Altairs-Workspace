export class HttpError extends Error {
    constructor(operation, status) {
        super(`${operation} failed with HTTP ${status}`);
        this.name = 'HttpError';
        this.operation = operation;
        this.status = status;
    }
}

/** Reads a response body as text and aborts once it exceeds `maxBytes`. */
export async function readTextBounded(response, maxBytes) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let received = 0;
    let text = '';
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > maxBytes) {
            await reader.cancel();
            throw new Error(`Response exceeded ${maxBytes} bytes`);
        }
        text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
}

export async function fetchText(fetchImpl, operation, url, { headers, maxBytes, timeoutMs = 10_000, signal } = {}) {
    const response = await fetchImpl(url, {
        headers,
        redirect: 'follow',
        signal: combineSignals(signal, timeoutMs),
    });
    if (!response.ok) {
        await response.body?.cancel();
        throw new HttpError(operation, response.status);
    }
    return readTextBounded(response, maxBytes);
}

const TIMEOUT_MESSAGE = 'The operation was aborted due to timeout';

/** A DOMException named TimeoutError, or a plain Error with that name where DOMException does not exist. */
export function timeoutError(message = TIMEOUT_MESSAGE) {
    if (typeof DOMException === 'function') return new DOMException(message, 'TimeoutError');
    const error = new Error(message);
    error.name = 'TimeoutError';
    return error;
}

// Hermes has neither AbortSignal.timeout nor AbortSignal.any, so each is detected on every call and
// rebuilt from AbortController where it is missing. On Node the native functions are used as before.

/** A signal that aborts as soon as one of `signals` does, with that signal's reason. */
export function anySignal(signals) {
    if (typeof globalThis.AbortSignal?.any === 'function') return AbortSignal.any(signals);
    const controller = new AbortController();
    const done = signals.find((signal) => signal.aborted);
    if (done) {
        controller.abort(done.reason);
        return controller.signal;
    }
    const onAbort = (event) => {
        for (const signal of signals) signal.removeEventListener('abort', onAbort);
        controller.abort(event.target.reason);
    };
    for (const signal of signals) signal.addEventListener('abort', onAbort);
    return controller.signal;
}

/** `signal` (if any) combined with a timeout that aborts with a TimeoutError after `timeoutMs`. */
export function combineSignals(signal, timeoutMs) {
    if (typeof globalThis.AbortSignal?.timeout === 'function' && typeof AbortSignal.any === 'function') {
        const timeout = AbortSignal.timeout(timeoutMs);
        return signal ? AbortSignal.any([signal, timeout]) : timeout;
    }
    const controller = new AbortController();
    if (signal?.aborted) {
        controller.abort(signal.reason);
        return controller.signal;
    }
    const onAbort = () => {
        clearTimeout(timer);
        controller.abort(signal.reason);
    };
    const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        controller.abort(timeoutError());
    }, timeoutMs);
    signal?.addEventListener('abort', onAbort, { once: true });
    return controller.signal;
}
