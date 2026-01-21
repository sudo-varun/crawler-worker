const eslint = require("@eslint/js");
const eslintConfigPrettier = require("eslint-config-prettier");

const esconfig = [
  eslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: {
        module: "readonly",
        process: "readonly",
        console: "readonly",
        __dirname: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        setInterval: "readonly",
        clearInterval: "readonly",
        window: "readonly",
        document: "readonly",
        localStorage: "writable",
        URL: "readonly",
        URLSearchParams: "readonly",
        XMLHttpRequest: "readonly",
        performance: "readonly",
      },
    },
    rules: {
      "no-unused-vars": "warn",
      indent: ["off", 2],
      "keyword-spacing": "warn",
      camelcase: ["warn", { properties: "never" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // test file specific rules
    files: ["**/*.test.js", "tests/**/*.js"],
    languageOptions: {
      globals: {
        jest: "readonly",
      },
    },
  },
  eslintConfigPrettier,
];
module.exports = esconfig;
