// AI coach preference and clip registry.
// Stored on its own key so weight logs, day settings, swaps, and cloud sync stay untouched.
//
// src/coaches/timing.json is the registry: a move plays a coach clip when the file has an entry
// for "<coach>-<slug>". Adding a clip needs no code change, only these files in src/coaches/
// (the build copies them next to index.html):
//   <coach>-<slug>.mp4   speech-only clip
//   <coach>-<slug>.jpg   poster
//   timing.json          one entry keyed "<coach>-<slug>"
// Name variants (Swing practice, Hip bridges, Halo, light bell...) share the main move's clip.
import { canonicalMoveName } from "./beginner";

export type CoachId = "female" | "male";

export const COACH_KEY = "kettlebell-coach-v1";

export interface ClipTiming {
  mode: "reps" | "timed";
  loopStart: number;
  loopEnd: number;
  repPeaks: number[];
  switchSidesHalfway: boolean;
}

export type TimingManifest = Record<string, ClipTiming>;

export interface CoachClip {
  src: string;
  poster: string;
  // Missing only for the clips that shipped before timing.json; those loop the whole file.
  timing?: ClipTiming;
}

export interface CoachOption {
  id: CoachId;
  label: string;
  portrait: string;
}

const BASE = "coaches/";

export const COACHES: CoachOption[] = [
  { id: "female", label: "Female", portrait: BASE + "female-portrait.jpg" },
  { id: "male", label: "Male", portrait: BASE + "male-portrait.jpg" },
];

// Canonical exercise name -> filename slug (HANDOFF.md §4.1). A slug plays only once timing.json lists it.
const MOVE_SLUG: Record<string, string> = {
  "Goblet squat": "goblet-squat",
  "Two-hand swing": "two-hand-swing",
  "Hip hinge, no weight": "hip-hinge-no-weight",
  "Kettlebell deadlift": "kettlebell-deadlift",
  "Hip bridge": "hip-bridge",
  "Kettlebell hip bridge": "kettlebell-hip-bridge",
  "Around the world": "around-the-world",
  "Suitcase carry": "suitcase-carry",
  "Suitcase march": "suitcase-march",
  Halo: "halo",
  "Overhead press": "overhead-press",
  "Plank pull-through": "plank-pull-through",
  "Deadlift to row": "deadlift-to-row",
  "Bodyweight squat": "bodyweight-squat",
  "Arm circles": "arm-circles",
  "Hamstring stretch": "hamstring-stretch",
  "Hip flexor stretch": "hip-flexor-stretch",
  "Chest and shoulder stretch": "chest-shoulder-stretch",
  "One-arm swing": "one-arm-swing",
  "Kettlebell clean": "kettlebell-clean",
  "Racked squat": "racked-squat",
  "Single-arm row": "single-arm-row",
  "Push press": "push-press",
  "Goblet reverse lunge": "goblet-reverse-lunge",
  "Kettlebell snatch": "kettlebell-snatch",
  "Turkish get-up": "turkish-get-up",
  "Clean and press": "clean-and-press",
  Windmill: "windmill",
  Thruster: "thruster",
  "Single-leg deadlift": "single-leg-deadlift",
  "Floor press": "floor-press",
  "Dead bug": "dead-bug",
};

// Clips that shipped before timing.json. They keep looping the whole file until timing.json lists them.
const LEGACY_CLIPS = ["female-two-hand-swing", "male-two-hand-swing"];

export function canonicalMove(name: string): string {
  return canonicalMoveName(name);
}

function isTime(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}

function parseEntry(raw: unknown): ClipTiming | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  if (e.mode !== "reps" && e.mode !== "timed") return null;
  if (!isTime(e.loopStart) || !isTime(e.loopEnd) || e.loopEnd <= e.loopStart) return null;
  if (!Array.isArray(e.repPeaks) || !e.repPeaks.every(isTime)) return null;
  if (typeof e.switchSidesHalfway !== "boolean") return null;
  return {
    mode: e.mode,
    loopStart: e.loopStart,
    loopEnd: e.loopEnd,
    repPeaks: (e.repPeaks as number[]).slice().sort((a, b) => a - b),
    switchSidesHalfway: e.switchSidesHalfway,
  };
}

// Keeps every valid entry and skips broken ones, so one bad entry never hides the other clips.
export function parseTiming(raw: unknown): TimingManifest {
  const out: TimingManifest = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const entry = parseEntry(value);
    if (entry) out[key] = entry;
    else console.warn("coaches/timing.json: skipped invalid entry", key);
  }
  return out;
}

let timingCache: TimingManifest = {};
let timingRequest: Promise<TimingManifest> | null = null;

// Fetched once per page load. A missing or broken file leaves today's behaviour in place.
export function loadTiming(): Promise<TimingManifest> {
  if (!timingRequest) {
    timingRequest = fetch(BASE + "timing.json", { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : {}))
      .then((raw: unknown) => {
        timingCache = parseTiming(raw);
        return timingCache;
      })
      .catch(() => timingCache);
  }
  return timingRequest;
}

export function coachLabel(id: CoachId): string {
  return id === "male" ? "Male" : "Female";
}

export function loadCoach(): CoachId {
  try {
    const v = localStorage.getItem(COACH_KEY);
    if (v === "male" || v === "female") return v;
  } catch {
    // preference only
  }
  return "female";
}

export function saveCoach(id: CoachId) {
  try {
    localStorage.setItem(COACH_KEY, id);
  } catch {
    // preference only
  }
}

export function coachDemo(coach: CoachId, moveName: string, timing: TimingManifest = timingCache): CoachClip | null {
  const slug = MOVE_SLUG[canonicalMove(moveName)];
  if (!slug) return null;
  const key = coach + "-" + slug;
  const entry = timing[key];
  if (!entry && LEGACY_CLIPS.indexOf(key) < 0) return null;
  const clip: CoachClip = { src: BASE + key + ".mp4", poster: BASE + key + ".jpg" };
  if (entry) clip.timing = entry;
  return clip;
}

// Spoken intro, one per coach. It never autoplays.
export function coachIntro(coach: CoachId): CoachClip {
  return { src: BASE + coach + "-intro.mp4", poster: BASE + coach + "-intro.jpg" };
}

