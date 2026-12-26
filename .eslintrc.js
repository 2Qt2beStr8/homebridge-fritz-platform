module.exports = {
  parserOptions: {
    ecmaVersion: 12,
    sourceType: 'script',
  },
  ignorePatterns: ['node_modules', 'src/lib/fakegato-history'],
  plugins: ['prettier'],
  extends: ['eslint:recommended', 'plugin:prettier/recommended'],
  root: true,
  env: {
    es2021: true,
    node: true,
  },
  rules: {
    quotes: ['error', 'single'],
    'comma-dangle': ['error', 'only-multiline'],
    'no-multiple-empty-lines': ['warn', { max: 1, maxEOF: 0 }],
    'eol-last': ['error', 'always'],
    'space-before-function-paren': ['error', { named: 'never' }],
    'prettier/prettier': [
      'warn',
      {
        singleQuote: true,
        arrowParens: 'always',
        printWidth: 120,
      },
    ],
  },
};
