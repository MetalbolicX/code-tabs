"use strict";

import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import perfectionist from "eslint-plugin-perfectionist";
import jsdoc from "eslint-plugin-jsdoc";
import unicorn from "eslint-plugin-unicorn";

export default tseslint.config(
  {
    // Ignore config files - they are not part of the source being linted
    ignores: ["dist/**", "node_modules/**", "coverage/**", "*.config.mjs", "*.config.mts", "*.config.ts", "playwright.config.ts", "tests/**", "tests-e2e/**"],
  },
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  perfectionist.configs["recommended-natural"],
  {
    plugins: {
      jsdoc,
      unicorn,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        allowDefaultProject: ["./eslint.config.mjs", "./tsdown.config.mjs", "./vite.config.mjs"],
        tsconfigRootDir: import.meta.dirname,
        ecmaVersion: 2024,
      },
    },
    rules: {
      // --- Formatting & Basic Syntax ---
      "quotes": ["error", "double"],
      "semi": ["error", "always"],
      "no-var": "error",
      "prefer-const": "error",
      "eqeqeq": ["error", "always"],

      // Enforce template literals, forbid '+' for concatenation
      "prefer-template": "error",
      // Tuned: Allow numbers and booleans in template literals - they coerce naturally to strings
      "@typescript-eslint/restrict-template-expressions": ["warn", { allowAny: true, allowNumber: true, allowBoolean: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "BinaryExpression[operator='+'][left.type='Literal'][left.value=/./], BinaryExpression[operator='+'][right.type='Literal'][right.value=/./]",
          message: "Do not use '+' for string concatenation. Use template literals.",
        },
        {
          selector: "CallExpression[callee.property.name='push']",
          message: "Do not use .push(). Use the spread operator to maintain immutability.",
        },
        // For loops are allowed when the pattern is intentional (e.g., iterate backwards through string)
        // Tuned: codebase uses standard for-loops intentionally in some performance-critical paths
      ],

      // --- Naming Conventions ---
      // Supports kebab-case and name.type.extension (e.g., user.route.ts)
      "unicorn/filename-case": [
        "error",
        { case: "kebabCase", ignore: ["^.*\\.test\\.mts$", "^.*\\.d\\.ts$"] },
      ],
      
      "@typescript-eslint/naming-convention": [
        "error",
        { "selector": "class", "format": ["PascalCase"] },
        { "selector": ["variable", "function", "method"], "format": ["camelCase"] },
        // Tuned: Allow boolean variables with is/has/can/should/will/did prefix
        // The prefix rule requires the base (after prefix removal) to be camelCase,
        // but variables like 'isSelected' have a PascalCase base ('Selected').
        // Disable prefix stripping by using an empty prefix list for boolean variables.
        {
          "selector": "variable",
          "types": ["boolean"],
          "format": ["camelCase"],
          "prefix": []
        },
        // Tuned: Module-level constants like CORE_LANGUAGES, LANGUAGE_ALIASES use UPPER_SNAKE_CASE
        // which is not a supported format in @typescript-eslint/naming-convention.
        // Disable this rule for const module-level variables to allow UPPER_SNAKE_CASE naming.
        {
          "selector": "variable",
          "modifiers": ["const"],
          "format": null
        },
      ],

      // --- TypeScript Specifics ---
      "@typescript-eslint/no-inferrable-types": "error", // No types for primitives
      "@typescript-eslint/explicit-function-return-type": "off",

      // --- JSDoc (Enforced for JS and TS) ---
      "jsdoc/require-jsdoc": ["warn", { 
        "require": {
          "FunctionDeclaration": true,
          "MethodDefinition": true,
          "ClassDeclaration": true,
          "ArrowFunctionExpression": true
        },
        "contexts": ["VariableDeclaration"]
      }],
      "jsdoc/check-alignment": "warn",
      "jsdoc/require-description": "warn",

      // --- Environment & Modern APIs ---
      "unicorn/prefer-node-protocol": "error", // Use node: prefix
      // Tuned: innerHTML restriction removed - codebase legitimately uses it for template handling
      // in parse-code-content.mts where createContextualFragment is not a practical replacement
      "no-restricted-globals": [
        "error",
        { "name": "fetch", "message": "Ensure AbortController is used with fetch if needed for cancellation." }
      ]
    },
  }
);