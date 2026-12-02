import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('gitscribe', {
  invoke: async (name: string, ...args: unknown[]) => {
    const res = await ipcRenderer.invoke(`gs:${name}`, ...args);
    if (!res.ok) throw new Error(res.error);
    return res.value;
  },
  blur: () => ipcRenderer.send('gs:blur'),
  /** Main process asks the page to save everything before quitting. */
  onFlushRequest: (cb: () => Promise<void>) => {
    ipcRenderer.on('gs:flush-request', async () => {
      try {
        await cb();
      } finally {
        ipcRenderer.send('gs:flushed');
      }
    });
  },
  platform: process.platform,
});
