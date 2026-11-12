// Usa o ESLint e os plugins instalados na raiz do repositório (a raiz tem de ter
// `npm ci` feito). `eslint .` da raiz ignora `movel/`; aqui lint-se só o móvel.
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  { ignores: ["node_modules", "ios", "android", "build", ".expo", "coverage", "*.config.js"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      reactHooks.configs.flat["recommended-latest"],
    ],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.node, __DEV__: "readonly" } },
    rules: { "@typescript-eslint/no-explicit-any": "error" },
  },
  prettier,
);
