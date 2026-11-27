import { defineConfig } from "vite";

// `base: "./"` gera caminhos relativos: o dist/ funciona em qualquer host estático,
// inclusive numa subpasta.
export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 4000 },
  server: { host: true },
});
