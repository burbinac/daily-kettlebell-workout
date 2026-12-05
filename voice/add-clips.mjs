// Adds newly recorded phrases to a coach's existing voice module, without re-recording the rest.
//
//   node voice/add-clips.mjs <new-phrases.json> <recordings dir> <voice-clips module.ts>
//
// new-phrases.json maps each phrase key (lowercase, as the app looks it up) to the text that was spoken.
// The recordings dir holds one folder per phrase, numbered 001, 002, ... in the order of the json,
// each with exactly one mp3 (mono, 22.05 kHz, 32 kbps, silence trimmed, like the existing clips).
// A key the module already has is replaced. Every phrase must have its recording, or nothing is written.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [phrasesPath, recordingsDir, modulePath] = process.argv.slice(2);
if (!phrasesPath || !recordingsDir || !modulePath) {
  console.error("Usage: node voice/add-clips.mjs <new-phrases.json> <recordings dir> <voice-clips module.ts>");
  process.exit(1);
}

const keys = Object.keys(JSON.parse(readFileSync(phrasesPath, "utf8")));
const added = keys.map((key, index) => {
  const folder = join(recordingsDir, String(index + 1).padStart(3, "0"));
  const files = readdirSync(folder).filter((name) => name.endsWith(".mp3"));
  if (files.length !== 1) throw new Error("Expected one mp3 for \"" + key + "\" in " + folder + ", found " + files.length);
  return "  " + JSON.stringify(key) + ': "data:audio/mpeg;base64,' + readFileSync(join(folder, files[0])).toString("base64") + '",';
});

const end = "\n};\n";
const source = readFileSync(modulePath, "utf8");
const close = source.indexOf(end);
if (close < 0) throw new Error("No clip table found in " + modulePath);
const kept = source
  .slice(0, close)
  .split("\n")
  .filter((line) => !keys.some((key) => line.startsWith("  " + JSON.stringify(key) + ":")));
writeFileSync(modulePath, [...kept, ...added].join("\n") + source.slice(close));
console.log("Added " + added.length + " clips to " + modulePath);
