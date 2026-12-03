import { useGrokTheme, useState, useEffect, CSSProperties, ChangeEvent } from "grok/canvas";
import { AccountRows } from "./auth";
import { FormCues, FormDemo, FORM_LOOK_SEC, GlossaryList, ProgressionCard, canonicalMoveName, cueSpeech, formCueFor, loadBell, progressionStatus, saveBell, stepBell } from "./beginner";
import { loadCoach, saveCoach, coachDemo, repPaceSec } from "./coach";
import { repLine, repNumber, roundPraise, roundPush } from "./rep-talk";
import { duckMusic, loadMusic, rewindMusic, saveMusic, shareSoundWithOtherApps, startMusic, stopMusic } from "./music";
import type { CoachId } from "./coach";
import { ChoicePreview, CoachIntro, CoachPicker, SessionDemo, useCoachTiming } from "./coach-ui";
import { loadVoiceClips } from "./voice-loader";
import { NO_BELL_MOVES, PLAN_DAYS, PLAN_REST_SEC, PLAN_ROUNDS, planDay, planDayFor } from "./plan";

type Tab = "workout" | "library" | "progress";

interface Photo {
  id: string;
  date: string;
  data: string;
}

interface Move {
  name: string;
  amount: string;
  cue: string;
  orig?: string;
}

interface Workout {
  rounds: number;
  restSec: number;
  moves: Move[];
}

const WARMUP: string[][] = [
  ["Hip bridges", "10 reps"],
  ["Arm circles", "10 each way"],
  ["Slow bodyweight squats", "5 reps"],
  ["Halos, light bell", "5 each way"],
  ["Hip hinge, no weight", "8 reps"],
];

const COOLDOWN: string[][] = [
  ["Hamstring stretch", "30 sec each leg"],
  ["Hip flexor stretch", "30 sec each side"],
  ["Chest and shoulder stretch", "30 sec"],
];

interface LogEntry {
  move: string;
  kg: number;
  when: string;
}

// Weight history recorded on the page itself by Coco. Newest first.
const HISTORY: LogEntry[] = [];

const STORE_KEY = "kettlebell-weight-log-v1";

function loadLog(): LogEntry[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: LogEntry[] = [];
    parsed.forEach((p: { move?: unknown; kg?: unknown; when?: unknown }) => {
      if (p && typeof p.move === "string" && typeof p.kg === "number" && typeof p.when === "string") {
        out.push({ move: p.move, kg: p.kg, when: p.when });
      }
    });
    return out;
  } catch {
    return [];
  }
}

function saveLog(list: LogEntry[]): boolean {
  try {
    const text = JSON.stringify(list);
    localStorage.setItem(STORE_KEY, text);
    return localStorage.getItem(STORE_KEY) === text;
  } catch {
    return false;
  }
}

// Per-day main-set results (weights, rounds, notes). Synced via kb_progress.
interface SessionLog {
  date: string;
  // Plan day id as text ("1"-"7"). Logs from the old three-day routine keep "A", "B" or "C".
  day: string;
  minutes: number;
  target: number;
  rounds: number;
  notes: string;
  unit: "kg" | "lb";
  weights: Record<string, number>;
  topReps?: boolean;
}

const SESSION_LOG_KEY = "kettlebell-session-log-v1";

function loadSessionLogs(): SessionLog[] {
  try {
    const raw = localStorage.getItem(SESSION_LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: SessionLog[] = [];
    parsed.forEach((p: any) => {
      if (!p || typeof p.date !== "string" || typeof p.day !== "string") return;
      if (typeof p.rounds !== "number" || typeof p.target !== "number") return;
      const weights: Record<string, number> = {};
      if (p.weights && typeof p.weights === "object") {
        Object.keys(p.weights).forEach((k: string) => {
          if (typeof p.weights[k] === "number") weights[k] = p.weights[k];
        });
      }
      out.push({
        date: p.date,
        day: p.day,
        minutes: typeof p.minutes === "number" ? p.minutes : 0,
        target: p.target,
        rounds: p.rounds,
        notes: typeof p.notes === "string" ? p.notes : "",
        unit: p.unit === "lb" ? "lb" : "kg",
        weights: weights,
        topReps: p.topReps === false ? false : p.topReps === true ? true : undefined,
      });
    });
    return out;
  } catch {
    return [];
  }
}

function saveSessionLogs(list: SessionLog[]): boolean {
  try {
    const text = JSON.stringify(list);
    localStorage.setItem(SESSION_LOG_KEY, text);
    return localStorage.getItem(SESSION_LOG_KEY) === text;
  } catch {
    return false;
  }
}

const PHOTO_KEY = "kettlebell-progress-photos-v1";

function loadPhotos(): Photo[] {
  try {
    const raw = localStorage.getItem(PHOTO_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: Photo[] = [];
    parsed.forEach((p: { id?: unknown; date?: unknown; data?: unknown }) => {
      if (p && typeof p.id === "string" && typeof p.date === "string" && typeof p.data === "string") {
        out.push({ id: p.id, date: p.date, data: p.data });
      }
    });
    return out;
  } catch {
    return [];
  }
}

function savePhotos(list: Photo[]): boolean {
  try {
    const text = JSON.stringify(list);
    localStorage.setItem(PHOTO_KEY, text);
    return localStorage.getItem(PHOTO_KEY) === text;
  } catch {
    return false;
  }
}

function compressImage(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode"));
      img.onload = () => {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        const ctx = cv.getContext("2d");
        if (!ctx) {
          reject(new Error("canvas"));
          return;
        }
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL("image/jpeg", 0.7));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function todayIso(): string {
  const d = new Date();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return String(d.getFullYear()) + "-" + (m < 10 ? "0" : "") + String(m) + "-" + (day < 10 ? "0" : "") + String(day);
}

function prettyDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function canSave(): boolean {
  try {
    localStorage.setItem(STORE_KEY + "-probe", "1");
    const ok = localStorage.getItem(STORE_KEY + "-probe") === "1";
    localStorage.removeItem(STORE_KEY + "-probe");
    return ok;
  } catch {
    return false;
  }
}

interface LibItem {
  name: string;
  muscles: string;
  image?: string;
  photoNote?: string;
  credit?: string;
  creditUrl?: string;
  subs: string[][];
}

const MUSCLE: Record<string, string> = {
  "Two-hand swing": "muscles/two-hand-swing.jpg",
  "Goblet squat": "muscles/goblet-squat.jpg",
  "Suitcase carry": "muscles/suitcase-carry.jpg",
  "Overhead press": "muscles/overhead-press.jpg",
  "Kettlebell deadlift": "muscles/kettlebell-deadlift.jpg",
  "Deadlift to row": "muscles/deadlift-to-row.jpg",
  "Plank pull-through": "muscles/plank-pull-through.jpg",
  "Hip bridge": "muscles/hip-bridge.jpg",
  "Halo": "muscles/halo.jpg",
  "Arm circles": "muscles/arm-circles.jpg",
  "Bodyweight squat": "muscles/bodyweight-squat.jpg",
  "Hip hinge, no weight": "muscles/hip-hinge-no-weight.jpg",
  "Hamstring stretch": "muscles/hamstring-stretch.jpg",
  "Hip flexor stretch": "muscles/hip-flexor-stretch.jpg",
  "Chest and shoulder stretch": "muscles/chest-and-shoulder-stretch.jpg",
};

// Same movement under another name in the warm-ups, practice steps and swaps.
const MUSCLE_ALIAS: Record<string, string> = {
  "Hip bridges": "Hip bridge",
  "Glute bridge": "Hip bridge",
  "Halos, light bell": "Halo",
  "Halo, light bell": "Halo",
  "Slow bodyweight squats": "Bodyweight squat",
  "Hip hinge, hands on hips": "Hip hinge, no weight",
  "Goblet squat practice": "Goblet squat",
  "Swing practice": "Two-hand swing",
  "Easy swings": "Two-hand swing",
  "Hip hinge drill": "Hip hinge, no weight",
};
Object.keys(MUSCLE_ALIAS).forEach((k: string) => {
  if (!MUSCLE[k] && MUSCLE[MUSCLE_ALIAS[k]]) MUSCLE[k] = MUSCLE[MUSCLE_ALIAS[k]];
});

const LIBRARY: LibItem[] = [
  {
    name: "Two-hand swing",
    muscles: "Glutes, hamstrings, lower back",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Kettlebell_swing_with_arms_fully_extended.jpg/960px-Kettlebell_swing_with_arms_fully_extended.jpg",
    credit: "Taco Fleur, CC BY-SA 4.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Kettlebell_swing_with_arms_fully_extended.jpg",
    subs: [
      ["Kettlebell deadlift", "The same hinge done slowly, so it is easier to learn.", "Glutes, hamstrings, lower back"],
      ["Hip hinge, hands on hips", "Practice the pattern with no weight.", "Glutes, hamstrings"],
      ["Glute bridge", "Hip power without swinging a weight.", "Glutes, hamstrings"],
    ],
  },
  {
    name: "Goblet squat",
    muscles: "Quads, glutes",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Kettle_bell_squats.jpg/960px-Kettle_bell_squats.jpg",
    credit: "Tyler Read, CC BY 2.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Kettle_bell_squats.jpg",
    subs: [
      ["Box or chair squat", "The seat sets your depth and feels safer.", "Quads, glutes"],
      ["Bodyweight squat", "No load while you learn the pattern.", "Quads, glutes, inner thighs"],
      ["Supported split squat", "One leg at a time, holding something for balance.", "Quads, glutes"],
    ],
  },
  {
    name: "Suitcase carry",
    muscles: "Grip, side core, upper back",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Farmer%27s_walk.jpg/960px-Farmer%27s_walk.jpg",
    photoNote: "The photo shows a two-handed farmer's walk, the closest loaded carry I could find a free photo of.",
    credit: "stu_spivack, CC BY-SA 2.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Farmer%27s_walk.jpg",
    subs: [
      ["Farmer's carry", "A bell in each hand is easier to balance.", "Grip, side core, upper back"],
      ["Standing suitcase hold", "Same job without walking.", "Side core, grip"],
      ["Side plank, knees down if needed", "The same side-core work lying down.", "Side core, deep core"],
    ],
  },
  {
    name: "Overhead press",
    muscles: "Shoulders, triceps",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Kettlebell_Half_Snatch_11_Lockout_-_Fixation.jpg/960px-Kettlebell_Half_Snatch_11_Lockout_-_Fixation.jpg",
    photoNote: "The photo shows the locked-out top position, which is where a press ends.",
    credit: "Taco Fleur, CC BY-SA 4.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Kettlebell_Half_Snatch_11_Lockout_-_Fixation.jpg",
    subs: [
      ["Half-kneeling press", "Kneeling keeps your lower back from arching.", "Shoulders, triceps"],
      ["Pike push-up", "A bodyweight push that points the work at your shoulders.", "Shoulders, triceps"],
      ["Seated dumbbell press", "Your back is supported and the weight can be lighter.", "Shoulders, triceps"],
    ],
  },
  {
    name: "Kettlebell deadlift",
    muscles: "Glutes, hamstrings, lower back",
    image: "https://upload.wikimedia.org/wikipedia/commons/3/31/DumbbellDeadlift.JPG",
    photoNote: "The photo uses dumbbells, but the form is the same: flat back, hips back, stand tall.",
    credit: "GeorgeStepanek, CC BY-SA 3.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:DumbbellDeadlift.JPG",
    subs: [
      ["Elevated deadlift", "Put the bell on a step so the floor is closer.", "Glutes, hamstrings, lower back"],
      ["Romanian deadlift", "A lighter hinge that targets the hamstrings.", "Hamstrings, glutes"],
      ["Glute bridge", "A bodyweight hip extension.", "Glutes, hamstrings"],
    ],
  },
  {
    name: "Deadlift to row",
    muscles: "Upper back, lats, biceps",
    image: "https://upload.wikimedia.org/wikipedia/commons/6/67/DumbbellBentOverRow.JPG",
    photoNote: "The photo shows a bench-supported one-arm row with a dumbbell, the same pulling motion.",
    credit: "GeorgeStepanek, CC BY-SA 3.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:DumbbellBentOverRow.JPG",
    subs: [
      ["Bench-supported one-arm row", "Your free hand on a bench takes strain off your back.", "Lats, upper back, biceps"],
      ["Band row", "Lighter resistance you can scale.", "Lats, upper back, biceps"],
      ["Inverted row under a sturdy table", "A bodyweight pull.", "Lats, upper back, biceps"],
    ],
  },
  {
    name: "Plank pull-through",
    muscles: "Abs, side core, shoulders",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/Plank.jpg/960px-Plank.jpg",
    photoNote: "The photo shows the plank position you start the pull-through from.",
    credit: "Jaykayfit, CC BY-SA 3.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Plank.jpg",
    subs: [
      ["Plank shoulder taps", "The same anti-rotation work with no bell.", "Abs, side core, shoulders"],
      ["Plank on your knees", "Easier to hold while you build strength.", "Abs, deep core"],
      ["Bird dog", "Anti-rotation core work on all fours.", "Abs, side core, lower back"],
    ],
  },
  {
    name: "Hip bridge",
    muscles: "Glutes, hamstrings",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Glute-bridge.png/960px-Glute-bridge.png",
    photoNote: "The photo's captions are in Danish and name the glutes and hamstrings.",
    credit: "Marianne Gilbak, CC BY-SA 4.0, Wikimedia Commons",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Glute-bridge.png",
    subs: [
      ["Single-leg bridge", "A harder version once this feels easy.", "Glutes, hamstrings"],
      ["Hip hinge, no weight", "The standing version of the same motion.", "Glutes, hamstrings"],
    ],
  },
  {
    name: "Halo",
    muscles: "Shoulders, upper back, core",
    subs: [
      ["Arm circles", "No weight needed.", "Shoulders, upper back"],
      ["Halo with a light plate or no weight", "A smaller load for the same circle.", "Shoulders, core"],
    ],
  },
  {
    name: "Arm circles",
    muscles: "Shoulders, upper back",
    subs: [
      ["Halo, light bell", "A little load for the same shoulder motion.", "Shoulders, upper back, core"],
      ["Wall slides", "A slow shoulder warm-up against a wall.", "Shoulders, upper back"],
    ],
  },
  {
    name: "Bodyweight squat",
    muscles: "Quads, glutes, inner thighs",
    subs: [
      ["Box or chair squat", "Sit to a seat and stand back up.", "Quads, glutes"],
      ["Goblet squat", "Add a bell at your chest once this feels easy.", "Quads, glutes"],
    ],
  },
  {
    name: "Hip hinge, no weight",
    muscles: "Hamstrings, glutes, lower back",
    subs: [
      ["Wall hip hinge", "Push your hips back to touch a wall behind you.", "Hamstrings, glutes"],
      ["Hip bridge", "The same hip motion lying on your back.", "Glutes, hamstrings"],
    ],
  },
  {
    name: "Hamstring stretch",
    muscles: "Hamstrings, calves",
    subs: [
      ["Lying hamstring stretch with a towel", "Lie on your back and pull one straight leg up gently.", "Hamstrings"],
      ["Seated forward reach", "Sit with legs long and reach toward your toes.", "Hamstrings, lower back"],
    ],
  },
  {
    name: "Hip flexor stretch",
    muscles: "Hip flexors, front of the thigh",
    subs: [
      ["Standing lunge stretch", "No kneeling, so it is easier on your knees.", "Hip flexors, quads"],
      ["Lying quad stretch", "On your side, pull your heel toward your glutes.", "Quads, hip flexors"],
    ],
  },
  {
    name: "Chest and shoulder stretch",
    muscles: "Chest, front of the shoulders",
    subs: [
      ["Doorway chest stretch", "Forearm on a door frame, step gently through.", "Chest, front shoulders"],
      ["Towel stretch behind your back", "Hold a towel wide if your hands do not reach.", "Chest, front shoulders"],
    ],
  },
];

// PALETTE (keep each color to its own job):
//   aqua   #22D3EE  active day tab, step bars, round dots, primary buttons (Start, Pause, Resume, Again)
//   amber  #FBBF24  day category name (Glutes & legs, Shoulders & core, Full body)
//   violet #A78BFA  the big full-session card: border, glow, "Full session" chip, progress bar, target line, rep counter
//   white  #F3F6FA  move names and main text; greys for minutes, cues and inactive tabs
//   The rep tick is a soft low tock: 660 Hz and 520 Hz alternating.

// Recorded session voice, keyed by the lowercased phrase. Each coach has their own recordings, fetched by
// voice-loader.ts after the app is on screen. Phrases with no clip, or spoken before the clips arrive,
// fall back to the phone's own voice.
function voiceClips(): Record<string, string> {
  const loaded = window as unknown as { __kbVoiceClips?: Record<string, string>; __kbVoiceClipsFemale?: Record<string, string> };
  return (voiceCoach === "female" ? loaded.__kbVoiceClipsFemale : loaded.__kbVoiceClips) || {};
}

let audioCtx: AudioContext | null = null;
// Set by App on every render from the sound settings.
let muted = false;
let voiceOff = false;
// True while the app's music is off, so the user's own music app can keep playing.
let ownMusic = false;
let voiceCoach: CoachId = "female";
let speakTimer: ReturnType<typeof setTimeout> | null = null;
let cueTimer: ReturnType<typeof setTimeout> | null = null;
let voiceEl: HTMLAudioElement | null = null;
let voiceQueue: string[] = [];
let voiceText = "";
let voiceSilent = "";
let voiceNote = "no clip played yet";
let voiceLast = "";

// Picks the most natural English voice the device has: premium, enhanced and Siri voices first, robotic novelty voices never.
function bestVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  try {
    const all = synth.getVoices();
    const bad = /fred|albert|junior|ralph|kathy|bahh|bells|boing|bubbles|cellos|deranged|good news|bad news|hysterical|organ|trinoids|whisper|zarvox|superstar|jester|wobble|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|google/i;
    const good = /samantha|ava|allison|susan|evan|nathan|tom|daniel|karen|moira|serena|oliver|nicky|aaron/i;
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -1;
    for (const v of all) {
      if (!/^en[-_]/i.test(v.lang)) continue;
      if (bad.test(v.name)) continue;
      let sc = 1;
      if (/premium/i.test(v.name)) sc += 6;
      if (/enhanced/i.test(v.name)) sc += 4;
      if (/siri/i.test(v.name)) sc += 5;
      if (good.test(v.name)) sc += 2;
      if (/^en[-_]US/i.test(v.lang)) sc += 1;
      if (v.localService) sc += 1;
      if (sc > bestScore) {
        bestScore = sc;
        best = v;
      }
    }
    return best;
  } catch {
    return null;
  }
}

// Makes an audio player. Some viewers hide the Audio constructor, so fall back to an audio element made by the document.
function makeAudio(src: string): HTMLAudioElement {
  let a: HTMLAudioElement | null = null;
  try {
    a = new Audio();
  } catch {
    a = null;
  }
  if (!a) a = document.createElement("audio");
  a.preload = "auto";
  if (src) a.src = src;
  return a;
}

// Turns a phrase into its lookup key: lowercase, single spaces, no end dot.
function clipKey(t: string): string {
  return t.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").trim();
}

// Finds recorded clips for a phrase: the whole phrase, or each sentence in turn ("Main set. Round 1. Goblet squat, 10 reps").
// Returns null unless every piece has a clip, so a phrase is never half recorded, half robot.
function clipsFor(text: string): string[] | null {
  const whole = voiceClips()[clipKey(text)];
  if (whole) return [whole];
  const parts = text.split(/[.!?]\s+/).map(clipKey).filter((p: string) => p.length > 0);
  if (parts.length === 0) return null;
  const out: string[] = [];
  for (const p of parts) {
    const c = voiceClips()[p];
    if (!c) return null;
    out.push(c);
  }
  return out;
}

function ensureVoiceEl(): HTMLAudioElement | null {
  try {
    if (!voiceEl) {
      voiceEl = makeAudio("");
      voiceEl.preload = "auto";
      voiceEl.addEventListener("ended", () => playNextClip());
      voiceEl.addEventListener("playing", () => {
        voiceNote = "clip is playing";
      });
      voiceEl.addEventListener("error", () => {
        const code = voiceEl && voiceEl.error ? voiceEl.error.code : 0;
        voiceNote = "clip failed to load (code " + String(code) + ")";
        voiceQueue = [];
        if (voiceLast) speakSynth(voiceLast);
      });
    }
    return voiceEl;
  } catch {
    return null;
  }
}

// Coach clips played through the sound engine (the viewer blocks ordinary audio players).
const clipBuf: Record<string, AudioBuffer> = {};
let voiceToken = 0;
let voiceNodes: AudioBufferSourceNode[] = [];

// Each recording is remembered under its whole content. Short recordings share their length and their
// opening bytes, so a shorter fingerprint made "four" play the recording of "two".
function clipId(url: string): string {
  return url;
}

function ensureCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
      const Ctor = AC.AudioContext || AC.webkitAudioContext;
      if (Ctor) audioCtx = new Ctor();
    }
    if (audioCtx && audioCtx.state !== "running") audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}

