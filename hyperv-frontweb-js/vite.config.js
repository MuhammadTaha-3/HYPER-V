import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(({ mode }) => {
  // vite.config.js does NOT see .env values on process.env by default -
  // loadEnv reads them (the "" prefix loads every key, not only VITE_*).
  const env = loadEnv(mode, process.cwd(), "");

  // In dev (and `vite preview`) every /api request is proxied to the backend,
  // so the browser never makes a cross-origin call. Defaults to the local
  // backend; set VITE_API_URL only if you want dev to hit a remote backend.
  const apiTarget = env.VITE_API_URL || "http://localhost:4000";
  const proxy = { "/api": { target: apiTarget, changeOrigin: true } };

  return {
    plugins: [react(), tailwindcss()],

    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },

    server: { proxy },
    preview: { proxy },
  };
});
