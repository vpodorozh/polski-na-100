/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

/** CONTENT_DIR lets e2e tests run the app on fixture content (tests/fixtures/content). */
const contentDir = resolve(import.meta.dirname, process.env.CONTENT_DIR ?? "src/content");

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@content": contentDir } },
  build: {
    outDir: process.env.OUT_DIR ?? "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        // content JSON in its own chunk (cache-friendly), app code separate
        manualChunks(id: string) {
          if (id.endsWith(".json") && id.includes("content")) return "content";
          if (id.includes("node_modules")) return "vendor";
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    coverage: { include: ["src/engine/**"], reporter: ["text-summary", "text"] },
  },
});
