// Build of the plugin main thread (works with the Figma document) into dist/code.js.
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "es2017",
    minify: false,
    lib: {
      entry: "src/code.ts",
      formats: ["iife"],
      name: "Benchmarker",
      fileName: () => "code.js",
    },
  },
});