function decodeClip(url: string): Promise<AudioBuffer | null> {
  return new Promise((resolve) => {
    const id = clipId(url);
    if (clipBuf[id]) {
      resolve(clipBuf[id]);
      return;
    }
    try {
      const ctx = ensureCtx();
      if (!ctx) {
        resolve(null);
        return;
      }
      const bin = atob(url.slice(url.indexOf(",") + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      ctx.decodeAudioData(
        bytes.buffer,
        (buf: AudioBuffer) => {
          clipBuf[id] = buf;
          resolve(buf);
        },
        () => resolve(null)
      );
    } catch {
      resolve(null);
    }
  });
}

function stopClipWeb() {
  voiceToken++;
  voiceNodes.forEach((n: AudioBufferSourceNode) => {
    try {
      n.stop();
    } catch {
      // already finished
    }
  });
  voiceNodes = [];
}

// The pause between two clips of one line. A rep line ("Seven. Last one") asks for a short one so it runs together.
const CLIP_GAP_SEC = 0.15;
const REP_LINE_GAP_SEC = 0.04;
let nextClipGap = CLIP_GAP_SEC;

// How long a line takes to say, from its recordings (32 kbps mp3, so 4000 bytes a second). Null without recordings.
function speechSec(text: string): number | null {
  const clips = clipsFor(text);
  if (!clips) return null;
  let total = (clips.length - 1) * CLIP_GAP_SEC;
  for (const c of clips) total += ((c.length - c.indexOf(",") - 1) * 0.75) / 4000;
  return total;
}

async function playClipsWeb(clips: string[], text: string) {
  const gap = nextClipGap;
  nextClipGap = CLIP_GAP_SEC;
  const my = ++voiceToken;
  const ctx = ensureCtx();
  if (!ctx) {
    voiceNote = "no sound engine, using phone voice";
    speakSynth(text);
    return;
  }
  const bufs: AudioBuffer[] = [];
  for (const c of clips) {
    const b = await decodeClip(c);
    if (my !== voiceToken) return;
    if (!b) {
      voiceNote = "clip could not be decoded, using phone voice";
      speakSynth(text);
      return;
    }
    bufs.push(b);
  }
  try {
    let when = ctx.currentTime + 0.05;
    bufs.forEach((b: AudioBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(ctx.destination);
      src.start(when);
      when += b.duration + gap;
      voiceNodes.push(src);
    });
    duckMusic(ctx, when - ctx.currentTime);
    voiceNote = "clip is playing (sound engine)";
  } catch {
    voiceNote = "clip failed to start, using phone voice";
    speakSynth(text);
  }
}

function stopClip() {
  stopClipWeb();
  voiceQueue = [];
  try {
    if (voiceEl && !voiceEl.paused) voiceEl.pause();
  } catch {
    // nothing playing
  }
}

function playNextClip() {
  const el = voiceEl;
  if (!el) return;
  const next = voiceQueue.shift();
  if (!next) return;
  const first = voiceText || voiceLast;
  if (voiceText) voiceLast = voiceText;
  try {
    el.muted = false;
    el.src = next;
    const p = el.play();
    if (p !== undefined) {
      p.catch((e: unknown) => {
        // the phone refused the clip: say the whole phrase with the phone voice instead
        voiceNote = "phone refused the clip (" + String(e && (e as { name?: string }).name ? (e as { name?: string }).name : e) + ")";
        voiceQueue = [];
        if (first) speakSynth(first);
      });
    }
  } catch {
    voiceQueue = [];
    if (first) speakSynth(first);
  }
  voiceText = "";
}

// The phone's own text-to-speech, used only for phrases with no recorded clip.
function speakSynth(text: string) {
  try {
    const synth = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = bestVoice(synth);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else {
      u.lang = "en-US";
    }
    u.rate = 0.95;
    u.pitch = 1;
    synth.speak(u);
  } catch {
    // speech not available here
  }
}

// Speaks a short phrase: the recorded coach voice when there is a clip for it, otherwise the device's text-to-speech.
function speak(text: string, delay?: number) {
  if (voiceOff) return;
  const go = () => {
    if (voiceOff) return;
    try {
      const clips = clipsFor(text);
      if (clips) {
        try {
          const synth0 = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
          if (synth0) synth0.cancel();
        } catch {
          // speech not available here
        }
        stopClip();
        voiceLast = text;
        playClipsWeb(clips, text);
        return;
      }
      stopClip();
      speakSynth(text);
    } catch {
      // sound not available here
    }
  };
  if (delay) {
    if (speakTimer) clearTimeout(speakTimer);
    speakTimer = setTimeout(go, delay);
  }
  else go();
}

function scheduleFormCue(name: string) {
  if (cueTimer) clearTimeout(cueTimer);
  cueTimer = null;
  if (voiceOff || !name) return;
  // The cues are recorded once per move, so a name variant ("Halos, light bell") uses its main move's recording.
  const recorded = cueSpeech(canonicalMoveName(name));
  const line = clipsFor(recorded) ? recorded : cueSpeech(name);
  cueTimer = setTimeout(() => {
    cueTimer = null;
    speak(line);
  }, 3200);
}

// The coach's own recordings only: a line without one stays unsaid instead of going to the phone's voice.
function sayIfRecorded(line: string) {
  if (line && clipsFor(line)) speak(line);
}

// A lead-in line for an announcement, kept only when this coach has it recorded, so the rest of the
// announcement never drops to the phone's voice because of it.
function recordedLead(line: string): string {
  return clipsFor(line) ? line + ". " : "";
}

// Counts the rep out loud, with a short line of company when the pace leaves room for one.
// She only says what she can finish before the next rep's number: a line that would be cut off is left out,
// and the last rep is the number alone because the next move is announced right after it.
function sayRep(item: RunItem, done: number, paceSec: number) {
  const sides = item.sides || 1;
  const number = repNumber(done, item.reps, sides);
  const line = repLine(canonicalMoveName(item.name), done, item.reps, sides, paceSec, !!item.eachWay);
  const sideChange = sides > 1 && done * 2 === item.reps;
  const room = paceSec - 0.1 + (sideChange && item.leadSec ? SIDE_CHANGE_SEC : 0);
  const length = speechSec(line);
  const fits = done < item.reps && length !== null && length <= room;
  nextClipGap = REP_LINE_GAP_SEC;
  if (fits) speak(line);
  else if (clipsFor(number)) speak(number);
  else nextClipGap = CLIP_GAP_SEC;
}

// How long the coach's clip waits before rep one: until the move has been named, so the first number never talks over it.
function leadFor(announcement: string): number {
  const length = speechSec(announcement);
  const spoken = length !== null ? length : announcement.split(/\s+/).length * 0.4;
  return Math.min(8, Math.max(CLIP_LEAD_SEC, Math.round((0.65 + spoken + 0.4) * 10) / 10));
}

function hush() {
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  if (cueTimer) {
    clearTimeout(cueTimer);
    cueTimer = null;
  }
  stopClip();
  try {
    const synth = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (synth) synth.cancel();
  } catch {
    // speech not available here
  }
}

interface RunItem {
  kind: "move" | "rest";
  stageName: string;
  name: string;
  say: string;
  secs: number;
  reps: number;
  round: number;
  preview?: string;
  // Rep moves only. paceSec: seconds per rep. leadSec: the pause before rep one when the coach's clip sets the pace (0 when the clock does).
  // sides: 2 for "each side" amounts. eachWay: the sides are directions, not arms or legs.
  paceSec?: number;
  leadSec?: number;
  // How much faster than filmed the clip plays, for the slow, held demonstrations.
  clipRate?: number;
  sides?: number;
  eachWay?: boolean;
}

// With a clip, the coach's own speed sets the pace and she waits this long while the move is named.
const CLIP_LEAD_SEC = 3;
const CLOCK_PACE_SEC = 3;
// The coach stops this long between sides, so she can finish saying so and the user can change over.
const SIDE_CHANGE_SEC = 3;
// A clip filmed slower than this per rep is played faster, up to the limit, so a set does not drag.
const SLOWEST_REP_SEC = 4.5;
const FASTEST_CLIP_RATE = 1.75;

// Time and pace for a rep move: the coach's clip speed when there is one, otherwise three seconds a rep.
function repPlan(coach: CoachId, name: string, amount: string, reps: number, announcement: string): { secs: number; paceSec: number; leadSec: number; clipRate: number; sides: number; eachWay: boolean } {
  const sides = /each/.test(amount) ? 2 : 1;
  const eachWay = /each way/.test(amount);
  const filmedPace = repPaceSec(coach, name);
  if (filmedPace === null) return { secs: Math.max(20, reps * CLOCK_PACE_SEC), paceSec: CLOCK_PACE_SEC, leadSec: 0, clipRate: 1, sides, eachWay };
  const clipRate = Math.min(FASTEST_CLIP_RATE, Math.max(1, filmedPace / SLOWEST_REP_SEC));
  const clipPace = filmedPace / clipRate;
  const leadSec = leadFor(announcement);
  // One spare rep of time, so the clock never ends the move before the coach finishes her last rep.
  return { secs: Math.ceil(leadSec + (reps + 1) * clipPace + (sides > 1 ? SIDE_CHANGE_SEC : 0)), paceSec: clipPace, leadSec, clipRate, sides, eachWay };
}

// Reads "15 reps", "10 each way", "30 sec each leg" into a rep target or a number of seconds. "Each side/way/leg" counts both sides.
function parseTarget(amount: string): { reps: number; secs: number } {
  const m = amount.match(/\d+/);
  const n = m ? parseInt(m[0], 10) : 0;
  const each = /each/.test(amount);
  if (/\bsec\b/.test(amount)) return { reps: 0, secs: n * (each ? 2 : 1) };
  if (/\bmin\b/.test(amount)) return { reps: 0, secs: n * 60 };
  return { reps: n * (each ? 2 : 1), secs: 0 };
}

function sayMove(m: Move): string {
  return m.name + ", " + m.amount.replace(/\bsec\b/g, "seconds").replace(/\bmin\b/g, "minutes").replace(/\bkg\b/g, "kilos");
}

interface DayCfg {
  rounds?: number;
  restSec?: number;
}

const CFG_KEY = "kettlebell-settings-v1";
const MUTE_KEY = "kettlebell-mute-v1";
const VOICE_KEY = "kettlebell-voice-v1";
const SWAP_KEY = "kettlebell-swaps-v1";

function loadSwaps(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(SWAP_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, string[]>;
  } catch {
    return {};
  }
}

function saveSwaps(c: Record<string, string[]>) {
  try {
    localStorage.setItem(SWAP_KEY, JSON.stringify(c));
  } catch {
    // not saved, still applies for this visit
  }
}

function loadCfg(): Record<string, DayCfg> {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, DayCfg>;
  } catch {
    return {};
  }
}

function saveCfg(c: Record<string, DayCfg>) {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(c));
  } catch {
    // not saved, still applies for this visit
  }
}

