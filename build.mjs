// Builds the static site: dist/index.html + dist/app.js + the voice-clips files, and copies them
// to the repo root so the root folder is deployable as-is with no build step.
import { build } from "esbuild";
import { copyFileSync, cpSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
await build({
  entryPoints: { app: "src/main.tsx", "voice-clips": "src/voice-clips.ts", "voice-clips-female": "src/voice-clips-female.ts" },
  bundle: true,
  minify: true,
  format: "iife",
  jsx: "automatic",
  target: ["es2020"],
  alias: { "grok/canvas": "./src/grok-canvas-shim.ts" },
  define: { "process.env.NODE_ENV": '"production"' },
  outdir: "dist",
  logLevel: "info",
});
copyFileSync("src/index.html", "dist/index.html");
copyFileSync("dist/app.js", "app.js");
copyFileSync("dist/voice-clips.js", "voice-clips.js");
copyFileSync("dist/voice-clips-female.js", "voice-clips-female.js");
copyFileSync("src/index.html", "index.html");
for (const f of ["favicon.svg", "favicon.ico", "favicon-16.png", "favicon-16x16.png", "favicon-32.png", "favicon-32x32.png", "favicon-64.png", "favicon-96.png", "favicon-180.png", "favicon-192.png", "favicon-512.png", "favicon-512x512.png", "apple-touch-icon.png", "share.png"]) {
  copyFileSync("src/" + f, "dist/" + f);
  copyFileSync("src/" + f, f);
}
cpSync("src/coaches", "dist/coaches", { recursive: true });
cpSync("src/coaches", "coaches", { recursive: true });
cpSync("src/muscles", "dist/muscles", { recursive: true });
cpSync("src/music", "dist/music", { recursive: true });
cpSync("src/muscles", "muscles", { recursive: true });
