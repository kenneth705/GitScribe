import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/github/**/*.gh.ts'], testTimeout: 120000, sequence: { concurrent: false } } });
