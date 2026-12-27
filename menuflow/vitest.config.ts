import path from 'node:path';
import { defineConfig } from 'vitest/config';

const at = (p: string) => path.resolve(import.meta.dirname, p);
export default defineConfig({
  resolve: { alias: { '@': at('src'), 'server-only': at('tests/helpers/empty.ts') } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'], globalSetup: 'tests/helpers/database.ts', setupFiles: 'tests/helpers/next.ts',
    // Un solo database condiviso: i file che lo usano creano ciascuno i propri locali.
    maxWorkers: 4, testTimeout: 30_000, hookTimeout: 30_000,
  },
});
