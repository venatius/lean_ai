import tseslint from 'typescript-eslint';
export default tseslint.config({ignores:['**/dist/**','**/node_modules/**','**/android/**']},...tseslint.configs.recommended,{files:['**/*.{ts,tsx}'],rules:{'@typescript-eslint/no-explicit-any':'error','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]}},{files:['**/*.js','**/*.mjs'],rules:{}});
