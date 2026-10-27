import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({resolve:{preserveSymlinks:true,alias:{'@lean/shared':fileURLToPath(new URL('../shared/src/index.ts',import.meta.url))}},test:{include:['packages/avatar/src/**/*.test.{ts,tsx}'],environment:'node'}});
