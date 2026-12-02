import type { Api } from '../../electron/handlers';

declare global {
  interface Window {
    gitscribe?: {
      invoke: (name: string, ...args: unknown[]) => Promise<unknown>;
      blur: () => void;
      onFlushRequest?: (cb: () => Promise<void>) => void;
      platform: string;
    };
  }
}

type Promisified<T> = {
  [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => Promise<Awaited<R>> : never;
};

/** Typed proxy: api.readDoc(path) → main process handler `readDoc`. */
export const api = new Proxy({} as Promisified<Api>, {
  get: (_t, name: string) =>
    (...args: unknown[]) => {
      if (!window.gitscribe) return Promise.reject(new Error('GitScribe must run inside its desktop app.'));
      return window.gitscribe.invoke(name, ...args);
    },
});

export const isMac = () => window.gitscribe?.platform === 'darwin';
