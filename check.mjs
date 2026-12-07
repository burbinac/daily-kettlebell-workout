// Runs every src/*.check.ts file. Each one is bundled first because the checks import
// TypeScript and TSX modules that Node cannot load directly.
import { build } from "esbuild";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const checks = readdirSync("src").filter((name) => name.endsWith(".check.ts")).sort();
const outDir = mkdtempSync(join(tmpdir(), "kettlebell-checks-"));
try {
  for (const name of checks) {
    const outfile = join(outDir, name.replace(/\.ts$/, ".mjs"));
    await build({
      entryPoints: [join("src", name)],
      bundle: true,
      platform: "node",
      format: "esm",
      jsx: "automatic",
      alias: { "grok/canvas": "./src/grok-canvas-shim.ts" },
      outfile,
      logLevel: "error",
    });
    await import(pathToFileURL(outfile).href);
  }
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
console.log(checks.length + " check files passed");
