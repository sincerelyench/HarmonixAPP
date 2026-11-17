import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/ha/",
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/ha/api": {
        target: "http://8.216.53.29",
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"]
  }
});
