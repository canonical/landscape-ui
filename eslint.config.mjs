// @ts-check

import eslint from "@eslint/js";
import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Components whose migration to Pragma is complete. Add a name once no file
// imports it from @canonical/react-components, so new code cannot regress.
// See "Pragma migration guardrail" in docs/FRONTEND.md.
const PRAGMA_MIGRATED_COMPONENTS = [
  "Accordion",
  "Badge",
  "Card",
  "Tabs",
  "Tooltip",
];

const pragmaMigratedRestriction = {
  name: "@canonical/react-components",
  importNames: PRAGMA_MIGRATED_COMPONENTS.flatMap((component) => [
    component,
    `${component}Props`,
  ]),
  message:
    "This component has been migrated to Pragma. Import it from @canonical/react-ds-global instead.",
};

// Deep imports would bypass the importNames check above.
const legacyDeepImportRestriction = {
  group: ["@canonical/react-components/*"],
  message: "Import from the @canonical/react-components package root.",
};

export default defineConfig(
  {
    ignores: [
      "dist",
      "dist-ssr",
      "assets",
      "node_modules",
      "playwright-report",
      "playwright",
      "public",
      "src/**/*.module.scss.d.ts",
      "scripts/*.cjs",
    ],
  },

  eslint.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  reactHooks.configs.flat.recommended,

  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/immutability": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/rules-of-hooks": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },

  {
    files: ["e2e/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "react-hooks/rules-of-hooks": "off",
    },
  },

  {
    ...reactPlugin.configs.flat.recommended,
    settings: {
      react: {
        version: "detect",
      },
    },
  },

  {
    files: ["**/*.{ts,tsx}"],

    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
        ...globals.jest,
      },

      ecmaVersion: "latest",

      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },

      sourceType: "module",
    },

    rules: {
      "linebreak-style": ["error", "unix"],
      semi: ["error", "always"],
      "object-curly-spacing": ["error", "always"],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
      "react/jsx-uses-react": "off",
      "react/react-in-jsx-scope": "off",
      "react/self-closing-comp": [
        "error",
        {
          component: true,
          html: true,
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [pragmaMigratedRestriction],
          patterns: [
            legacyDeepImportRestriction,
            {
              group: ["**/tests/mocks/**"],
              message:
                "Mocks from src/tests/mocks/ can only be imported into test files or the /tests directory.",
            },
            {
              group: ["@/features/*/*"],
            },
          ],
        },
      ],
      "react/prefer-read-only-props": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          ignore: [
            -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 60, 90, 180, 270, 360, 16, 32,
            64, 128, 256, 512, 1024, 2048, 4096, 8192, 100, 1000, 10000, 100000,
            1000000,
          ],
        },
      ],
      "no-nested-ternary": "warn",
      "@typescript-eslint/no-non-null-assertion": "warn",
      "@typescript-eslint/no-non-null-asserted-optional-chain": "warn",
      "no-console": ["error", { allow: ["warn", "error"] }],

      /* These rules are set to warning to meet TICS rules. They will be changed to errors in the future. */
      complexity: ["warn", 20],
      "no-use-before-define": "warn",
      "prefer-destructuring": "warn",
      "@typescript-eslint/prefer-string-starts-ends-with": "warn",
      "@typescript-eslint/no-confusing-void-expression": "warn",
      "no-shadow": "warn",
    },
  },

  {
    files: ["src/tests/browser.ts"],
    rules: {
      "no-console": "off",
    },
  },

  {
    files: [
      "**/tests/**",
      "**/*.test.{ts,tsx}",
      "**/*.spec.{ts,tsx}",
      "e2e/support/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [pragmaMigratedRestriction],
          patterns: [
            legacyDeepImportRestriction,
            { group: ["@/features/*/*"] },
          ],
        },
      ],
    },
  },
);
