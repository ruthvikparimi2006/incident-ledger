import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite configuration with explicit port 5173 to match backend CORS CLIENT_ORIGIN.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
