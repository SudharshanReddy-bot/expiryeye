import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  base: "./",
  server: {
    port: 5173,
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
