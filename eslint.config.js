import js from '@eslint/js'
import babelParser from '@babel/eslint-parser'
import reactHooks from 'eslint-plugin-react-hooks'

// Babel reads the TypeScript here because typescript-eslint does not support
// TypeScript 7. Types and unused names are checked by `npm run typecheck`.

const readWith = (...plugins) => ({
  parser: babelParser,
  parserOptions: { requireConfigFile: false, babelOptions: { babelrc: false, configFile: false, parserOpts: { plugins } } },
})

const TESTS = ['**/*.test.{ts,tsx}', 'src/test/**']

/** Folders made of parts that any screen may use. */
const SHARED_FEATURES = ['cards', 'editing', 'reading', 'simplify']

/** Parts that other screens already use from inside a screen's own folder.
    Do not add to this list: put a new shared part in src/lib or a shared folder. */
const BORROWED_PARTS = [
  'add-notes/buildState',
  'add-notes/cardMaking',
  'add-notes/makeCards',
  'map/WeakTopics',
  'review/CardText',
  'review/useReview',
  'settings/NeedsBiggerAi',
  'settings/useTask',
  'shell/useFocusOnNavigate',
]

const allowedImports = [...SHARED_FEATURES.map((name) => `${name}/`), ...BORROWED_PARTS.map((path) => `${path}$`)].join('|')
const CROSS_FEATURE = {
  regex: `^\\.\\./(?!${allowedImports})[a-z-]+/`,
  message: 'A screen must not import from another screen. Move the shared part to src/lib or a shared feature folder.',
}
const UP_FROM_LIB = { regex: '/(features|data)/', message: 'src/lib must not depend on screens or storage.' }
const UP_FROM_DATA = { regex: '/features/', message: 'src/data must not depend on screens.' }
const DEXIE = ['dexie', 'dexie-react-hooks'].map((name) => ({ name, message: 'Read and write saved data through src/data/db.ts.' }))
const RAW_DB = { regex: '/data/db$', importNames: ['db'], message: 'Add a function to src/data/db.ts instead of using the tables directly.' }

const limitImports = (...patterns) => ({ 'no-restricted-imports': ['error', { paths: DEXIE, patterns }] })

const EFFECT = "CallExpression[callee.name='useEffect']"
const LOADING = 'Do not load data in an effect. Use a hook from src/data/db.ts for saved data, or useTask for AI work.'

export default [
  { ignores: ['.superpowers/', 'dist/', 'coverage/', 'private/', 'look/', 'playwright-report/', 'test-results/', '.vercel/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  { files: ['**/*.ts'], languageOptions: readWith('typescript') },
  { files: ['**/*.tsx'], languageOptions: readWith('typescript', 'jsx') },
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    rules: {
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
      eqeqeq: 'error',
      'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'hack', '@ts-ignore', '@ts-nocheck'], location: 'start' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-console': ['error', { allow: ['error', 'warn'] }],
      'no-restricted-syntax': [
        'error',
        { selector: 'TSAnyKeyword', message: 'Use the real type, or unknown and check it.' },
        { selector: `${EFFECT} AwaitExpression`, message: LOADING },
        { selector: `${EFFECT} CallExpression[callee.property.name='then']`, message: LOADING },
      ],
    },
  },
  {
    files: ['src/*.tsx', 'src/data/**/*.ts', 'src/features/**/*.{ts,tsx}'],
    ignores: [...TESTS, 'src/features/add-notes/drive.ts'],
    rules: { 'no-restricted-globals': ['error', { name: 'fetch', message: 'Only src/lib may call the network.' }] },
  },
  { files: ['src/lib/**/*.ts'], ignores: TESTS, rules: limitImports(UP_FROM_LIB) },
  { files: ['src/data/**/*.ts'], ignores: TESTS, rules: { 'no-restricted-imports': ['error', { patterns: [UP_FROM_DATA] }] } },
  { files: ['src/features/**/*.{ts,tsx}'], ignores: TESTS, rules: limitImports(CROSS_FEATURE, RAW_DB) },
  // Tests may keep the last render in a variable outside the component.
  { files: TESTS, rules: { 'react-hooks/globals': 'off' } },
  {
    // These two already use the tables directly.
    files: ['src/features/add-notes/buildVault.ts', 'src/features/add-notes/makeCards.ts'],
    rules: limitImports(CROSS_FEATURE),
  },
]
