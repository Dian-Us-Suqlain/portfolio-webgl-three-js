import { resolve } from "path";
import { defineConfig } from "vite";

// Multi-page build: the portfolio and the text-free immersive view.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        immersive: resolve(__dirname, "immersive.html"),
      },
    },
  },
});
