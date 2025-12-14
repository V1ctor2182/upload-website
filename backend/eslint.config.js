const tseslint = require("typescript-eslint");

module.exports = tseslint.config({
  files: ["**/*.ts"],
  extends: [
    ...tseslint.configs.recommended,
  ],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      project: "./tsconfig.json",
    },
  },
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
  },
  ignores: ["dist/**", "node_modules/**"],
});
