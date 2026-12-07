// Build of the plugin UI (iframe). Figma takes the UI as a single HTML file,
// so JS, CSS and fonts are inlined into dist/index.html.
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    // Fonts go into the HTML as base64: the plugin UI has no files next to it
    assetsInlineLimit: 100_000_000,
  },
});
