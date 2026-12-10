import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import boundaries from "eslint-plugin-boundaries";

// Layers: src/app (routes) -> src/features/* -> src/shared. Dependencies only point that way.
const boundariesConfig = {
  files: ["src/**/*.{ts,tsx}"],
  plugins: { boundaries },
  settings: {
    "import/resolver": { typescript: { alwaysTryTypes: true } },
    "boundaries/elements": [
      { type: "app", pattern: "src/app" },
      { type: "feature", pattern: "src/features/*", capture: ["name"] },
      { type: "shared", pattern: "src/shared" },
      { type: "mocks", pattern: "src/mocks" },
    ],
    "boundaries/files": [
      { pattern: "**/*.test.{ts,tsx}", category: "test" },
      // src/instrumentation.ts and the session redirect at the root of src/
      { pattern: "src/*.ts", category: "root" },
    ],
  },
  rules: {
    "boundaries/dependencies": [
      2,
      {
        default: "disallow",
        policies: [
          {
            from: { element: { type: "app" } },
            allow: { to: { element: { types: ["app", "shared"] } } },
          },
          {
            // app/ reaches a feature only through its public index.ts
            from: { element: { type: "app" } },
            allow: { to: { element: { type: "feature", fileInternalPath: "index.{ts,tsx}" } } },
          },
          {
            // a feature imports shared/ and its own files, never another feature
            from: { element: { type: "feature" } },
            allow: {
              to: {
                element: [
                  { type: "shared" },
                  { type: "feature", captured: { name: "{{ from.element.captured.name }}" } },
                ],
              },
            },
          },
          {
            from: { element: { type: "shared" } },
            allow: { to: { element: { type: "shared" } } },
          },
          {
            // mocks follow the contract types and nothing else
            from: { element: { type: "mocks" } },
            allow: {
              to: {
                element: [{ type: "mocks" }, { type: "shared", fileInternalPath: "types/**" }],
              },
            },
          },
          {
            from: { file: { categories: "root" } },
            allow: { to: { element: { types: ["shared", "mocks"] } } },
          },
          {
            // only tests (and instrumentation.ts, above) may start the mock API
            from: { file: { categories: "test" } },
            allow: { to: { element: { type: "mocks" } } },
          },
        ],
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  boundariesConfig,
  prettier,
  globalIgnores([".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);

export default eslintConfig;