function loadVoice(): boolean {
  try {
    return localStorage.getItem(VOICE_KEY) !== "0";
  } catch {
    return true;
  }
}

function loadMute(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

let keepAlive: HTMLAudioElement | null = null;
const sfx: Record<string, HTMLAudioElement> = {};
let sfxReady = false;
let sfxNote = "";

// Builds a WAV file in memory (16-bit mono) from a list of samples between -1 and 1, as a data link.
function wavFromSamples(samples: number[], rate: number): string {
  const n = samples.length * 2;
  const bytes = new Uint8Array(44 + n);
  const dv = new DataView(bytes.buffer);
  const put = (off: number, txt: string) => {
    for (let i = 0; i < txt.length; i++) bytes[off + i] = txt.charCodeAt(i);
  };
  put(0, "RIFF");
  dv.setUint32(4, 36 + n, true);
  put(8, "WAVE");
  put(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true);
  dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  put(36, "data");
  dv.setUint32(40, n, true);
  for (let i = 0; i < samples.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

function toneUrl(freq: number, ms: number, vol: number): string {
  const rate = 22050;
  const count = Math.floor((rate * ms) / 1000);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const fadeIn = Math.min(1, i / (rate * 0.004));
    const fadeOut = Math.min(1, (count - i) / (rate * 0.02));
    out.push(Math.sin(2 * Math.PI * freq * t) * vol * fadeIn * fadeOut);
  }
  return wavFromSamples(out, rate);
}

// A soft, warm "tock": low sine with a gentle attack and a smooth decay, no sharp click.
function softTockUrl(freq: number, ms: number, vol: number): string {
  const rate = 22050;
  const count = Math.floor((rate * ms) / 1000);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const attack = Math.min(1, i / (rate * 0.012));
    const decay = Math.exp(-t * 22);
    const body = Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 40);
    out.push(body * vol * attack * decay);
  }
  return wavFromSamples(out, rate);
}

// Plays one of the prepared sounds through an audio element. Returns false when the phone has not allowed that yet.
function playSfx(name: string): boolean {
  const a = sfx[name];
  if (!sfxReady || !a) return false;
  try {
    a.currentTime = 0;
    const p = a.play();
    if (p !== undefined) p.catch(() => {});
    return true;
  } catch {
    return false;
  }
}

// A half-second WAV of silence, built in code, so no file is needed.
function silentWavUrl(): string {
  const n = 4000;
  const bytes = new Uint8Array(44 + n);
  const dv = new DataView(bytes.buffer);
  const put = (off: number, txt: string) => {
    for (let i = 0; i < txt.length; i++) bytes[off + i] = txt.charCodeAt(i);
  };
  put(0, "RIFF");
  dv.setUint32(4, 36 + n, true);
  put(8, "WAVE");
  put(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true);
  dv.setUint32(28, 8000, true);
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 8, true);
  put(36, "data");
  dv.setUint32(40, n, true);
  for (let i = 0; i < n; i++) bytes[44 + i] = 128;
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

// Phones only allow sound after a tap. Call this straight from a button press: it wakes the beep engine, readies the voice,
// and plays a silent loop so the phone treats the page as playing media (this also lets sound through the silent switch on iPhone).
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
      const Ctor = AC.AudioContext || AC.webkitAudioContext;
      if (Ctor) audioCtx = new Ctor();
    }
    if (audioCtx) {
      if (audioCtx.state !== "running") audioCtx.resume().catch(() => {});
      const b = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = b;
      src.connect(audioCtx.destination);
      src.start(0);
    }
  } catch {
    // sound not available here
  }
  try {
    if (Object.keys(sfx).length === 0) {
      sfx.b = makeAudio(toneUrl(880, 180, 0.8));
      sfx.bl = makeAudio(toneUrl(880, 700, 0.8));
      sfx.t0 = makeAudio(softTockUrl(520, 200, 0.5));
      sfx.t1 = makeAudio(softTockUrl(660, 200, 0.5));
    }
    Object.keys(sfx).forEach((k: string) => {
      const a = sfx[k];
      a.muted = true;
      const p = a.play();
      if (p !== undefined) {
        p.then(() => {
          a.pause();
          a.currentTime = 0;
          a.muted = false;
          sfxReady = true;
        }).catch((e: unknown) => {
          sfxNote = e && typeof e === "object" && "name" in e ? String((e as { name: string }).name) : "blocked";
        });
      }
    });
  } catch (e) {
    sfxNote = "audio failed: " + (e && typeof e === "object" && "message" in e ? String((e as { message: string }).message).slice(0, 60) : "unknown");
  }
  try {
    // The silent keep-alive player would take the sound away from the user's own music app.
    if (!ownMusic) {
      if (!keepAlive) {
        keepAlive = makeAudio(silentWavUrl());
        keepAlive.loop = true;
      }
      keepAlive.play().catch(() => {});
    }
  } catch {
    // media not available here
  }
  try {
    // Unlock the coach voice player on this tap with a silent clip, so later clips can play by themselves.
    const v = ensureVoiceEl();
    if (v && (v.paused || v.ended) && voiceQueue.length === 0) {
      if (!voiceSilent) voiceSilent = silentWavUrl();
      v.muted = true;
      v.src = voiceSilent;
      const p = v.play();
      if (p !== undefined) {
        p.then(() => {
          if (v.src === voiceSilent) v.pause();
          v.muted = false;
        }).catch(() => {
          v.muted = false;
        });
      } else {
        v.muted = false;
      }
    }
  } catch {
    // media not available here
  }
  try {
    const synth = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (synth && typeof SpeechSynthesisUtterance !== "undefined" && !voiceOff) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      synth.speak(u);
    }
  } catch {
    // speech not available here
  }
}

function releaseAudio() {
  try {
    if (keepAlive) keepAlive.pause();
  } catch {
    // nothing to release
  }
}

// Short beeps for the auto-run: count 1 or 2, or one long tone to finish. Silent if the device blocks sound.
function beep(count: number, long?: boolean) {
  if (muted) return;
  if (sfxReady) {
    for (let i = 0; i < count; i++) {
      if (i === 0) playSfx(long ? "bl" : "b");
      else setTimeout(() => playSfx(long ? "bl" : "b"), i * 280);
    }
    return;
  }
  try {
    if (!audioCtx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
      const Ctor = AC.AudioContext || AC.webkitAudioContext;
      if (!Ctor) return;
      audioCtx = new Ctor();
    }
    const ctx = audioCtx;
    if (ctx.state !== "running") ctx.resume();
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.28;
      const dur = long ? 0.7 : 0.18;
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  } catch {
    // sound not available here
  }
}

// A short, soft clock tick for each rep. Higher "tick", lower "tock", very short, so it never sounds like the beep.
function tick(n: number) {
  if (muted) return;
  if (playSfx(n % 2 === 0 ? "t0" : "t1")) return;
  try {
    if (!audioCtx) {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
      const Ctor = AC.AudioContext || AC.webkitAudioContext;
      if (!Ctor) return;
      audioCtx = new Ctor();
    }
    const ctx = audioCtx;
    const play = () => {
      const t = ctx.currentTime + 0.01;
      // Body: a short woody tone, clearly louder than before.
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = n % 2 === 0 ? 520 : 660;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
      // Click: a few milliseconds of noise at the start so the tick is crisp on small phone speakers.
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.012));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let k = 0; k < len; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / len);
      const src = ctx.createBufferSource();
      const cg = ctx.createGain();
      cg.gain.value = 0;
      src.buffer = buf;
      src.connect(cg);
      cg.connect(ctx.destination);
      src.start(t);
    };
    // iOS can leave the audio context "suspended" or "interrupted" (for example after speech), so wake it before playing.
    if (ctx.state !== "running") {
      ctx.resume().then(play).catch(() => {
        // sound not available here
      });
    } else {
      play();
    }
  } catch {
    // sound not available here
  }
}

function NavIcon(props: { id: string; size?: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let inner = null;
  if (props.id === "workout") inner = <path d="M13 2L4 14h7l-1 8 9-12h-7z" {...common} />;
  if (props.id === "progress")
    inner = (
      <g {...common}>
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M15 7h6v6" />
      </g>
    );
  if (props.id === "settings")
    inner = (
      <g {...common}>
        <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
        <circle cx="16" cy="6" r="2" />
        <circle cx="10" cy="12" r="2" />
        <circle cx="18" cy="18" r="2" />
      </g>
    );
  return (
    <svg width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" aria-hidden="true">
      {inner}
    </svg>
  );
}

const DAYS_KEY = "kettlebell-trained-days-v1";

function isoOf(d: Date): string {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return String(d.getFullYear()) + "-" + (m < 10 ? "0" : "") + String(m) + "-" + (day < 10 ? "0" : "") + String(day);
}

function loadDays(): string[] {
  try {
    const raw = localStorage.getItem(DAYS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x: unknown) => typeof x === "string") as string[];
  } catch {
    return [];
  }
}

