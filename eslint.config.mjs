import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    // Local build copies, packaged output and runtime data (not source).
    ".next-*/**",
    "dist/**",
    "output/**",
    "data/**",
    "rust-core/target/**",
    "src-tauri/target/**",
    "android-companion/**/build/**",
    "android/**/build/**",
    ".venv/**",
  ]),
  // CommonJS scripts (desktop agent, workers, test helpers) load modules with require().
  { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
]);

export default eslintConfig;
