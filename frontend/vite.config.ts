import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  envDir: mode === "portfolio" ? false : "..",
  envPrefix:
    mode === "portfolio"
      ? "VITE_ARCE_PORTFOLIO_"
      : "VITE_CLERK_PUBLISHABLE_KEY",
  plugins: [react(), tailwind()],
  server: { proxy: { "/api": "http://127.0.0.1:8130" } },
  test: { environment: "jsdom" },
}));
