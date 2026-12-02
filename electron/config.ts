// Per-machine app settings (not part of any project): recent projects, the writer's name,
// and the GitHub token, which is encrypted with the OS keychain via safeStorage.
import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

type Stored = {
  recent: string[];
  author?: { name: string; email: string };
  tokenEnc?: string;
  lastProject?: string;
  theme?: 'dark' | 'light';
};

const file = () => path.join(app.getPath('userData'), 'gitscribe-config.json');

function load(): Stored {
  try {
    return { recent: [], ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
  } catch {
    return { recent: [] };
  }
}

function save(s: Stored) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(s, null, 2));
}

export const config = {
  get: load,
  patch(p: Partial<Stored>) {
    save({ ...load(), ...p });
  },
  addRecent(dir: string) {
    const s = load();
    s.recent = [dir, ...s.recent.filter((d) => d !== dir)].slice(0, 10);
    s.lastProject = dir;
    save(s);
  },
  removeRecent(dir: string) {
    const s = load();
    s.recent = s.recent.filter((d) => d !== dir);
    if (s.lastProject === dir) s.lastProject = undefined;
    save(s);
  },
  getToken(): string | undefined {
    const enc = load().tokenEnc;
    if (!enc) return undefined;
    try {
      return safeStorage.decryptString(Buffer.from(enc, 'base64'));
    } catch {
      return undefined;
    }
  },
  setToken(token: string | null) {
    if (!token) return save({ ...load(), tokenEnc: undefined });
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this computer.');
    save({ ...load(), tokenEnc: safeStorage.encryptString(token).toString('base64') });
  },
};
