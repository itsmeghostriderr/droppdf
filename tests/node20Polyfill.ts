import { createRequire } from 'node:module';

type PromiseWithResolversFn = <T>() => {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
};

// pdfjs-dist v6 relies on Promise.withResolvers (Node 22+) and process.getBuiltinModule (Node 20.16+).
// Polyfill them cleanly when absent so tests run identically on Node 20.
if (
  typeof (Promise as unknown as { withResolvers?: PromiseWithResolversFn }).withResolvers !==
  'function'
) {
  (Promise as unknown as { withResolvers: PromiseWithResolversFn }).withResolvers = function <T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

const proc = process as unknown as { getBuiltinModule?: (id: string) => unknown };
if (typeof proc.getBuiltinModule !== 'function') {
  const req = createRequire(import.meta.url);
  proc.getBuiltinModule = (id: string) => req(id.startsWith('node:') ? id : `node:${id}`);
}
