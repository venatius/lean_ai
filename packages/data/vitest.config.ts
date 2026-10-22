import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Workspace dependencies may be supplied by Lean's parent checkout. Resolve the
// current worktree's frozen contracts and avoid Windows realpath permission errors.
export default defineConfig({
  resolve: { preserveSymlinks: true, alias: {
    '@lean/shared': fileURLToPath(new URL('../shared/src/index.ts', import.meta.url)),
  } },
  test: { include: ['packages/data/src/**/*.test.ts'], environment: 'node', testTimeout: 10000 },
});
