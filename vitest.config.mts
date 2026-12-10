import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  // tsconfig uses "jsx": "preserve" for Next.js, so tell esbuild to compile JSX for the tests.
  esbuild: { jsx: "automatic" },
  resolve: { alias: [{ find: /^@\//, replacement: `${src}/` }] },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/entities/**", "src/control/**", "src/boundary/**"],
      reporter: ["text", "html"],
    },
  },
});
