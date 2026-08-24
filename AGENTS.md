# AGENTS.md - Code Guidelines for Agentic Coding

This document provides guidelines for agents working in this codebase. This is a TypeScript web component library (code-tabs) that organizes technical instructions.

## Project Overview

- **Type**: TypeScript Web Component Library
- **Module System**: ESM with UMD fallback
- **Target**: ES2024, modern browsers
- **Build Tool**: Vite + tsdown

---

## Build, Lint, and Test Commands

### Available npm Scripts

```bash
# Linting
npm run lint           # Run ESLint on entire codebase
npm run lint:fix       # Auto-fix ESLint issues

# Type Checking
npm run type-check     # Run TypeScript compiler (noEmit)

# Development
npm run dev            # Start Vite dev server

# Build
npm run build          # Build for production (Vite)
npm run tsdown:build   # Build library bundles (tsdown)

# Code Generation
npm run generate       # Run Plop template generator
```

### Running a Single File Through Lint

```bash
npx eslint src/components/code-block/code-block.mts
npx eslint src/components/code-block/code-block.mts --fix
```

### Running Type Check on Specific File

```bash
npx tsc --noEmit src/components/code-block/code-block.mts
```

## End-to-End Tests (Playwright + Chromium)

The `tests-e2e/` directory holds a real-browser integration harness. It
spins up TWO webServers (Vite dev on `:5173` for source-rendering specs,
and a static file server on `:4174` serving the `dist/` artifact for
artifact/CDN specs) — see `playwright.config.ts`.

```bash
# One-time install (downloads Chromium only; Firefox/WebKit are NOT used)
pnpm exec playwright install chromium

# Run the full e2e suite (online + offline; requires network for @online specs)
pnpm test:e2e

# Run only offline-safe specs (skips @online-tagged specs)
pnpm test:e2e:offline

# List all discovered specs
pnpm exec playwright test --list

# Run a single spec file
pnpm exec playwright test tests-e2e/artifact-esm.spec.ts
```

Notes:
- `tests-e2e/` is excluded from `vitest` (`vitest.config.mts`) and
  ignored from ESLint (`eslint.config.mjs`) — they are separate worlds.
- Spec files use `.spec.ts` (not `.test.mts`) to make the harness boundary
  obvious in `git grep`.
- The `validate` script (`pnpm run validate`) does NOT run e2e gates —
  it covers `lint` + `type-check` + `test:coverage` (the publication
  coverage gate). For a one-command "everything works" check, run
  `pnpm test:e2e:offline` separately.

---

## Code Style Guidelines

### Formatting Rules (Enforced by ESLint)

- **Quotes**: Double quotes only (`"string"`)
- **Semicolons**: Always required
- **No `var`**: Use `const` or `let`
- **Template Literals**: Required for string concatenation. Never use `+` for strings.
  ```typescript
  // Good
  const greeting = `Hello ${name}`;

  // Bad
  const greeting = "Hello " + name;
  ```
- **No `.push()`**: Use spread operator for immutability
  ```typescript
  // Good
  const newArray = [...array, newItem];

  // Bad
  array.push(newItem);
  ```
- **No `for` Loops**: Use `for...of` or array methods (`map`, `filter`, `reduce`, etc.)
- **No `innerHTML`**: Use `textContent` or `createContextualFragment`

### Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Files | kebab-case | `code-block.mts`, `user-route.ts` |
| Classes | PascalCase | `CodeBlock`, `TabManager` |
| Variables/Functions | camelCase | `getActiveTab`, `items` |
| Boolean variables | camelCase with prefix | `isActive`, `hasContent`, `canRender`, `shouldUpdate` |

### TypeScript Guidelines

- **Type Inference**: Don't add types to inferrable primitives (already enforced by `@typescript-eslint/no-inferrable-types`)
- **Strict Mode**: Enabled in tsconfig.json
- **Path Aliases**: Use `@/` to import from `src/`
  ```typescript
  import { something } from "@/utils/index.mts";
  ```

### JSDoc Documentation (Enforced)

Add JSDoc comments to:
- `FunctionDeclaration`
- `MethodDefinition`
- `ClassDeclaration`
- `ArrowFunctionExpression`
- Variables in certain contexts

Example:
```typescript
/**
 * Processes the code content and returns parsed tokens.
 * @param content - The raw code content to parse
 * @param language - The programming language identifier
 * @returns Array of tokenized code segments
 */
function parseCodeContent(content: string, language: string): Token[] {
  // ...
}
```

### Error Handling

- Use try-catch for async operations
- Prefer typed error objects
- Use `console.error` for logging errors (library outputs to console)
- Avoid silent failures - always handle error states

### Modern JS/Node APIs

- Use `node:` prefix for Node.js built-ins (enforced by `unicorn/prefer-node-protocol`)
- Prefer ES2024 features (optional chaining, nullish coalescing, etc.)
- Use `AbortController` with `fetch` if cancellation may be needed

---

## Directory Structure

```
src/
├── components/
│   ├── code-block/       # Code block component
│   │   └── code-block.mts
│   │   └── index.mts
│   └── code-tab/         # Tab component
│       └── code-tab.mts
│       └── index.mts
├── utils/                # Utility functions
│   ├── encode.mts
│   ├── editor-styles.mts
│   ├── parse-code-content.mts
│   └── prism-language-loader.mts
└── index.mts            # Main entry point
```

---

## Configuration Files

- `tsconfig.json` - TypeScript configuration (strict mode, ES2024)
- `eslint.config.mjs` - ESLint rules (this file defines most style rules)
- `vite.config.mjs` - Vite dev/build configuration
- `tsdown.config.mjs` - Library bundling configuration

---

## Common Patterns

### Custom Elements

This library uses Web Components. Register elements with:
```typescript
customElements.define("code-tabs", CodeTabs);
```

### Component Structure

Components are written as Classes extending `HTMLElement` with shadow DOM.

### Import Paths

Use relative imports for same-package imports:
```typescript
import { something } from "./utils/index.mts";
```

Use path aliases for src-relative imports:
```typescript
import { something } from "@/utils/index.mts";
```

---

## Testing

**Note**: Currently no test framework is configured. When adding tests:
- Use Vitest (matches existing Vite setup)
- Place tests in `src/**/*.test.ts` or `tests/` directory
- Run single test: `npx vitest run --test-name-pattern "test name"`

---

## Notes for Agents

1. Always run `npm run lint` and `npm run type-check` before completing a task
2. Follow the naming conventions strictly - ESLint will fail otherwise
3. Use path aliases (`@/`) for imports from src/ directory
4. Add JSDoc comments to exported functions and classes
5. This is a library distributed via npm - avoid breaking changes in public APIs