function saveDays(list: string[]): boolean {
  try {
    const text = JSON.stringify(list);
    localStorage.setItem(DAYS_KEY, text);
    return localStorage.getItem(DAYS_KEY) === text;
  } catch {
    return false;
  }
}

const SESSION_KEY = "kettlebell-session-times-v1";

function loadSessions(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const out: Record<string, number> = {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const rec = parsed as Record<string, unknown>;
      Object.keys(rec).forEach((k: string) => {
        const v = rec[k];
        if (typeof v === "number" && v > 0) out[k] = v;
      });
    }
    return out;
  } catch {
    return {};
  }
}

function saveSessions(rec: Record<string, number>): boolean {
  try {
    const text = JSON.stringify(rec);
    localStorage.setItem(SESSION_KEY, text);
    return localStorage.getItem(SESSION_KEY) === text;
  } catch {
    return false;
  }
}

function fmtMin(sec: number): string {
  return String(Math.max(1, Math.round(sec / 60))) + "m";
}

type Mode = "light" | "dark";
const MODE_KEY = "kettlebell-theme-v2";
// Set by App on every render, so Ring and Timer (rendered below it) read the same mode.
let paletteMode: Mode = "dark";

// Layered shadow plus a thin top highlight, so buttons look raised and pressable.
function raisedShadow(): string {
  return paletteMode === "dark"
    ? "0 1px 2px rgba(0, 0, 0, 0.6), 0 5px 12px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 -2px 0 rgba(0, 0, 0, 0.25)"
    : "0 1px 2px rgba(30, 60, 100, 0.28), 0 5px 12px rgba(30, 60, 100, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.75), inset 0 -2px 0 rgba(30, 60, 100, 0.1)";
}

function loadMode(): Mode {
  try {
    return "dark";
  } catch {
    return "dark";
  }
}

