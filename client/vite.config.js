import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    // Set VITE_BASE=/aurum/ if the site lives in a sub-folder (e.g. mycorejob.com/aurum/)
    base: env.VITE_BASE || "/",
    plugins: [react()],
    server: { port: 5173, proxy: { "/api": "http://localhost:5000" } },
  };
});
