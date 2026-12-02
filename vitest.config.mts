import { defineConfig } from "vitest/config";

// Unit tests sit next to their code; e2e/*.spec.ts is Playwright's.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
