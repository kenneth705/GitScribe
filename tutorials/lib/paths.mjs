import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(TUT, '..');
export const CACHE = path.join(TUT, '.cache');
export const OUT = path.join(TUT, 'out');
export const LESSONS = path.join(TUT, 'lessons');
