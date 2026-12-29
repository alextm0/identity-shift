import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import drizzle from "eslint-plugin-drizzle";
import fluidGuardrails from "./fluid-guardrails/index.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: {
      drizzle,
    },
    rules: {
      "drizzle/enforce-delete-with-where": "error",
      "drizzle/enforce-update-with-where": "error",
    },
  },
  {
    files: ["src/__tests__/mocks/**/*.ts", "src/__tests__/mocks/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    rules: {
      "react/no-unescaped-entities": "off",
    },
  },
  {
    files: ["src/components/**/*.tsx", "src/app/page.tsx"],
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "fluid-guardrails/**", // Installed by shadcn, left as they are
    "scripts/**",  // One-time migration scripts
    // Ignore test files during build
    "src/__tests__/**/*",
    "**/*.test.ts",
    "**/*.test.tsx",
    "**/*.spec.ts",
    "**/*.spec.tsx",
  ]),
  ...fluidGuardrails,
  // Off: these ask for Fluid Functionalism's own components and tokens, or for a
  // look that differs from the design rules in .claude/skills/.
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    rules: {
      "ff/shape-radius": "off",
      "ff/icon-stroke": "off",
      "ff/use-installed": "off",
      "ff/three-weights": "off",
      "ff/icon-tooltip": "off",
      "ff/one-motion": "off",
      "ff/two-text-colors": "off",
      "ff/one-hover": "off",
      "ff/key-cap": "off",
      "ff/layers": "off",
      "ff/state-fills": "off",
      "ff/scroll-fade": "off",
      "ff/no-browser-popups": "off",
      "ff/native-pickers": "off",
      "ff/no-case-or-tracking": "off",
      "ff/spring-tokens": "off",
      "ff/type-styles": "off",
      "outtrue/layout-only-classname": "off",
    },
  },
]);

export default eslintConfig;