// Cool blue palette with dark text (light mode), or charcoal with light text (dark mode). Same token names as the kit theme, so the rest of the page reads it the same way.
function usePalette() {
  const base = useGrokTheme();
  if (paletteMode === "dark") {
    return {
      font: base.font,
      weight: base.weight,
      edge: "#12151A",
      shadow: {
        card: "0 1px 2px rgba(0, 0, 0, 0.6), 0 10px 24px rgba(0, 0, 0, 0.5), 0 24px 48px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.07)",
        bar: "0 2px 4px rgba(0, 0, 0, 0.6), 0 14px 30px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.09)",
        float: "0 2px 6px rgba(0, 0, 0, 0.6), 0 18px 40px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      },
      bg: {
        page:
          "repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.018) 0px, rgba(255, 255, 255, 0.018) 1px, transparent 1px, transparent 3px), radial-gradient(900px 520px at 12% -8%, rgba(53, 194, 178, 0.22), transparent 62%), radial-gradient(800px 640px at 100% 100%, rgba(98, 130, 220, 0.16), transparent 60%), linear-gradient(170deg, #171D26 0%, #12151A 50%, #0B0E12 100%)",
        base: "#12151A",
        subtle: "#222B36",
        elevated: "#384453",
      },
      border: { subtle: "#3A4655", default: "#506074" },
      text: { primary: "#F3F6FA", secondary: "#B7C2D0", tertiary: "#98A5B5", onPrimary: "#0A1420", onColor: "#06201D", accent: "#8CD0FF" },
      fill: { primary: "#62B4F4", secondary: "#2F3A47", accent: "#2FB5A6" },
      dataviz: { categorical: ["#35C2B2", "#62B4F4", "#8A9CEB", "#E8BC72"] },
    };
  }
  const ink = "#1B2A3D";
  return {
    font: base.font,
    weight: base.weight,
    edge: "#B7CBE2",
    shadow: {
      card: "0 1px 2px rgba(30, 60, 100, 0.14), 0 8px 20px rgba(30, 60, 100, 0.16), 0 22px 44px rgba(30, 60, 100, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.7)",
      bar: "0 2px 4px rgba(30, 60, 100, 0.16), 0 12px 28px rgba(30, 60, 100, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.75)",
      float: "0 2px 6px rgba(30, 60, 100, 0.2), 0 18px 40px rgba(30, 60, 100, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.8)",
    },
    bg: {
      page:
        "repeating-linear-gradient(0deg, rgba(30, 60, 100, 0.025) 0px, rgba(30, 60, 100, 0.025) 1px, transparent 1px, transparent 3px), radial-gradient(900px 520px at 10% -6%, rgba(255, 255, 255, 0.7), transparent 60%), radial-gradient(800px 640px at 100% 100%, rgba(47, 159, 176, 0.2), transparent 60%), linear-gradient(165deg, #E6F2FF 0%, #CFE0F2 50%, #B7CBE2 100%)",
      base: "#E6F2FF",
      subtle: "#EDF4FB",
      elevated: "#D3E4F6",
    },
    border: { subtle: "#C5D8EB", default: "#A9C2DB" },
    text: { primary: ink, secondary: "#42566B", tertiary: "#52667B", onPrimary: ink, onColor: ink, accent: "#1F5FA8" },
    fill: { primary: "#8FC1F0", secondary: "#C2D8EF", accent: "#7FD6D0" },
    dataviz: { categorical: ["#2F9FB0", "#6FA8E0", "#8FB6D9", "#7FD6D0"] },
  };
}

const MEDIUM_BTN: CSSProperties = { minWidth: 80, height: 40, borderRadius: 20, fontSize: 15, fontWeight: 600, padding: "0 18px" };
const SMALL_BTN: CSSProperties = { minWidth: 88, height: 34, borderRadius: 17, fontSize: 14, fontWeight: 600, padding: "0 16px" };

function pillBtn(bg: string, color: string): CSSProperties {
  return {
    minWidth: 120,
    height: 48,
    borderRadius: 24,
    border: "none",
    background: bg,
    color: color,
    fontSize: 16,
    fontWeight: 600,
    cursor: "pointer",
    padding: "0 24px",
    boxShadow: raisedShadow(),
  };
}

// Total workout time for the session in progress, in seconds. Saved to the day when the session ends.
function useSessionClock(): { sessionSec: number; bump: () => void; reset: () => void } {
  const [sessionSec, setSessionSec] = useState<number>(0);
  return { sessionSec, bump: () => setSessionSec((s: number) => s + 1), reset: () => setSessionSec(0) };
}

// App logo, drawn in code: a dark kettlebell on deep blue, with a soft blue glow and a faint glowing floor.
export function Logo(props: { size: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 100 100" role="img" aria-label="Daily Kettlebell Workout logo" style={{ display: "block", flex: "0 0 auto" }}>
      <defs>
        <linearGradient id="kbLogoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#070B1A" />
          <stop offset="0.55" stopColor="#0F1F5E" />
          <stop offset="1" stopColor="#1F3AA6" />
        </linearGradient>
        <radialGradient id="kbLogoGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#22D3EE" stopOpacity="0.9" />
          <stop offset="0.6" stopColor="#06B6D4" stopOpacity="0.35" />
          <stop offset="1" stopColor="#06B6D4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="kbLogoFloor" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#22D3EE" stopOpacity="0.85" />
          <stop offset="1" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="52" r="46" fill="url(#kbLogoGlow)" />
      <ellipse cx="50" cy="82" rx="28" ry="4" fill="url(#kbLogoFloor)" />
      <g transform="translate(50 50) scale(1.2) translate(-50 -50)">
        <path d="M36.3 48 C36.5 44 33.9 41 33.9 36.5 C33.9 28.5 39 25.2 46 25.2 L54 25.2 C61 25.2 66.1 28.5 66.1 36.5 C66.1 41 63.5 44 63.7 48 L60 52 L40 52 Z M40.5 45 C38.5 38.5 38.7 34 41 32.2 C42.5 30.8 45 30.7 47 30.7 L53 30.7 C55 30.7 57.5 30.8 59 32.2 C61.3 34 61.5 38.5 59.5 45 Z" fill="none" fillRule="evenodd" stroke="#22D3EE" strokeOpacity="0.85" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="50" cy="58.6" r="16.9" fill="none" stroke="#22D3EE" strokeOpacity="0.85" strokeWidth="2" />
        <path d="M36.3 48 C36.5 44 33.9 41 33.9 36.5 C33.9 28.5 39 25.2 46 25.2 L54 25.2 C61 25.2 66.1 28.5 66.1 36.5 C66.1 41 63.5 44 63.7 48 L60 52 L40 52 Z M40.5 45 C38.5 38.5 38.7 34 41 32.2 C42.5 30.8 45 30.7 47 30.7 L53 30.7 C55 30.7 57.5 30.8 59 32.2 C61.3 34 61.5 38.5 59.5 45 Z" fill="#050914" fillRule="evenodd" />
        <circle cx="50" cy="58.6" r="16.9" fill="#050914" />
      </g>
    </svg>
  );
}

export default function App() {
  const [mode, setMode] = useState<Mode>(() => loadMode());
  const [layout, setLayout] = useState<number>(9);
  paletteMode = "dark";
  const theme = usePalette();
  const [tab, setTab] = useState<Tab>("workout");
  const [day, setDay] = useState<number>(() => planDayFor(new Date()).id);
  const [bellKg, setBellKg] = useState<number>(() => loadBell());
  const [coach, setCoach] = useState<CoachId>(() => loadCoach());
  // The session voice follows the selected coach.
  useEffect(() => {
    loadVoiceClips(coach);
  }, [coach]);
  // Re-renders once coaches/timing.json arrives, so newly delivered clips show up.
  useCoachTiming();
  const [log, setLog] = useState<LogEntry[]>(() => loadLog());
  const [canStore] = useState<boolean>(() => canSave());
  const [saveFailed, setSaveFailed] = useState<boolean>(false);
  const [cfg, setCfg] = useState<Record<string, DayCfg>>(() => loadCfg());
  const [mute, setMute] = useState<boolean>(() => loadMute());
  const [music, setMusic] = useState<boolean>(() => loadMusic());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [swaps, setSwaps] = useState<Record<string, string[]>>(() => loadSwaps());
  const [libOpen, setLibOpen] = useState<string>("");
  const [libPhoto, setLibPhoto] = useState<Record<string, boolean>>({});
  const [voice, setVoice] = useState<boolean>(() => loadVoice());
  const [sessionLogs, setSessionLogs] = useState<SessionLog[]>(() => loadSessionLogs());
  // The day list opens from the workout title on Today.
  const [dayPickerOpen, setDayPickerOpen] = useState<boolean>(false);
  // The Done screen: full rounds finished, the bell used, and whether every rep was done.
  const [doneRounds, setDoneRounds] = useState<number>(0);
  const [doneKg, setDoneKg] = useState<number>(0);
  const [doneAllReps, setDoneAllReps] = useState<boolean>(true);
  muted = mute;
  voiceOff = !voice;
  ownMusic = !music;
  voiceCoach = coach;
  const today = planDay(day);
  const cfgKey = "plan-" + String(day);
  const dc: DayCfg = cfg[cfgKey] || {};
  const mainRounds: number = dc.rounds !== undefined ? dc.rounds : PLAN_ROUNDS;
  const restSec: number = dc.restSec !== undefined ? dc.restSec : PLAN_REST_SEC;
  const applySwap = (m: Move): Move => {
    const sw = swaps[m.name];
    return sw ? { name: sw[0], amount: m.amount, cue: "Swapped in for " + m.name + ". " + sw[1], orig: m.name } : m;
  };
  const planMoves: Move[] = today.moves.map((m) => {
    const cue = formCueFor(m.name);
    return { name: m.name, amount: m.amount, cue: cue ? cue.do : "" };
  });
  const w: Workout = {
    rounds: mainRounds,
    restSec: restSec,
    moves: planMoves.map(applySwap),
  };
  // The same move can appear twice in a day (goblet squat), but it gets one weight.
  const moveNames: string[] = w.moves.map((m: Move) => m.name).filter((n: string, i: number, all: string[]) => all.indexOf(n) === i);
  function setSwap(orig: string, sub: string[] | null) {
    const next: Record<string, string[]> = { ...swaps };
    if (sub) next[orig] = sub;
    else delete next[orig];
    setSwaps(next);
    saveSwaps(next);
  }
  function setDayCfg(patch: DayCfg) {
    const next: Record<string, DayCfg> = { ...cfg, [cfgKey]: { ...dc, ...patch } };
    setCfg(next);
    saveCfg(next);
  }
  function toggleVoice() {
    const next = !voice;
    setVoice(next);
    if (!next) hush();
    try {
      localStorage.setItem(VOICE_KEY, next ? "1" : "0");
    } catch {
      // not saved
    }
  }
  function toggleMute() {
    const next = !mute;
    setMute(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      // not saved
    }
  }
  function toggleMusic() {
    const next = !music;
    setMusic(next);
    saveMusic(next);
  }
  const ROUNDS: number = w.rounds;
  const savingWorks = canStore && !saveFailed;
  const timer = useSessionClock();
  const [runOn, setRunOn] = useState<boolean>(false);
  const [runPhase, setRunPhase] = useState<"idle" | "run" | "done">("idle");
  useEffect(() => {
    if (runPhase !== "run") releaseAudio();
  }, [runPhase]);
  useEffect(() => {
    shareSoundWithOtherApps(!music);
    if (!music) releaseAudio();
  }, [music]);
  // The beat plays only while a session is running, and stops with a pause.
  useEffect(() => {
    if (runPhase === "run" && runOn && music) startMusic(ensureCtx());
    else stopMusic(audioCtx);
  }, [runPhase, runOn, music]);
  const [runIdx, setRunIdx] = useState<number>(0);
  const [runLeft, setRunLeft] = useState<number>(0);
  const [runCount, setRunCount] = useState<number>(0);
  // True while the coach's clip waits between the two sides of a move.
  const [sideChange, setSideChange] = useState<boolean>(false);

  // Workout time counts while the session is running.
  useEffect(() => {
    if (!runOn) return;
    const id = setInterval(() => timer.bump(), 1000);
    return () => clearInterval(id);
  }, [runOn]);

  const clockOf = (n: number): string => (n >= 60 ? String(Math.floor(n / 60)) + ":" + (n % 60 < 10 ? "0" : "") + String(n % 60) : String(n) + "s");


  // The whole session as one list: warm-up moves, the main set with rests, then the cool down.
  const script: RunItem[] = [];
  WARMUP.forEach((row: string[], wi: number) => {
    const t = parseTarget(row[1]);
    const warmSay = sayMove({ name: row[0], amount: row[1], cue: "" });
    const plan = t.reps > 0 ? repPlan(coach, row[0], row[1], t.reps, (wi === 0 ? "Warm up. " : "") + warmSay) : null;
    script.push({ kind: "move", stageName: "Warm up", name: row[0], say: warmSay, secs: plan ? plan.secs : t.secs, reps: t.reps, round: 0, ...(plan || {}) });
  });
  for (let r = 1; r <= ROUNDS; r++) {
    w.moves.forEach((m: Move, k: number) => {
      const betweenRounds = k === 0 && r > 1 && w.restSec > 0;
      const lookSec = betweenRounds ? w.restSec : FORM_LOOK_SEC;
      if (lookSec > 0) {
        script.push({ kind: "rest", stageName: "Main set", name: "Rest", say: (betweenRounds ? recordedLead(roundPraise(r)) : "") + "Rest, " + String(lookSec) + " seconds", secs: lookSec, reps: 0, round: r, preview: m.name });
      }
      const t = parseTarget(m.amount);
      const isReps = t.reps > 0;
      const moveSay = (k === 0 ? "Round " + String(r) + ". " + recordedLead(roundPush(r, ROUNDS)) : "") + sayMove(m);
      const plan = isReps ? repPlan(coach, m.name, m.amount, t.reps, moveSay) : null;
      script.push({
        ...(plan || {}),
        kind: "move",
        stageName: "Main set",
        name: m.name,
        say: moveSay,
        secs: plan ? plan.secs : t.secs,
        reps: isReps ? t.reps : 0,
        round: r,
      });
    });
  }
  COOLDOWN.forEach((row: string[]) => {
    const t = parseTarget(row[1]);
    script.push({ kind: "move", stageName: "Cool down", name: row[0], say: sayMove({ name: row[0], amount: row[1], cue: "" }), secs: t.secs > 0 ? t.secs : 30, reps: 0, round: 0 });
  });
  const sessionMinutes: number = Math.round(script.reduce((sum: number, it: RunItem) => sum + it.secs, 0) / 60);
  const curItem: RunItem | undefined = runPhase === "run" ? script[runIdx] : undefined;
  // The move whose coach clip is on screen right now: the clip that goes full screen when the phone turns sideways.
  const fullVideoName: string | null = !curItem ? null
    : curItem.kind === "move" ? (coachDemo(coach, curItem.name) ? curItem.name : null)
    : curItem.preview && coachDemo(coach, curItem.preview) ? curItem.preview : null;
  // Loads the next clip's poster while this item plays, so the change of move shows a picture, not black.
  const nextItem: RunItem | undefined = runPhase === "run" ? script[runIdx + 1] : undefined;
  const nextClip = nextItem ? coachDemo(coach, nextItem.kind === "move" ? nextItem.name : nextItem.preview || "") : null;
  const nextPoster: string = nextClip ? nextClip.poster : "";
  useEffect(() => {
    if (nextPoster) new Image().src = nextPoster;
  }, [nextPoster]);
  function toggleRun() {
    if (runOn) hush();
    else if (curItem && curItem.kind === "rest" && curItem.preview) scheduleFormCue(curItem.preview);
    setRunOn(!runOn);
  }

  // Reps tick by themselves: the move's time divided by its rep count is the seconds per rep. A tap adds one rep on top.
  const paceSec: number = curItem && curItem.paceSec ? curItem.paceSec : CLOCK_PACE_SEC;
  const clipPaced: boolean = !!curItem && !!curItem.leadSec;
  const elapsed: number = curItem ? curItem.secs - Math.max(0, runLeft) : 0;
  // With a clip, each rep the coach finishes on screen counts one (see onCoachRep). The clock only steps in,
  // a rep and a half late, if the video is not playing.
  const autoReps: number = !curItem || curItem.reps <= 0 ? 0
    : clipPaced ? Math.max(0, Math.floor((elapsed - (curItem.leadSec || 0) - 1.5 * paceSec) / paceSec))
    : Math.min(curItem.reps, Math.floor(elapsed / (curItem.secs / curItem.reps) + 0.0001));
  const repCount: number = !curItem || curItem.reps <= 0 ? 0 : Math.min(curItem.reps, clipPaced ? Math.max(autoReps, runCount) : autoReps + runCount);
  // One tick per rep, auto or tapped. The last rep gets the beep instead.
  useEffect(() => {
    if (!runOn || !curItem || curItem.reps <= 0 || repCount <= 0) return;
    sayRep(curItem, repCount, paceSec);
    if (clipPaced && (curItem.sides || 1) > 1 && repCount * 2 === curItem.reps) {
      setSideChange(true);
      setTimeout(() => setSideChange(false), SIDE_CHANGE_SEC * 1000);
    }
    if (repCount >= curItem.reps) {
      // The last rep is done ahead of the clock: finish the move now instead of waiting for the timer.
      if (runLeft > 0) advance();
      return;
    }
    tick(repCount);
  }, [repCount, runIdx]);
  // Holds and carries have no reps to count, so the coach marks the middle and the end instead.
  useEffect(() => {
    if (!runOn || !curItem || curItem.kind !== "move" || curItem.reps > 0 || curItem.secs < 20) return;
    const eachSide = /each/.test(curItem.say);
    if (runLeft === Math.floor(curItem.secs / 2)) sayIfRecorded(eachSide ? "Switch sides" : "Halfway. Keep breathing");
    else if (runLeft === 8 && curItem.secs >= 40) sayIfRecorded("Almost there");
  }, [runLeft, runIdx]);
  function onCoachRep() {
    if (runOn) setRunCount((c: number) => c + 1);
  }

  // Where the main set starts: Skip warm-up jumps here.
  const firstMainIdx: number = Math.max(0, script.findIndex((it: RunItem) => it.stageName === "Main set"));

  // Full rounds finished before script position idx: a round counts once its last move is behind you.
  function roundsBefore(idx: number): number {
    let count = 0;
    for (let r = 1; r <= ROUNDS; r++) {
      let last = -1;
      script.forEach((it: RunItem, i: number) => {
        if (it.kind === "move" && it.round === r) last = i;
      });
      if (last >= 0 && last < idx) count++;
    }
    return count;
  }

  // Ends the session and opens the Done screen, where the bell is confirmed and the day is saved.
  function finishRun(reachedIdx: number) {
    hush();
    beep(1, true);
    speak("Session complete. Nice work.", 800);
    setDoneRounds(roundsBefore(reachedIdx));
    setDoneKg(bellKg);
    setDoneAllReps(true);
    setRunPhase("done");
    setRunOn(false);
    setRunLeft(0);
    setRunCount(0);
  }

  // Jumps to script item `target`: one beep between moves, two for rest or a new part, then speaks it.
  function goTo(target: number) {
    const cur = script[runIdx];
    const nxt = script[target];
    if (!cur || !nxt) {
      finishRun(script.length);
      return;
    }
    const stageChange = nxt.stageName !== cur.stageName;
    const big = stageChange || nxt.kind === "rest" || cur.kind === "rest";
    beep(big ? 2 : 1);
    // After a counted set the last number gets a moment to land before the next thing is announced.
    const counted = cur.kind === "move" && cur.reps > 0;
    speak((stageChange ? nxt.stageName + ". " : "") + nxt.say, counted ? 950 : big ? 650 : 350);
    if (nxt.kind === "rest" && nxt.preview) scheduleFormCue(nxt.preview);
    setRunIdx(target);
    setRunLeft(nxt.secs);
    setRunCount(0);
    setRunOn(true);
  }

  function advance() {
    goTo(runIdx + 1);
  }

  // The Next button: stops what the coach is saying and moves on now.
  function skipToNext() {
    hush();
    advance();
  }

  function skipWarmup() {
    hush();
    goTo(firstMainIdx);
  }

  // End workout: before the main set there is nothing to save, so it just stops.
  function endWorkout() {
    if (!curItem || curItem.stageName === "Warm up") {
      runStop();
      return;
    }
    finishRun(runIdx);
  }

  // Saves the Done screen: the session log for the bell progression, one weight entry per move, and today as trained.
  function saveWorkout() {
    const bellMoves: string[] = moveNames.filter((name: string) => NO_BELL_MOVES.indexOf(name) < 0);
    const weightMap: Record<string, number> = {};
    bellMoves.forEach((name: string) => {
      weightMap[name] = doneKg;
    });
    const entry: SessionLog = {
      date: todayStr,
      day: String(day),
      minutes: Math.max(1, Math.round(timer.sessionSec / 60)),
      target: mainRounds,
      rounds: doneRounds,
      notes: "",
      unit: "kg",
      weights: weightMap,
      topReps: doneAllReps && doneRounds >= mainRounds,
    };
    const nextSessions: SessionLog[] = [entry, ...sessionLogs.filter((x: SessionLog) => x.date !== todayStr || x.day !== String(day))];
    setSessionLogs(nextSessions);
    saveSessionLogs(nextSessions);
    const when = new Date().toLocaleDateString();
    const nextLog: LogEntry[] = [...bellMoves.map((name: string) => ({ move: name, kg: doneKg, when: when })), ...log];
    setLog(nextLog);
    setSaveFailed(!saveLog(nextLog));
    markToday();
    setRunPhase("idle");
    setRunIdx(0);
  }

  function discardWorkout() {
    timer.reset();
    setRunPhase("idle");
    setRunIdx(0);
  }

  useEffect(() => {
    if (!runOn) return;
    const id = setInterval(() => setRunLeft((l: number) => l - 1), 1000);
    return () => clearInterval(id);
  }, [runOn]);

  useEffect(() => {
    if (!runOn || runLeft > 0) return;
    advance();
  }, [runLeft, runOn, runIdx]);

  useEffect(() => {
    setRunOn(false);
    setRunPhase("idle");
    setRunIdx(0);
    setRunLeft(0);
    setRunCount(0);
  }, [day]);

  useEffect(() => {
    if (runPhase === "run") return;
    try {
      const d: any = document;
      if (d.fullscreenElement && d.exitFullscreen) {
        const pr: any = d.exitFullscreen();
        if (pr && pr.catch) pr.catch(() => undefined);
      }
    } catch {
      // nothing to exit
    }
  }, [runPhase]);

  // While a full session runs, the workout view covers the whole screen.
  const sessionWrap = (body: any) =>
    runPhase !== "idle" ? (
      <div
        className="kb-session"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 50,
          backgroundColor: theme.bg.base,
          backgroundImage: theme.bg.page,
          color: theme.text.primary,
          overflowY: "auto",
          overscrollBehavior: "contain",
          WebkitOverflowScrolling: "touch",
          boxSizing: "border-box",
          padding: "calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(32px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left))",
        } as CSSProperties}
      >
        <div className="kb-session-inner" style={{ maxWidth: 640, margin: "0 auto" }}>{body}</div>
      </div>
    ) : (
      body
    );

  // Starts the session at script item `from`: 0 for the full session, firstMainIdx to skip the warm-up.
  function runStart(from: number) {
    unlockAudio();
    rewindMusic();
    timer.reset();
    setRunIdx(from);
    setRunLeft(script[from].secs);
    setRunCount(0);
    setRunPhase("run");
    setRunOn(true);
    setSettingsOpen(false);
    try {
      const de: any = document.documentElement;
      const pr: any = de && de.requestFullscreen ? de.requestFullscreen() : null;
      if (pr && pr.catch) pr.catch(() => undefined);
    } catch {
      // real fullscreen is not allowed here; the overlay covers the screen instead
    }
    try {
      window.scrollTo(0, 0);
    } catch {
      // no scrolling here
    }
    beep(2);
    speak(script[from].stageName + ". " + script[from].say, 650);
  }

  function runStop() {
    hush();
    releaseAudio();
    setRunOn(false);
    setRunPhase("idle");
    setRunIdx(0);
    setRunLeft(0);
    setRunCount(0);
  }

  // One tap per rep. The last rep beeps and moves on to the next move.
  function tapRep() {
    if (!curItem || !runOn || curItem.reps <= 0) return;
    if (repCount + 1 >= curItem.reps) {
      advance();
    } else {
      setRunCount(runCount + 1);
    }
  }

  // Remove any default page margin and paint the page edge in the same blue, so no light frame shows.
  useEffect(() => {
    try {
      const body = document.body;
      const html = document.documentElement;
      body.style.margin = "0";
      body.style.padding = "0";
      body.style.background = theme.edge;
      html.style.background = theme.edge;
    } catch {
      // not available in this viewer
    }
  }, [mode]);
  const [days, setDays] = useState<string[]>(() => loadDays());
  const todayStr = isoOf(new Date());
  const trainedToday = days.indexOf(todayStr) >= 0;

  const [sessions, setSessions] = useState<Record<string, number>>(() => loadSessions());

  // Adds the running session total to today's saved time, then starts a fresh session.
  function commitSession() {
    const add = timer.sessionSec;
    if (add <= 0) return;
    const next: Record<string, number> = { ...sessions, [todayStr]: (sessions[todayStr] || 0) + add };
    setSessions(next);
    saveSessions(next);
    timer.reset();
  }

  function markToday() {
    commitSession();
    if (days.indexOf(todayStr) >= 0) return;
    const next: string[] = [...days, todayStr];
    setDays(next);
    saveDays(next);
  }

  let streak = 0;
  const cursor = new Date();
  if (!trainedToday) cursor.setDate(cursor.getDate() - 1);
  while (days.indexOf(isoOf(cursor)) >= 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const weekLabels: string[] = ["M", "T", "W", "T", "F", "S", "S"];
  const nowDate = new Date();
  const mondayOffset = (nowDate.getDay() + 6) % 7;
  const week: { iso: string; label: string }[] = weekLabels.map((label: string, i: number) => {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - mondayOffset + i);
    return { iso: isoOf(d), label: label };
  });
  const trainedThisWeek = week.filter((x: { iso: string; label: string }) => days.indexOf(x.iso) >= 0).length;
  const [photos, setPhotos] = useState<Photo[]>(() => loadPhotos());
  const [photoView, setPhotoView] = useState<string>("gallery");
  const [photoDate, setPhotoDate] = useState<string>(todayIso());
  const [photoMsg, setPhotoMsg] = useState<string>("");
  const [cmpA, setCmpA] = useState<string>("");
  const [cmpB, setCmpB] = useState<string>("");

  function addPhoto(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files && input.files[0];
    if (!file) return;
    setPhotoMsg("Adding photo…");
    compressImage(file)
      .then((data: string) => {
        const next: Photo[] = [...photos, { id: String(Date.now()), date: photoDate, data: data }];
        next.sort((a: Photo, b: Photo) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        if (savePhotos(next)) {
          setPhotos(next);
          setPhotoMsg("");
        } else {
          setPhotos(next);
          setPhotoMsg("Added, but it could not be saved on this device, so it will be gone when you close the page.");
        }
      })
      .catch(() => setPhotoMsg("That photo could not be read. Try a JPEG or PNG."));
    input.value = "";
  }

  function removePhoto(id: string) {
    const next = photos.filter((p: Photo) => p.id !== id);
    setPhotos(next);
    savePhotos(next);
  }
  const allLog: LogEntry[] = [...log, ...HISTORY];

  const card: CSSProperties = {
    background: theme.bg.subtle,
    borderRadius: 20,
    padding: 20,
    border: "none",
    boxShadow: theme.shadow.card,
  };

  const eyebrow: CSSProperties = {
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: theme.text.secondary,
    marginBottom: 12,
  };

  const bigTitle: CSSProperties = {
    fontSize: 40,
    lineHeight: "44px",
    fontWeight: theme.weight.semibold,
    letterSpacing: "-0.03em",
    margin: 0,
    color: theme.text.primary,
  };

  const subtle: CSSProperties = { fontSize: 15, lineHeight: "22px", color: theme.text.secondary };

  const libCardId = (name: string): string => "lib-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const thumbOf = (name: string): string => MUSCLE[name] || MUSCLE[name.replace(/s$/, "")] || "";
  const listRow = (left: string, right: string, key: string, last: boolean) => (
    <div
      key={key}
      className="kb-row"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 16,
        padding: "14px 0",
        borderBottom: last ? "none" : "1px solid " + theme.border.subtle,
        flexWrap: "wrap",
      }}
    >
      <div style={{ flex: "1 1 auto", minWidth: 0, fontSize: 17, color: theme.text.primary, wordBreak: "normal", overflowWrap: "normal" }}>{left}</div>
      <div style={{ fontSize: 15, color: theme.text.secondary, marginLeft: "auto", textAlign: "right" }}>{right}</div>
    </div>
  );

  const modes: Mode[] = ["light", "dark"];

  function chooseMode(m: Mode) {
    setMode(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      // not saved, still applies for this visit
    }
  }
  const tabs: { id: Tab; label: string }[] = [
    { id: "workout", label: "Today" },
    { id: "progress", label: "Progress" },
  ];
  function openSettings() {
    setSettingsOpen(true);
  }
  function closeSettings() {
    setSettingsOpen(false);
  }

  // Opens a move in the library, scrolled to its card.
  function openMove(name: string) {
    const found = LIBRARY.find((L: LibItem) => L.name === name || L.name === canonicalMoveName(name));
    setLibOpen(found ? found.name : "");
    setTab("library");
    setTimeout(() => {
      const el = found ? document.getElementById(libCardId(found.name)) : null;
      try {
        if (el) el.scrollIntoView({ block: "start" });
        else window.scrollTo(0, 0);
      } catch {
        // no scrolling here
      }
    }, 0);
  }

  const WEEKDAY_NAMES: string[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const calendarDay: number = planDayFor(new Date()).id;

  // Today: the day's workout, its moves, and one Start button.
  const todayBody = () => (
    <div className="kb-today" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: theme.text.secondary }}>
          {WEEKDAY_NAMES[day - 1] + " · " + String(sessionMinutes) + " min · " + String(bellKg) + " kg"}
        </div>
        <button
          onClick={() => setDayPickerOpen(!dayPickerOpen)}
          aria-expanded={dayPickerOpen}
          aria-label={today.title + ". Change day"}
          style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}
        >
          <span className="kb-wk-target" style={{ fontSize: 32, lineHeight: "38px", fontWeight: 800, letterSpacing: "-0.02em", color: "#FBBF24", overflowWrap: "anywhere" }}>{today.title}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "0 0 auto", color: theme.text.secondary, transform: dayPickerOpen ? "rotate(180deg)" : "none" }}><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {dayPickerOpen ? (
        <div role="group" aria-label="Plan day" style={{ ...card, padding: "4px 16px" }}>
          {PLAN_DAYS.map((d, idx: number) => (
            <button
              key={d.id}
              onClick={() => {
                setDay(d.id);
                setDayPickerOpen(false);
              }}
              aria-pressed={day === d.id}
              style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", background: "none", border: "none", borderBottom: idx === PLAN_DAYS.length - 1 ? "none" : "1px solid " + theme.border.subtle, padding: "12px 0", cursor: "pointer", textAlign: "left" }}
            >
              <span style={{ width: 40, fontSize: 14, fontWeight: 700, color: day === d.id ? "#22D3EE" : theme.text.secondary }}>{d.weekday}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: day === d.id ? 700 : 500, color: day === d.id ? "#22D3EE" : theme.text.primary }}>{d.title}</span>
              {d.id === calendarDay ? <span style={{ fontSize: 12, fontWeight: 600, color: theme.text.secondary }}>Today</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      <div style={{ ...card, padding: "4px 16px" }}>
        {w.moves.map((m: Move, idx: number) => (
          <button
            key={String(idx)}
            onClick={() => openMove(m.name)}
            aria-label={"Learn " + m.name}
            style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minWidth: 0, background: "none", border: "none", borderBottom: idx === w.moves.length - 1 ? "none" : "1px solid " + theme.border.subtle, padding: "10px 0", cursor: "pointer", textAlign: "left" }}
          >
            {thumbOf(m.name) ? (
              <img src={thumbOf(m.name)} alt="" style={{ width: 52, height: 52, flex: "0 0 52px", borderRadius: 12, objectFit: "cover", background: "#050C18" }} />
            ) : (
              <div style={{ width: 52, height: 52, flex: "0 0 52px", borderRadius: 12, background: "#050C18" }} />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 600, color: theme.text.primary, overflowWrap: "anywhere" }}>{m.name}</div>
              <div style={{ fontSize: 14, color: theme.text.secondary, marginTop: 2 }}>{m.amount}</div>
            </div>
            <div style={{ fontSize: 20, color: theme.text.secondary, lineHeight: "20px" }}>{"›"}</div>
          </button>
        ))}
      </div>
      <div style={{ fontSize: 14, color: theme.text.secondary, textAlign: "center" }}>
        {String(ROUNDS) + (ROUNDS === 1 ? " round" : " rounds") + " · rest " + String(restSec) + "s · warm-up and cool-down included"}
      </div>
      {settingsOpen ? null : (
        <div
          className="kb-startbar"
          style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20, padding: "28px 20px calc(16px + env(safe-area-inset-bottom)) 20px", background: "linear-gradient(to bottom, rgba(5, 8, 12, 0) 0%, rgba(5, 8, 12, 0.82) 45%, rgba(5, 8, 12, 0.95) 100%)", pointerEvents: "none", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}
        >
          <button
            onClick={() => runStart(0)}
            style={{ ...SMALL_BTN, display: "block", width: "100%", maxWidth: 600, height: 54, borderRadius: 27, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A", fontSize: 17, fontWeight: 700, boxShadow: "0 6px 22px rgba(34, 211, 238, 0.35)", pointerEvents: "auto" }}
          >
            Start workout
          </button>
          <button
            onClick={() => runStart(firstMainIdx)}
            style={{ background: "none", border: "none", padding: "6px 12px", cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 600, pointerEvents: "auto" }}
          >
            Skip warm-up
          </button>
        </div>
      )}
    </div>
  );

  // Where you are in the session, in words: "Warm-up · 2 of 5", "Round 1 of 2", "Rest", "Cool down · 1 of 3".
  const runLabel = (item: RunItem): string => {
    if (item.kind === "rest") return "Rest";
    if (item.stageName === "Main set") return "Round " + String(item.round) + " of " + String(ROUNDS);
    const part = script.filter((it: RunItem) => it.stageName === item.stageName);
    const label = item.stageName === "Warm up" ? "Warm-up" : item.stageName;
    return label + " · " + String(part.indexOf(item) + 1) + " of " + String(part.length);
  };

  // The live session: coach video, move, count, and two buttons.
  const runBody = (item: RunItem) => {
    const resting = item.kind === "rest" && !!item.preview;
    // The amount line stays only when it says something the count does not, like "each side".
    const amount: string = item.kind === "move" ? item.say.slice(Math.max(0, item.say.indexOf(item.name + ", ")) + item.name.length + 2) : "";
    const textBtn: CSSProperties = { background: "none", border: "none", padding: "6px 4px", cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 600 };
    return (
      <div className={"kb-run" + (resting ? " kb-resting" : "") + (fullVideoName ? " kb-full-on" : "")} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 32 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: theme.text.secondary }}>{runLabel(item)}</div>
          {item.stageName === "Warm up" ? (
            <button onClick={skipWarmup} style={textBtn}>Skip warm-up</button>
          ) : item.stageName === "Cool down" ? (
            <button onClick={() => finishRun(script.length)} style={textBtn}>Skip cool-down</button>
          ) : null}
        </div>
        <div style={{ height: 4, borderRadius: 2, background: theme.fill.secondary, overflow: "hidden" }}>
          <div style={{ width: String(Math.round(((runIdx + 1) / script.length) * 100)) + "%", height: "100%", background: "#22D3EE" }} />
        </div>
        {item.kind === "move" && coachDemo(coach, item.name) ? (
          <div className="kb-run-work-demo">
            <SessionDemo key={runIdx} name={item.name} muscleSrc={thumbOf(item.name)} coach={coach} strip playing={runOn && !sideChange} leadSec={item.leadSec} rate={item.clipRate} onRep={item.reps > 0 ? onCoachRep : undefined} />
          </div>
        ) : null}
        {resting && item.preview ? (
          <div className="kb-rest-preview">
            <SessionDemo name={item.preview} muscleSrc={thumbOf(item.preview)} coach={coach} />
          </div>
        ) : null}
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 34, lineHeight: "40px", fontWeight: 800, letterSpacing: "-0.02em", color: theme.text.primary, overflowWrap: "anywhere" }}>{resting && item.preview ? "Next: " + item.preview : item.name}</div>
          {/each/.test(amount) ? (
            <div style={{ fontSize: 18, fontWeight: 600, color: theme.text.secondary, overflowWrap: "anywhere" }}>{amount}</div>
          ) : null}
        </div>
        {item.kind === "move" && item.reps > 0 ? (
          <button
            className="kb-run-rep"
            onClick={tapRep}
            aria-label={"Count a rep of " + item.name}
            style={{ alignSelf: "center", border: "none", background: "none", cursor: "pointer", padding: "0 24px", opacity: runOn ? 1 : 0.5, fontSize: 64, fontWeight: 800, lineHeight: "68px", letterSpacing: "-0.02em", color: "#22D3EE", fontVariantNumeric: "tabular-nums" }}
          >
            {String(repCount) + "/" + String(item.reps)}
          </button>
        ) : (
          <div style={{ textAlign: "center", fontSize: 64, lineHeight: "68px", fontWeight: 800, color: runOn ? "#22D3EE" : theme.text.secondary, fontVariantNumeric: "tabular-nums" }}>{clockOf(Math.max(0, runLeft))}</div>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={toggleRun} style={{ ...SMALL_BTN, flex: 1, height: 52, borderRadius: 26, border: "none", cursor: "pointer", background: theme.fill.secondary, color: theme.text.primary, fontSize: 17 }}>
            {runOn ? "Pause" : "Resume"}
          </button>
          <button onClick={skipToNext} style={{ ...SMALL_BTN, flex: 1, height: 52, borderRadius: 26, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A", fontSize: 17 }}>
            Next
          </button>
        </div>
        <button onClick={endWorkout} style={{ ...textBtn, alignSelf: "center", color: theme.text.secondary }}>
          End workout
        </button>
        {fullVideoName ? (
          <button type="button" className="kb-full-hud" onClick={toggleRun} aria-label={runOn ? "Pause session" : "Resume session"}>
            <span className="kb-full-tag kb-full-name">{item.kind === "rest" ? "Next: " + fullVideoName : fullVideoName}</span>
            <span className="kb-full-tag kb-full-time">{clockOf(Math.max(0, runLeft))}</span>
            {item.kind === "move" && item.reps > 0 ? <span className="kb-full-tag kb-full-reps">{String(repCount) + "/" + String(item.reps)}</span> : null}
            {runOn ? null : <span className="kb-full-tag kb-full-paused">Paused · Tap to resume</span>}
          </button>
        ) : null}
      </div>
    );
  };

  // After the session: confirm the bell and save the day.
  const doneBody = () => {
    const weekCount = trainedThisWeek + (trainedToday ? 0 : 1);
    const stepBtn: CSSProperties = { width: 48, height: 48, borderRadius: 24, border: "none", cursor: "pointer", fontSize: 24, padding: 0, background: theme.fill.secondary, color: theme.text.primary };
    return (
      <div className="kb-done" style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 24 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em", color: theme.text.primary }}>Workout done</div>
          <div style={{ fontSize: 16, color: theme.text.secondary, marginTop: 6 }}>
            {String(Math.max(1, Math.round(timer.sessionSec / 60))) + " min · " + String(doneRounds) + " of " + String(mainRounds) + " rounds · " + String(weekCount) + (weekCount === 1 ? " day" : " days") + " this week"}
          </div>
        </div>
        <div style={{ ...card, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: theme.text.secondary }}>Bell used</div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <button onClick={() => setDoneKg(stepBell(doneKg, -1))} aria-label="Lighter bell" style={stepBtn}>{"−"}</button>
            <div style={{ minWidth: 96, textAlign: "center", fontSize: 36, fontWeight: 800, color: theme.text.primary, fontVariantNumeric: "tabular-nums" }}>{String(doneKg) + " kg"}</div>
            <button onClick={() => setDoneKg(stepBell(doneKg, 1))} aria-label="Heavier bell" style={stepBtn}>+</button>
          </div>
        </div>
        <button
          onClick={() => setDoneAllReps(!doneAllReps)}
          aria-pressed={doneAllReps}
          style={{ ...card, display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", border: "none", cursor: "pointer" }}
        >
          <span style={{ width: 24, height: 24, borderRadius: 6, flex: "0 0 24px", boxSizing: "border-box", background: doneAllReps ? "#22D3EE" : "transparent", border: "2px solid #22D3EE", color: "#04121A", fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{doneAllReps ? "✓" : ""}</span>
          <span style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>I did every rep</span>
        </button>
        <button onClick={saveWorkout} style={{ ...SMALL_BTN, width: "100%", height: 54, borderRadius: 27, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A", fontSize: 17, fontWeight: 700 }}>
          Save workout
        </button>
        <button onClick={discardWorkout} style={{ alignSelf: "center", background: "none", border: "none", padding: "6px 12px", cursor: "pointer", color: theme.text.secondary, fontSize: 15, fontWeight: 600 }}>
          {"Don’t save"}
        </button>
      </div>
    );
  };

  const workoutScreen = () => sessionWrap(
    runPhase === "run" && curItem ? runBody(curItem) : runPhase === "done" ? doneBody() : todayBody(),
  );

  const libraryScreen = () => (
    <div className="kb-screen kb-lib" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <button
          onClick={() => {
            setTab("workout");
            try {
              window.scrollTo(0, 0);
            } catch {
              // no scrolling here
            }
          }}
          style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: "4px 0", marginBottom: 12, cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 600 }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Today</span>
        </button>
        <div style={eyebrow}>Every move</div>
        <h1 style={bigTitle}>Library</h1>
        <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
          Tap a move for the picture, and for Setup, Do and Avoid. Pick a swap and tap Use to put it in your workout.
        </div>
      </div>
      {LIBRARY.map((item: LibItem) => {
        const isOpenL = libOpen === item.name;
        const thumb = MUSCLE[item.name] || item.image || "";
        const thumbIsMuscle = !!MUSCLE[item.name];
        const hasBoth = !!item.image && !!MUSCLE[item.name];
        const showPhoto = !!item.image && (libPhoto[item.name] === true || !MUSCLE[item.name]);
        const activeSwap = swaps[item.name];
        const photoNode = item.image ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <img
              src={item.image}
              alt={item.name}
              onError={(e: any) => {
                const el = e && e.currentTarget;
                if (!el) return;
                el.style.display = "none";
                const note = el.nextSibling;
                if (note && note.style) note.style.display = "block";
              }}
              style={{ display: "block", width: "100%", height: 260, objectFit: "cover", borderRadius: 16, background: "#050C18" }}
            />
            <div style={{ display: "none", fontSize: 14, color: theme.text.secondary, background: "#050C18", borderRadius: 16, padding: "18px 16px", textAlign: "center" }}>
              {MUSCLE[item.name] ? "Photo unavailable here. Tap Muscles to see the picture." : "Photo unavailable here."}
            </div>
            {item.photoNote ? <div style={subtle}>{item.photoNote}</div> : null}
            {item.credit && item.creditUrl ? (
              <a href={item.creditUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: theme.text.secondary }}>
                {"Photo: " + item.credit}
              </a>
            ) : null}
          </div>
        ) : null;
        return (
          <div key={item.name} id={libCardId(item.name)} className={"kb-lib-card" + (isOpenL ? " kb-open" : "")} style={{ ...card, padding: 0, overflow: "hidden" }}>
            <button
              onClick={() => setLibOpen(isOpenL ? "" : item.name)}
              aria-label={item.name}
              className="kb-lib-head"
              style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", border: "none", background: "none", padding: 16, textAlign: "left", cursor: "pointer", color: theme.text.primary }}
            >
              <div className="kb-lib-thumb" style={{ position: "relative", width: 72, height: 72, borderRadius: 18, overflow: "hidden", flex: "0 0 72px", background: "#050C18", border: "1px solid rgba(34,211,238,0.25)", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", color: "#22D3EE" }}>
                <NavIcon id="workout" />
                {thumb ? (
                  <img
                    src={thumb}
                    alt=""
                    onError={(e: any) => {
                      if (e && e.currentTarget) e.currentTarget.style.display = "none";
                    }}
                    style={{ position: "absolute", top: 0, left: 0, display: "block", width: "100%", height: "100%", objectFit: thumbIsMuscle ? "contain" : "cover", padding: 0, boxSizing: "border-box", background: "#050C18" }}
                  />
                ) : null}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>{item.name}</div>
                <div style={{ ...subtle, marginTop: 2 }}>{item.muscles}</div>
                {activeSwap ? <div style={{ fontSize: 12, fontWeight: 600, color: "#22D3EE", marginTop: 4 }}>{"Swapped for " + activeSwap[0]}</div> : null}
              </div>
              <div className="kb-lib-chev" style={{ fontSize: 22, color: theme.text.secondary, transform: isOpenL ? "rotate(90deg)" : "none", lineHeight: "22px" }}>{"\u203a"}</div>
            </button>
            {isOpenL ? (
              <div className="kb-lib-detail" style={{ padding: "0 16px 18px 16px", display: "flex", flexDirection: "column", gap: 16 }}>
                {coachDemo(coach, item.name) ? (
                  <ChoicePreview name={item.name} muscleSrc={MUSCLE[item.name] || ""} coach={coach} photo={photoNode} />
                ) : (
                  <>
                    {hasBoth ? (
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => setLibPhoto((prev: Record<string, boolean>) => ({ ...prev, [item.name]: false }))}
                          style={{ ...pillBtn(!showPhoto ? "#22D3EE" : theme.fill.secondary, !showPhoto ? "#04121A" : theme.text.secondary), ...SMALL_BTN, flex: 1 }}
                        >
                          Muscles
                        </button>
                        <button
                          onClick={() => setLibPhoto((prev: Record<string, boolean>) => ({ ...prev, [item.name]: true }))}
                          style={{ ...pillBtn(showPhoto ? "#22D3EE" : theme.fill.secondary, showPhoto ? "#04121A" : theme.text.secondary), ...SMALL_BTN, flex: 1 }}
                        >
                          Photo
                        </button>
                      </div>
                    ) : null}
                    {showPhoto && photoNode ? photoNode : MUSCLE[item.name] ? (
                      <FormDemo name={item.name} src={MUSCLE[item.name]} />
                    ) : null}
                  </>
                )}
                <FormCues name={item.name} text={theme.text.secondary} />
                <div>
                  <div style={eyebrow}>Swap it for</div>
                  {item.subs.map((sb: string[], i: number) => {
                    const active = !!activeSwap && activeSwap[0] === sb[0];
                    return (
                      <div
                        key={sb[0]}
                        style={{ padding: "12px 0", display: "flex", alignItems: "center", gap: 12, borderBottom: i === item.subs.length - 1 ? "none" : "1px solid " + theme.border.subtle }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 17, fontWeight: 500, color: theme.text.primary }}>{sb[0]}</div>
                          <div style={{ ...subtle, marginTop: 2 }}>{sb[1]}</div>
                          <div style={{ fontSize: 13, color: theme.text.secondary, marginTop: 4 }}>{"Works the same: " + sb[2]}</div>
                        </div>
                        <button
                          onClick={() => setSwap(item.name, active ? null : sb)}
                          style={{ ...pillBtn(active ? "rgba(34, 211, 238, 0.16)" : "#22D3EE", active ? "#22D3EE" : "#04121A"), ...SMALL_BTN, flex: "0 0 auto" }}
                        >
                          {active ? "In use \u2713" : "Use"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      <div style={card}>
        <div style={eyebrow}>Beginner glossary</div>
        <GlossaryList />
      </div>
    </div>
  );

  const photosSection = () => {
    const first = photos.length > 0 ? photos[0] : null;
    const lastP = photos.length > 0 ? photos[photos.length - 1] : null;
    const aId = cmpA || (first ? first.id : "");
    const bId = cmpB || (lastP ? lastP.id : "");
    const pa = photos.find((p: Photo) => p.id === aId);
    const pb = photos.find((p: Photo) => p.id === bId);
    const seg = (id: string, label: string) => (
      <button
        key={id}
        onClick={() => setPhotoView(id)}
        style={{
          flex: 1,
          height: 36,
          border: "none",
          borderRadius: 11,
          cursor: "pointer",
          fontSize: 15,
          fontWeight: 600,
          background: photoView === id ? theme.bg.elevated : "transparent",
          color: photoView === id ? theme.text.primary : theme.text.secondary,
        }}
      >
        {label}
      </button>
    );
    const picker = (value: string, set: (v: string) => void, label: string) => (
      <div style={{ flex: "1 1 200px" }}>
        <div style={{ ...subtle, marginBottom: 6 }}>{label}</div>
        <select
          value={value}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => set(e.target.value)}
          style={{
            width: "100%",
            height: 44,
            borderRadius: 12,
            border: "1px solid " + theme.border.default,
            background: theme.bg.elevated,
            color: theme.text.primary,
            fontSize: 16,
            padding: "0 12px",
          }}
        >
          {photos.map((p: Photo) => (
            <option key={p.id} value={p.id}>
              {prettyDate(p.date)}
            </option>
          ))}
        </select>
      </div>
    );
    return (
      <div className="kb-photos" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <div style={eyebrow}>Progress pictures</div>
          <div style={subtle}>Add a photo each month and compare how far you have come.</div>
        </div>
        <div style={card}>
          <div style={eyebrow}>Add a photo</div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="date"
              value={photoDate}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setPhotoDate(e.target.value || todayIso())}
              style={{
                height: 44,
                borderRadius: 12,
                border: "1px solid " + theme.border.default,
                background: theme.bg.elevated,
                color: theme.text.primary,
                fontSize: 16,
                padding: "0 12px",
              }}
            />
            <label style={{ ...pillBtn(theme.fill.primary, theme.text.onPrimary), ...MEDIUM_BTN, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              Choose photo
              <input type="file" accept="image/*" onChange={addPhoto} style={{ display: "none" }} />
            </label>
          </div>
          {photoMsg ? <div style={{ ...subtle, marginTop: 12 }}>{photoMsg}</div> : null}
          <div style={{ ...subtle, marginTop: 12 }}>
            Photos are shrunk and kept only on this device and browser. Clearing your browser data removes them.
          </div>
        </div>
        {photos.length > 0 ? (
          <div className="kb-photo-seg" style={{ display: "flex", background: theme.fill.secondary, borderRadius: 14, padding: 3, gap: 2 }}>
            {seg("gallery", "Gallery")}
            {seg("compare", "Compare")}
          </div>
        ) : null}
        {photos.length > 0 && photoView === "gallery" ? (
          <div className="kb-photo-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
            {photos.map((p: Photo) => (
              <div key={p.id} style={{ ...card, padding: 0, overflow: "hidden" }}>
                <img src={p.data} alt={"Progress photo from " + prettyDate(p.date)} style={{ display: "block", width: "100%", aspectRatio: "3 / 4", objectFit: "cover" }} />
                <div style={{ padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>{prettyDate(p.date)}</div>
                  <button
                    onClick={() => removePhoto(p.id)}
                    style={{ border: "none", background: "none", color: theme.text.secondary, fontSize: 14, cursor: "pointer", padding: 0 }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {photos.length > 0 && photoView === "compare" ? (
          <div className="kb-photo-compare" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {picker(aId, setCmpA, "Before")}
              {picker(bId, setCmpB, "After")}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
              {[pa, pb].map((p: Photo | undefined, i: number) =>
                p ? (
                  <div key={String(i)} style={{ ...card, padding: 0, overflow: "hidden" }}>
                    <img src={p.data} alt={"Progress photo from " + prettyDate(p.date)} style={{ display: "block", width: "100%", aspectRatio: "3 / 4", objectFit: "cover" }} />
                    <div style={{ padding: 14, fontSize: 16, fontWeight: 600, color: theme.text.primary }}>{prettyDate(p.date)}</div>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const progressScreen = () => {
    const names: string[] = [];
    allLog.forEach((e: LogEntry) => {
      if (names.indexOf(e.move) < 0) names.push(e.move);
    });
    return (
      <div className="kb-screen kb-prog" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div>
          <div style={eyebrow}>Your training</div>
          <h1 style={bigTitle}>Progress</h1>
        </div>
        <div className="kb-prog-tiles" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          {[
            [String(trainedThisWeek) + "/7", "This week"],
            [String(days.length), "Workouts"],
            [String(Math.round(Object.keys(sessions).reduce((a: number, k: string) => a + (sessions[k] || 0), 0) / 60)), "Minutes"],
          ].map((t: string[]) => (
            <div key={t[1]} style={{ background: theme.bg.subtle, borderRadius: 20, padding: "14px 14px 12px", boxShadow: theme.shadow.card, minWidth: 0 }}>
              <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 800, color: theme.text.primary, letterSpacing: "-0.02em" }}>{t[0]}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>{t[1]}</div>
            </div>
          ))}
        </div>
        <ProgressionCard bellKg={bellKg} status={progressionStatus(sessionLogs, bellKg)} onBell={(kg: number) => { setBellKg(kg); saveBell(kg); }} bg={theme.bg.subtle} fill={theme.fill.secondary} text={theme.text.primary} sub={theme.text.secondary} shadow={theme.shadow.card} />
        {names.length > 0 ? (
          <div>
            <div style={eyebrow}>Latest weights</div>
            <div style={{ ...card, padding: "4px 20px" }}>
              {names.map((n: string, idx: number) => {
                const latest = allLog.filter((e: LogEntry) => e.move === n)[0];
                return listRow(n, String(latest.kg) + " kg \u00b7 " + latest.when, "p" + n, idx === names.length - 1);
              })}
            </div>
          </div>
        ) : null}
        {photosSection()}
        {savingWorks ? null : <div style={subtle}>{"This page can\u2019t save on your device here, so logs last only while it is open."}</div>}
      </div>
    );
  };

  return (
    <div
      className={mode === "dark" ? "kb-root kb-dark" : "kb-root"}
      data-grok-keep-colors=""
      style={{
        colorScheme: mode,
        position: "relative",
        zIndex: 0,
        backgroundColor: theme.bg.base,
        backgroundImage: theme.bg.page,
        color: theme.text.primary,
        fontFamily: theme.font.family,
        minHeight: "100vh",
        boxSizing: "border-box",
        padding: "calc(24px + env(safe-area-inset-top)) 20px 140px",
      }}
    >
      <style>
        {".kb-root button, .kb-root input, .kb-root select, .kb-root option, .kb-root a, .kb-root label { color: inherit; } " +
          ".kb-root option { background: " + theme.bg.subtle + "; color: " + theme.text.primary + "; } " +
          ".kb-root button { transition: transform 0.08s ease, filter 0.08s ease; } " +
          ".kb-root button:active:not(:disabled) { transform: translateY(1px) scale(0.985); filter: brightness(0.95); } " +
          ".kb-dark, .kb-dark div, .kb-dark span, .kb-dark h1, .kb-dark p, .kb-dark label, .kb-dark a, .kb-dark button, .kb-dark input, .kb-dark select, .kb-dark option { color: #F3F6FA; }"}
      </style>
      <nav className="kb-side" aria-label="Sections" style={{ display: "none" }}>
        {["workout", "progress"].map((id: string) => {
          const found = tabs.find((t: { id: Tab; label: string }) => t.id === id);
          const label = found ? found.label : id;
          const active = tab === id;
          return (
            <button
              key={id}
              className={"kb-side-item" + (active ? " kb-active" : "")}
              onClick={() => {
                setTab(id as Tab);
                setSettingsOpen(false);
                try {
                  window.scrollTo(0, 0);
                } catch {
                  // no scrolling here
                }
              }}
              aria-current={active ? "page" : undefined}
            >
              <NavIcon id={id} size={20} />
              <span>{label}</span>
            </button>
          );
        })}
        <div className="kb-side-spacer" />
        <button
          className={"kb-side-item" + (settingsOpen ? " kb-active" : "")}
          onClick={() => (settingsOpen ? closeSettings() : openSettings())}
          aria-expanded={settingsOpen}
        >
          <NavIcon id="settings" size={20} />
          <span>Settings</span>
        </button>
      </nav>
      <div className="kb-main" style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        {layout === 1 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 18, background: theme.bg.elevated, borderRadius: 32, padding: 20, boxShadow: theme.shadow.card }}>
            <Logo size={84} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.025em", color: theme.text.primary, lineHeight: "32px" }}>Kettlebell Workout</div>
              <div style={{ fontSize: 15, color: theme.text.secondary, marginTop: 4 }}>Your daily plan</div>
            </div>
          </div>
        ) : null}
        {layout === 2 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
            <Logo size={60} />
            <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: "-0.035em", color: theme.text.primary, lineHeight: "46px" }}>
              Kettlebell
              <br />
              <span style={{ color: "#22D3EE" }}>Workout</span>
            </div>
          </div>
        ) : null}
        {layout === 3 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center", textAlign: "center", padding: "12px 0" }}>
            <Logo size={96} />
            <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.32em", color: theme.text.secondary }}>KETTLEBELL WORKOUT</div>
          </div>
        ) : null}
        {layout === 4 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center", textAlign: "center", padding: "16px 0" }}>
            <Logo size={120} />
            <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.32em", color: "#22D3EE" }}>KETTLEBELL WORKOUT</div>
          </div>
        ) : null}
        {layout === 5 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center", textAlign: "center", padding: "12px 0" }}>
            <Logo size={96} />
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.4em", color: theme.text.secondary, marginTop: 10 }}>KETTLEBELL</div>
            <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.03em", color: theme.text.primary, lineHeight: "36px" }}>Workout</div>
          </div>
        ) : null}
        {layout === 6 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center", textAlign: "center", background: theme.bg.elevated, borderRadius: 32, padding: "28px 20px", boxShadow: theme.shadow.card }}>
            <Logo size={88} />
            <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.32em", color: theme.text.secondary }}>KETTLEBELL WORKOUT</div>
          </div>
        ) : null}
        {layout === 7 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center", textAlign: "center", padding: "8px 0" }}>
            <Logo size={72} />
            <div style={{ width: 40, height: 2, borderRadius: 2, background: "#22D3EE", opacity: 0.8 }} />
            <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.32em", color: theme.text.secondary }}>KETTLEBELL WORKOUT</div>
          </div>
        ) : null}
        {layout === 8 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "center", textAlign: "center", padding: "24px 0" }}>
            <Logo size={150} />
            <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: "0.5em", color: theme.text.primary }}>KETTLEBELL</div>
          </div>
        ) : null}
        {layout === 9 ? (
          <div className="kb-brand" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 14, alignItems: "center", textAlign: "center", padding: "16px 0" }}>
            <Logo size={130} />
            <div style={{ width: 40, height: 2, borderRadius: 2, background: "#22D3EE", opacity: 0.8 }} />
            <div className="kb-brand-name" style={{ fontSize: 14, fontWeight: 600, letterSpacing: "0.45em", color: "#F3F6FA" }}>KETTLEBELL WORKOUT</div>
            {tab === "workout" && (streak >= 1 || days.length > 0) ? (
              <div className="kb-streak" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 2, fontSize: 16, fontWeight: 700, color: "#FBBF24" }}>
                <span>{String(streak) + " day streak"}</span>
                <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {week.map((x: { iso: string; label: string }) => {
                    const on = days.indexOf(x.iso) >= 0;
                    const isToday = x.iso === todayStr;
                    return (
                      <span
                        key={x.iso}
                        title={x.label}
                        aria-label={x.label + (on ? " trained" : "")}
                        style={{ display: "block", width: 9, height: 9, borderRadius: 5, background: on ? "#22D3EE" : isToday ? "#7C8594" : "rgba(124,133,148,0.35)" }}
                      />
                    );
                  })}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
        <div style={{ height: 16 }} />
        {tab === "workout" ? workoutScreen() : null}
        {tab === "library" ? libraryScreen() : null}
        {tab === "progress" ? progressScreen() : null}
      </div>
      {runPhase === "run" ? null : (
        <nav className="kb-pillnav" aria-label="Main">
          {[["workout", "Today"], ["progress", "Progress"], ["settings", "Settings"]].map((x: string[]) => {
            const active = x[0] === "settings" ? settingsOpen : tab === x[0] && !settingsOpen;
            return (
              <button
                key={x[0]}
                className={"kb-pill" + (active ? " kb-active" : "")}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (x[0] === "settings") {
                    if (settingsOpen) closeSettings();
                    else openSettings();
                    return;
                  }
                  setTab(x[0] as Tab);
                  closeSettings();
                  try {
                    window.scrollTo(0, 0);
                  } catch {
                    // no scrolling here
                  }
                }}
              >
                <NavIcon id={x[0]} size={18} />
                <span>{x[1]}</span>
              </button>
            );
          })}
        </nav>
      )}
      {settingsOpen ? (
        <div
          className="kb-menu"
          style={{ position: "fixed", left: 0, right: 0, top: 0, zIndex: 30, background: theme.bg.elevated, borderBottom: "1px solid " + theme.border.subtle, boxShadow: "0 6px 20px rgba(0,0,0,0.45)", padding: "calc(8px + env(safe-area-inset-top)) 12px 10px", boxSizing: "border-box" }}
        >
          <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: theme.text.secondary, letterSpacing: "0.08em", textTransform: "uppercase" }}>Settings</div>
              <button
                onClick={closeSettings}
                aria-label="Close settings"
                style={{ width: 28, height: 28, borderRadius: 14, border: "none", cursor: "pointer", padding: 0, background: "#22D3EE", color: "#04121A", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></g></svg>
              </button>
            </div>
              <div className="kb-menu-scroll" style={{ maxHeight: "min(70vh, 620px)", overflowY: "auto", WebkitOverflowScrolling: "touch", paddingTop: 2 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="kb-coach-card">
              <CoachPicker coach={coach} onChange={(id: CoachId) => { setCoach(id); saveCoach(id); }} />
              <CoachIntro coach={coach} />
            </div>
            {runPhase === "run" ? (
              <div style={{ fontSize: 13, color: theme.text.secondary }}>Stop the session to change these.</div>
            ) : null}
            {(() => {
              const locked = runPhase === "run";
              const row = (label: string, value: string, minus: () => void, plus: () => void) => (
                <div key={label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px", opacity: locked ? 0.5 : 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary, minWidth: 0, overflowWrap: "anywhere" }}>{label}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto" }}>
                    <button onClick={minus} disabled={locked} aria-label={"Less " + label} style={{ width: 30, height: 30, borderRadius: 15, border: "none", cursor: "pointer", fontSize: 20, padding: 0, background: theme.border.subtle, color: theme.text.primary }}>
                      {"\u2212"}
                    </button>
                    <div style={{ minWidth: 56, textAlign: "center", fontSize: 14, fontWeight: 600, color: theme.text.primary }}>{value}</div>
                    <button onClick={plus} disabled={locked} aria-label={"More " + label} style={{ width: 30, height: 30, borderRadius: 15, border: "none", cursor: "pointer", fontSize: 20, padding: 0, background: theme.border.subtle, color: theme.text.primary }}>
                      +
                    </button>
                  </div>
                </div>
              );
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {row("Rounds", String(mainRounds), () => setDayCfg({ rounds: Math.max(1, mainRounds - 1) }), () => setDayCfg({ rounds: Math.min(8, mainRounds + 1) }))}
                  {row("Rest between rounds", String(w.restSec) + "s", () => setDayCfg({ restSec: Math.max(0, w.restSec - 5) }), () => setDayCfg({ restSec: Math.min(180, w.restSec + 5) }))}
                </div>
              );
            })()}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Beeps</div>
              <button onClick={toggleMute} style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: mute ? theme.border.subtle : "#22D3EE", color: mute ? theme.text.primary : "#04121A" }}>
                {mute ? "Off" : "On"}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Voice</div>
                <div style={{ fontSize: 12, lineHeight: "16px", color: theme.text.secondary, marginTop: 2 }}>During rest, reads the next move and its Setup, Do and Avoid cues.</div>
              </div>
              <button onClick={toggleVoice} style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: voice ? "#22D3EE" : theme.border.subtle, color: voice ? "#04121A" : theme.text.primary }}>
                {voice ? "On" : "Off"}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Music</div>
                <div style={{ fontSize: 12, lineHeight: "16px", color: theme.text.secondary, marginTop: 2 }}>Plays a gym beat during a session. Turn it off to play your own music.</div>
              </div>
              <button onClick={toggleMusic} style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: music ? "#22D3EE" : theme.border.subtle, color: music ? "#04121A" : theme.text.primary }}>
                {music ? "On" : "Off"}
              </button>
            </div>
            <AccountRows rowStyle={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }} btnStyle={SMALL_BTN} subColor={theme.text.secondary} />
              </div>
              </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
