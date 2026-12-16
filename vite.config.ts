import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { offlineBuild } from "./scripts/offline-build.ts";

export default defineConfig(({ mode }) => {
  if (mode !== "minitool") return { plugins: [react(), offlineBuild()] };
  return {
    plugins: [react()],
    base: "./",
    publicDir: false,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      target: ["es2017", "chrome61"],
      cssTarget: "chrome61",
      outDir: "dist-minitool",
      lib: {
        entry: "src/minitool/main.tsx",
        name: "LittleMaze",
        formats: ["iife"],
        fileName: () => "maze.js",
        cssFileName: "maze",
      },
    },
  };
});
