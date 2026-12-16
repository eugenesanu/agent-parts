import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { LINT_DEBT } from './scripts/lint-debt.mjs';

const DEMOS = 'src/parts/**/*demo*.tsx';

// The handlers that do something for the person. What they give back is a promise the key has to wait for.
const ACTS =
  '/^on(Send|Decide|Undo|Apply|Save|Forget|Restore|Answer|Notify|Book|Pay|Schedule|Submit|Approve|Decline|Retry|Settle|Use|Confirm|Release|Run|Allow|Deny|Merge|Delete|Accept|Reject)$/';
const message =
  'The answer is dropped, so the key cannot wait for it and a second press goes through. Return it to usePress, or say why not.';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Only the code that stays here. The files people install have to pass the rules a new Next.js project has on.
    files: ['src/{app,flows,shots,site}/**/*.{ts,tsx}', DEMOS, ...LINT_DEBT],
    rules: {
      // These rules serve the React Compiler, which this project does not use; the parts time their motion by hand.
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
    },
  },
  {
    // A warning until the parts that do it are fixed, then an error.
    files: ['src/parts/**/*.tsx'],
    ignores: [DEMOS],
    rules: {
      'no-restricted-syntax': [
        'warn',
        { selector: `ExpressionStatement > CallExpression[callee.name=${ACTS}]`, message },
        { selector: `ExpressionStatement > ChainExpression > CallExpression[callee.name=${ACTS}]`, message },
        { selector: `UnaryExpression[operator='void'] CallExpression[callee.name=${ACTS}]`, message },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'node_modules/**', 'next-env.d.ts', 'src/app/fonts/**']),
]);
