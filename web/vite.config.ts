import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { strictPort: true },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/shared/testing/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    env: { VITE_API_URL: "http://api.test", TZ: "Asia/Ho_Chi_Minh" },
    restoreMocks: true,
  },
});
