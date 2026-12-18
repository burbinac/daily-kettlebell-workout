import { useGrokTheme, useState, useEffect, CSSProperties, ChangeEvent } from "grok/canvas";
import { AccountRows } from "./auth";
import { FormCues, FormDemo, GlossaryList } from "./beginner";
import { loadCoach, saveCoach, coachDemo } from "./coach";
import { duckMusic, loadMusic, saveMusic, shareSoundWithOtherApps, startMusic, stopMusic } from "./music";
import type { CoachId } from "./coach";
import { ChoicePreview, CoachPicker, TrainerHero, useCoachTiming } from "./coach-ui";
import { loadVoiceClips } from "./voice-loader";
import { ALL_DAYS, LEVELS, LEVEL_DAYS, addAmrapLog, amrapDayFor, amrapWeek, loadAmrapLogs, loadLevel, saveAmrapLogs, saveLevel } from "./amrap";
import type { AmrapLog, Level } from "./amrap";
import { AmrapScreen, Chips, WorkoutPicker, totalLine } from "./amrap-ui";

type Tab = "workout" | "timer" | "videos" | "library" | "progress" | "photos" | "plan";

interface Photo {
  id: string;
  date: string;
  data: string;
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

const VIDEOS: string[][] = [
  ["Goblet squat for beginners", "Start here", "https://www.youtube.com/watch?v=bOSuODsyd6g"],
  ["Kettlebell swing basics", "Hinge, pendulum, first swings", "https://www.youtube.com/watch?v=yHxcTn1UeAc"],
  ["StrongFirst swing drill", "Hike pass and standing tall", "https://www.youtube.com/watch?v=jRhW6kOYNF8"],
  ["Swing tutorial for beginners", "Why you wait for the bell", "https://www.youtube.com/watch?v=6ggi1bqBGeg"],
  ["10 minute swings and squats", "A guided practice session", "https://www.youtube.com/watch?v=VLwajhRb4lQ"],
];




const STORE_KEY = "kettlebell-weight-log-v1";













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
  level: Level;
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
  "Kettlebell hip bridge": "Hip bridge",
  "Suitcase march": "Suitcase carry",
  "One-arm swing": "Two-hand swing",
  "Racked squat": "Goblet squat",
  "Single-arm row": "Deadlift to row",
  "Push press": "Overhead press",
  "Single-leg deadlift": "Kettlebell deadlift",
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

const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

const LIBRARY: LibItem[] = [
  {
    name: "Two-hand swing",
    level: "beginner",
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
    level: "beginner",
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
    level: "beginner",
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
    name: "Suitcase march",
    level: "beginner",
    muscles: "Side core, grip, hip flexors",
    subs: [
      ["Suitcase carry", "The walking version, if you have the room.", "Grip, side core, upper back"],
      ["Standing suitcase hold", "Same job without lifting your knees.", "Side core, grip"],
    ],
  },
  {
    name: "Overhead press",
    level: "beginner",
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
    level: "beginner",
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
    level: "beginner",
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
    level: "beginner",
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
    level: "beginner",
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
    name: "Kettlebell hip bridge",
    level: "beginner",
    muscles: "Glutes, hamstrings",
    subs: [
      ["Hip bridge", "The same lift with no bell.", "Glutes, hamstrings"],
      ["Kettlebell deadlift", "The standing version with the bell.", "Glutes, hamstrings, lower back"],
    ],
  },
  {
    name: "Around the world",
    level: "beginner",
    muscles: "Core, shoulders, grip",
    subs: [
      ["Halo", "A slower circle around your head.", "Shoulders, upper back, core"],
      ["Suitcase carry", "Core work with the bell in one hand.", "Side core, grip, shoulders"],
    ],
  },
  {
    name: "Halo",
    level: "beginner",
    muscles: "Shoulders, upper back, core",
    subs: [
      ["Arm circles", "No weight needed.", "Shoulders, upper back"],
      ["Halo with a light plate or no weight", "A smaller load for the same circle.", "Shoulders, core"],
    ],
  },
  {
    name: "Arm circles",
    level: "beginner",
    muscles: "Shoulders, upper back",
    subs: [
      ["Halo, light bell", "A little load for the same shoulder motion.", "Shoulders, upper back, core"],
      ["Wall slides", "A slow shoulder warm-up against a wall.", "Shoulders, upper back"],
    ],
  },
  {
    name: "Bodyweight squat",
    level: "beginner",
    muscles: "Quads, glutes, inner thighs",
    subs: [
      ["Box or chair squat", "Sit to a seat and stand back up.", "Quads, glutes"],
      ["Goblet squat", "Add a bell at your chest once this feels easy.", "Quads, glutes"],
    ],
  },
  {
    name: "Hip hinge, no weight",
    level: "beginner",
    muscles: "Hamstrings, glutes, lower back",
    subs: [
      ["Wall hip hinge", "Push your hips back to touch a wall behind you.", "Hamstrings, glutes"],
      ["Hip bridge", "The same hip motion lying on your back.", "Glutes, hamstrings"],
    ],
  },
  {
    name: "Hamstring stretch",
    level: "beginner",
    muscles: "Hamstrings, calves",
    subs: [
      ["Lying hamstring stretch with a towel", "Lie on your back and pull one straight leg up gently.", "Hamstrings"],
      ["Seated forward reach", "Sit with legs long and reach toward your toes.", "Hamstrings, lower back"],
    ],
  },
  {
    name: "Hip flexor stretch",
    level: "beginner",
    muscles: "Hip flexors, front of the thigh",
    subs: [
      ["Standing lunge stretch", "No kneeling, so it is easier on your knees.", "Hip flexors, quads"],
      ["Lying quad stretch", "On your side, pull your heel toward your glutes.", "Quads, hip flexors"],
    ],
  },
  {
    name: "Chest and shoulder stretch",
    level: "beginner",
    muscles: "Chest, front of the shoulders",
    subs: [
      ["Doorway chest stretch", "Forearm on a door frame, step gently through.", "Chest, front shoulders"],
      ["Towel stretch behind your back", "Hold a towel wide if your hands do not reach.", "Chest, front shoulders"],
    ],
  },
  {
    name: "Floor press",
    level: "beginner",
    muscles: "Chest, triceps, shoulders",
    subs: [
      ["Overhead press", "Standing, the same pressing muscles.", "Shoulders, triceps"],
      ["Push-up on your knees", "No bell, the same chest work.", "Chest, triceps"],
    ],
  },
  {
    name: "Dead bug",
    level: "beginner",
    muscles: "Abs, deep core",
    subs: [
      ["Plank pull-through", "Core work from a plank.", "Abs, obliques, shoulders"],
      ["Dead bug, no bell", "The same move with empty hands.", "Abs, deep core"],
    ],
  },
  {
    name: "One-arm swing",
    level: "intermediate",
    muscles: "Glutes, hamstrings, grip, side core",
    subs: [
      ["Two-hand swing", "Both hands on the bell, so it is easier to control.", "Glutes, hamstrings, lower back"],
      ["Kettlebell deadlift", "The same hinge done slowly.", "Glutes, hamstrings, lower back"],
    ],
  },
  {
    name: "Kettlebell clean",
    level: "intermediate",
    muscles: "Glutes, hamstrings, upper back, grip",
    subs: [
      ["One-arm swing", "The same hip snap without bringing the bell to your shoulder.", "Glutes, hamstrings, grip"],
      ["Kettlebell deadlift", "The same lift off the floor, done slowly.", "Glutes, hamstrings, lower back"],
    ],
  },
  {
    name: "Racked squat",
    level: "intermediate",
    muscles: "Quads, glutes, side core",
    subs: [
      ["Goblet squat", "Both hands on the bell at your chest.", "Quads, glutes"],
      ["Bodyweight squat", "No load while you learn the pattern.", "Quads, glutes, inner thighs"],
    ],
  },
  {
    name: "Single-arm row",
    level: "intermediate",
    muscles: "Lats, upper back, biceps",
    subs: [
      ["Deadlift to row", "Stand up between rows to rest your back.", "Upper back, lats, biceps"],
      ["Bench-supported one-arm row", "Your free hand on a bench takes strain off your back.", "Lats, upper back, biceps"],
    ],
  },
  {
    name: "Push press",
    level: "intermediate",
    muscles: "Shoulders, triceps, quads",
    subs: [
      ["Overhead press", "No leg drive, with a lighter bell.", "Shoulders, triceps"],
      ["Half-kneeling press", "Kneeling keeps your lower back from arching.", "Shoulders, triceps"],
    ],
  },
  {
    name: "Goblet reverse lunge",
    level: "intermediate",
    muscles: "Quads, glutes, hamstrings",
    subs: [
      ["Goblet squat", "Both feet stay on the floor.", "Quads, glutes"],
      ["Supported split squat", "One leg at a time, holding something for balance.", "Quads, glutes"],
    ],
  },
  {
    name: "Kettlebell snatch",
    level: "advanced",
    muscles: "Glutes, hamstrings, shoulders, grip",
    subs: [
      ["One-arm swing", "The same hip snap, stopping at chest height.", "Glutes, hamstrings, grip"],
      ["Clean and press", "Two steps to get the bell overhead instead of one.", "Glutes, shoulders, triceps"],
    ],
  },
  {
    name: "Turkish get-up",
    level: "advanced",
    muscles: "Shoulders, core, glutes",
    subs: [
      ["Windmill", "Overhead stability without getting down to the floor.", "Side core, shoulders, hamstrings"],
      ["Overhead press", "Shoulder strength with both feet planted.", "Shoulders, triceps"],
    ],
  },
  {
    name: "Clean and press",
    level: "advanced",
    muscles: "Glutes, shoulders, triceps, upper back",
    subs: [
      ["Kettlebell clean", "Stop at the rack.", "Glutes, hamstrings, upper back, grip"],
      ["Overhead press", "Press only, from the rack.", "Shoulders, triceps"],
    ],
  },
  {
    name: "Windmill",
    level: "advanced",
    muscles: "Side core, shoulders, hamstrings",
    subs: [
      ["Halo", "Shoulder and core work with both hands on the bell.", "Shoulders, upper back, core"],
      ["Suitcase march", "Side-core work standing tall.", "Side core, grip, hip flexors"],
    ],
  },
  {
    name: "Thruster",
    level: "advanced",
    muscles: "Quads, glutes, shoulders, triceps",
    subs: [
      ["Racked squat", "The squat on its own.", "Quads, glutes, side core"],
      ["Push press", "The press on its own, with a small knee dip.", "Shoulders, triceps, quads"],
    ],
  },
  {
    name: "Single-leg deadlift",
    level: "advanced",
    muscles: "Hamstrings, glutes, balance",
    subs: [
      ["Kettlebell deadlift", "Both feet on the floor.", "Glutes, hamstrings, lower back"],
      ["Goblet reverse lunge", "One-leg work with more balance.", "Quads, glutes, hamstrings"],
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
let nextClipGap = CLIP_GAP_SEC;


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



// Says only the sentences this coach has recorded, so an announcement never drops to the phone's voice.
function speakRecorded(text: string, delay?: number) {
  const kept = text.split(/[.!?]\s+/).filter((part: string) => clipsFor(part));
  if (kept.length > 0) speak(kept.join(". "), delay);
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







const MUTE_KEY = "kettlebell-mute-v1";
const VOICE_KEY = "kettlebell-voice-v1";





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

function describeAudio(): string {
  let voice = "no";
  try {
    const synth = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (synth && typeof SpeechSynthesisUtterance !== "undefined") voice = "yes";
  } catch {
    voice = "no";
  }
  return "Beeps: " + (sfxReady ? "ready" : "blocked" + (sfxNote ? " (" + sfxNote + ")" : "")) + ". Backup engine: " + (audioCtx ? audioCtx.state : "none") + ". Coach voice: " + voiceNote + ". Phone voice: " + voice + ".";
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
  if (props.id === "timer")
    inner = (
      <g {...common}>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5" />
        <path d="M9 2h6" />
      </g>
    );
  if (props.id === "progress")
    inner = (
      <g {...common}>
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M15 7h6v6" />
      </g>
    );
  if (props.id === "photos")
    inner = (
      <g {...common}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <circle cx="9" cy="11" r="2" />
        <path d="M21 16l-5-5-8 8" />
      </g>
    );
  if (props.id === "videos")
    inner = (
      <g {...common}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M10 9.5v5l4.5-2.5z" />
      </g>
    );
  if (props.id === "library")
    inner = (
      <g {...common}>
        <path d="M5 4h13v16H7a2 2 0 01-2-2z" />
        <path d="M9 8h5" />
      </g>
    );
  if (props.id === "plan")
    inner = (
      <g {...common}>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </g>
    );
  if (props.id === "more")
    inner = (
      <g fill="currentColor">
        <circle cx="5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="19" cy="12" r="1.8" />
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


type Phase = "idle" | "work" | "rest" | "done";

function roundBtn(bg: string, color: string): CSSProperties {
  return {
    width: 40,
    height: 40,
    borderRadius: 20,
    border: "none",
    background: bg,
    color: color,
    fontSize: 22,
    cursor: "pointer",
    padding: 0,
    boxShadow: raisedShadow(),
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

function Ring(props: { progress: number; clock: string; label: string; size?: number }) {
  const theme = usePalette();
  const r = 92;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(1, props.progress)));
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: props.size ? props.size : 280, aspectRatio: "1 / 1", margin: "0 auto" }}>
      <svg width="100%" viewBox="0 0 220 220" style={{ display: "block" }}>
        <circle cx="110" cy="110" r={r} fill="none" stroke={theme.border.subtle} strokeWidth="10" />
        <circle
          cx="110"
          cy="110"
          r={r}
          fill="none"
          stroke={theme.dataviz.categorical[0]}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 110 110)"
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
        }}
      >
        <div style={{ fontSize: props.size ? 36 : 56, fontWeight: theme.weight.semibold, color: theme.text.primary, letterSpacing: "-0.02em" }}>
          {props.clock}
        </div>
        <div style={{ fontSize: 15, color: theme.text.secondary }}>{props.label}</div>
      </div>
    </div>
  );
}

interface TimerApi {
  workSec: number;
  restSec: number;
  rounds: number;
  setWorkSec: (n: number) => void;
  setRestSec: (n: number) => void;
  setRounds: (n: number) => void;
  running: boolean;
  setRunning: (b: boolean) => void;
  active: boolean;
  clock: string;
  label: string;
  progress: number;
  start: () => void;
  reset: () => void;
  sessionSec: number;
  resetSession: () => void;
  bumpSession: () => void;
  finished: boolean;
}

// One timer for the whole page. It lives in App, so it keeps running when you change tabs.
function useTimer(): TimerApi {
  const [workSec, setWorkSec] = useState<number>(30);
  const [restSec, setRestSec] = useState<number>(30);
  const [rounds, setRounds] = useState<number>(4);
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState<number>(0);
  const [total, setTotal] = useState<number>(1);
  const [round, setRound] = useState<number>(1);
  const [running, setRunning] = useState<boolean>(false);
  const [sessionSec, setSessionSec] = useState<number>(0);

  // Total session time: counts every second the timer is running, through work, rest and rounds.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSessionSec((s: number) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((l: number) => l - 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running || left > 0) return;
    if (phase === "work") {
      if (round >= rounds) {
        setPhase("done");
        setRunning(false);
        setLeft(0);
      } else if (restSec > 0) {
        setPhase("rest");
        setLeft(restSec);
        setTotal(restSec);
      } else {
        setRound(round + 1);
        setLeft(workSec);
        setTotal(workSec);
      }
    } else if (phase === "rest") {
      setRound(round + 1);
      setPhase("work");
      setLeft(workSec);
      setTotal(workSec);
    }
  }, [left, running, phase, round, rounds, restSec, workSec]);

  function start() {
    setRound(1);
    setPhase("work");
    setLeft(workSec);
    setTotal(workSec);
    setRunning(true);
  }

  function reset() {
    setRunning(false);
    setPhase("idle");
    setLeft(0);
    setRound(1);
  }

  const active = phase === "work" || phase === "rest";
  const shown = phase === "idle" ? workSec : left;
  const mm = Math.floor(shown / 60);
  const ss = shown % 60;
  const clock = String(mm) + ":" + (ss < 10 ? "0" : "") + String(ss);
  const label =
    phase === "idle"
      ? "Ready"
      : phase === "done"
        ? "Well done"
        : (phase === "work" ? "Work" : "Rest") + " · " + String(round) + " of " + String(rounds);
  const progress = phase === "idle" ? 1 : phase === "done" ? 0 : left / total;

  return { workSec, restSec, rounds, setWorkSec, setRestSec, setRounds, running, setRunning, active, clock, label, progress, start, reset, sessionSec, resetSession: () => setSessionSec(0), bumpSession: () => setSessionSec((s: number) => s + 1), finished: phase === "done" };
}

function Timer(props: { t: TimerApi; compact?: boolean }) {
  const compact = !!props.compact;
  const theme = usePalette();
  const { workSec, restSec, rounds, setWorkSec, setRestSec, setRounds, running, setRunning, active, clock, label, progress, start, reset } = props.t;
  const btnSize: CSSProperties = compact ? MEDIUM_BTN : {};

  const stepper = (name: string, value: number, set: (n: number) => void, min: number, max: number, step: number) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flex: "1 1 100px" }}>
      <div style={{ fontSize: 13, color: theme.text.secondary }}>{name}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          onClick={() => set(Math.max(min, value - step))}
          disabled={active}
          style={{ ...roundBtn(theme.fill.secondary, theme.text.primary), opacity: active ? 0.4 : 1 }}
        >
          −
        </button>
        <div style={{ minWidth: 30, textAlign: "center", fontSize: 22, fontWeight: theme.weight.semibold, color: theme.text.primary }}>
          {value}
        </div>
        <button
          onClick={() => set(Math.min(max, value + step))}
          disabled={active}
          style={{ ...roundBtn(theme.fill.secondary, theme.text.primary), opacity: active ? 0.4 : 1 }}
        >
          +
        </button>
      </div>
    </div>
  );

  return (
    <div className="kb-timer" style={{ display: "flex", flexDirection: "column", gap: compact ? 14 : 32 }}>
      <Ring progress={progress} clock={clock} label={label} size={compact ? 150 : undefined} />
      {(
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center" }}>
        {stepper("Work sec", workSec, setWorkSec, 10, 90, 5)}
        {stepper("Rest sec", restSec, setRestSec, 0, 90, 5)}
        {stepper("Rounds", rounds, setRounds, 1, 12, 1)}
      </div>
      )}
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        {active ? (
          <button onClick={() => setRunning(!running)} style={{ ...pillBtn(theme.fill.primary, theme.text.onPrimary), ...btnSize }}>
            {running ? "Pause" : "Resume"}
          </button>
        ) : (
          <button onClick={start} style={{ ...pillBtn(theme.fill.primary, theme.text.onPrimary), ...btnSize }}>
            Start
          </button>
        )}
        <button onClick={reset} style={{ ...pillBtn(theme.fill.secondary, theme.text.primary), ...btnSize }}>
          Reset
        </button>
      </div>
    </div>
  );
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
  const [coach, setCoach] = useState<CoachId>(() => loadCoach());
  // The session voice follows the selected coach.
  useEffect(() => {
    loadVoiceClips(coach);
  }, [coach]);
  // Re-renders once coaches/timing.json arrives, so newly delivered clips show up.
  useCoachTiming();
  const [jumpGlossary, setJumpGlossary] = useState<boolean>(false);
  const [canStore] = useState<boolean>(() => canSave());
  const [mute, setMute] = useState<boolean>(() => loadMute());
  const [music, setMusic] = useState<boolean>(() => loadMusic());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsMore, setSettingsMore] = useState<boolean>(false);
  const [menuPinned, setMenuPinned] = useState<boolean>(false);
  const [soundInfo, setSoundInfo] = useState<string>("");
  const [libOpen, setLibOpen] = useState<string>("");
  const [libPhoto, setLibPhoto] = useState<Record<string, boolean>>({});
  const [voice, setVoice] = useState<boolean>(() => loadVoice());
  const [progRange, setProgRange] = useState<number>(7);
  const [zoom, setZoom] = useState<{ src: string; name: string } | null>(null);
  const [amrapLogs, setAmrapLogs] = useState<AmrapLog[]>(() => loadAmrapLogs());
  const [level, setLevel] = useState<Level>(() => loadLevel());
  const [libLevel, setLibLevel] = useState<Level | "all">("all");
  const todayAmrap = amrapDayFor(new Date(), level);
  const [amrapId, setAmrapId] = useState<number>(todayAmrap.id);
  const chosenAmrap = LEVEL_DAYS[level].find((d) => d.id === amrapId) || todayAmrap;
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);
  useEffect(() => {
    if (tab !== "plan" || !jumpGlossary) return;
    setJumpGlossary(false);
    const el = document.getElementById("kb-glossary");
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [tab, jumpGlossary]);
  muted = mute;
  voiceOff = !voice;
  ownMusic = !music;
  voiceCoach = coach;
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
  const savingWorks = canStore;
  const timer = useTimer();
  useEffect(() => {
    shareSoundWithOtherApps(!music);
    if (!music) releaseAudio();
  }, [music]);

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
    timer.resetSession();
  }

  useEffect(() => {
    if (timer.finished) commitSession();
  }, [timer.finished]);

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

  const thumbOf = (name: string): string => MUSCLE[name] || MUSCLE[name.replace(/s$/, "")] || "";
  const listRow = (left: string, right: string, key: string, last: boolean) => (
    <div
      key={key}
      className="kb-row"
      style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, padding: "14px 0", borderBottom: last ? "none" : "1px solid " + theme.border.subtle, flexWrap: "wrap" }}
    >
      <div style={{ flex: "1 1 auto", minWidth: 0, fontSize: 17, color: theme.text.primary }}>{left}</div>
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
    { id: "workout", label: "Workout" },
    { id: "timer", label: "Timer" },
    { id: "videos", label: "Videos" },
    { id: "library", label: "Library" },
    { id: "progress", label: "Progress" },
    { id: "photos", label: "Progress Pictures" },
    { id: "plan", label: "Plan" },
  ];

  const chipPalette = { base: theme.bg.base, subtle: theme.bg.subtle, fill: theme.fill.secondary, text: theme.text.primary, sub: theme.text.secondary, shadow: theme.shadow.card };
  const levelOptions = LEVELS.map((l) => ({ id: l.id, text: l.label }));

  const amrapScreen = () => (
    <AmrapScreen
      key={chosenAmrap.id}
      day={chosenAmrap}
      coach={coach}
      header={
        <div style={{ display: "contents" }}>
          <TrainerHero coach={coach} onCoach={(id: CoachId) => { setCoach(id); saveCoach(id); }} today={"Today · " + todayAmrap.title} />
          <Chips label="Level" options={levelOptions} value={level} onChange={(next: Level) => { setLevel(next); saveLevel(next); }} palette={chipPalette} />
          <WorkoutPicker days={LEVEL_DAYS[level]} chosenId={chosenAmrap.id} todayId={todayAmrap.id} coach={coach} muscleSrc={thumbOf} onChoose={setAmrapId} />
        </div>
      }
      warmup={WARMUP}
      cooldown={COOLDOWN}
      logs={amrapLogs}
      muscleSrc={thumbOf}
      palette={chipPalette}
      sound={{ speak: speakRecorded, beep, tick, unlock: unlockAudio, release: releaseAudio, hush, music: (on: boolean) => (on && music ? startMusic(ensureCtx()) : stopMusic(audioCtx)) }}
      onSave={(entry: AmrapLog) => {
        const next = addAmrapLog(amrapLogs, entry);
        setAmrapLogs(next);
        saveAmrapLogs(next);
        markToday();
      }}
    />
  );

  
  const timerScreen = () => (
    <div className="kb-screen kb-timer-screen" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div style={eyebrow}>Interval timer</div>
        <h1 style={bigTitle}>Timer</h1>
        <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
          Set work, rest and rounds, then press Start.
        </div>
      </div>
      <div className="kb-timer-card" style={card}>
        <Timer t={timer} />
      </div>
    </div>
  );

  const videosScreen = () => (
    <div className="kb-screen kb-videos" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div style={eyebrow}>Learn the moves</div>
        <h1 style={bigTitle}>Videos</h1>
        <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
          Five short videos, in the order I would watch them.
        </div>
      </div>
      <div className="kb-vids" style={{ ...card, padding: "4px 20px" }}>
        {VIDEOS.map((v: string[], i: number) => (
          <a
            key={v[2]}
            href={v[2]}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: "18px 0",
              textDecoration: "none",
              borderBottom: i === VIDEOS.length - 1 ? "none" : "1px solid " + theme.border.subtle,
            }}
          >
            <div>
              <div style={{ fontSize: 17, color: theme.text.primary, fontWeight: 500 }}>{v[0]}</div>
              <div style={{ fontSize: 14, color: theme.text.secondary, marginTop: 2 }}>{v[1]}</div>
            </div>
            <div style={{ fontSize: 22, color: theme.text.accent }}>›</div>
          </a>
        ))}
      </div>
    </div>
  );

  const planScreen = () => (
    <div className="kb-screen kb-plan" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div style={eyebrow}>Your week</div>
        <h1 style={bigTitle}>Plan</h1>
        <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
          Seven 20-minute AMRAP workouts for each level, one for each day. Pick any one you like.
        </div>
      </div>
      <div className="kb-plan-week" style={{ ...card, padding: "4px 20px" }}>
        {amrapWeek(level).map((row: string[], i: number, all: string[][]) => listRow(row[0], row[1], "k" + String(i), i === all.length - 1))}
      </div>
      <div style={card}>
        <div style={eyebrow}>Beginner glossary</div>
        <GlossaryList />
      </div>
    </div>
  );

  const libraryScreen = () => (
    <div className="kb-screen kb-lib" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div style={eyebrow}>Every move</div>
        <h1 style={bigTitle}>Library</h1>
        <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
          Tap a move for the picture, and for Setup, Do and Avoid. Pick a swap and tap Use to put it in your workout.
        </div>
      </div>
      <button
        onClick={() => {
          setJumpGlossary(true);
          setTab("plan");
        }}
        style={{ justifySelf: "start", width: "fit-content", background: "none", border: "none", padding: 0, cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 700 }}
      >
        Beginner glossary
      </button>
      <Chips label="Level" options={[{ id: "all" as Level | "all", text: "All" }, ...levelOptions]} value={libLevel} onChange={setLibLevel} palette={chipPalette} />
      {LIBRARY.filter((item: LibItem) => libLevel === "all" || item.level === libLevel).map((item: LibItem) => {
        const isOpenL = libOpen === item.name;
        const thumb = MUSCLE[item.name] || item.image || "";
        const thumbIsMuscle = !!MUSCLE[item.name];
        const hasBoth = !!item.image && !!MUSCLE[item.name];
        const showPhoto = !!item.image && (libPhoto[item.name] === true || !MUSCLE[item.name]);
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
          <div key={item.name} className={"kb-lib-card" + (isOpenL ? " kb-open" : "")} style={{ ...card, padding: 0, overflow: "hidden" }}>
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
                <div style={{ ...subtle, marginTop: 2 }}>{LEVEL_LABEL[item.level] + " · " + item.muscles}</div>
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
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  const photosScreen = () => {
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
      <div className="kb-screen kb-photos" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div>
          <div style={eyebrow}>Over time</div>
          <h1 style={bigTitle}>Progress Pictures</h1>
          <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
            Add a photo each month and compare how far you have come.
          </div>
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
    const roundsOf = (entry: AmrapLog): number => entry.blocks.reduce((n: number, b: { rounds: number }) => n + b.rounds, 0);
    const titleOf = (entry: AmrapLog): string => {
      const found = ALL_DAYS.find((d) => d.id === entry.dayId);
      return found ? found.title : "Workout";
    };
    const last: AmrapLog | undefined = amrapLogs[0];
    const best = amrapLogs.reduce((top: number, entry: AmrapLog) => Math.max(top, roundsOf(entry)), 0);
    const lastN = (n: number): string[] => {
      const out: string[] = [];
      const t = new Date();
      for (let i = n - 1; i >= 0; i--) out.push(isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i)));
      return out;
    };
    const seven = lastN(7);
    const range = lastN(progRange);
    const rangeDays = range.filter((k: string) => days.indexOf(k) >= 0).length;
    const rangeRounds = amrapLogs.filter((entry: AmrapLog) => range.indexOf(entry.date) >= 0).reduce((n: number, entry: AmrapLog) => n + roundsOf(entry), 0);
    const tiles: string[][] = [
      [String(days.length), "Total workouts", days.length === 1 ? "day trained" : "days trained"],
      [String(trainedThisWeek) + "/7", "This week", "days trained"],
      [best > 0 ? String(best) : "—", "Best workout", best > 0 ? "rounds in 20 min" : "none logged yet"],
      [last && last.blocks.length > 0 ? String(last.blocks[0].kg) + " kg" : "—", "Bell", last ? "last workout" : "none logged yet"],
    ];
    const L = ["S", "M", "T", "W", "T", "F", "S"];
    const tileCard: CSSProperties = { background: theme.bg.subtle, borderRadius: 20, padding: 16, boxShadow: theme.shadow.card };
    return (
      <div className="kb-screen kb-prog" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div>
          <div style={eyebrow}>Your training</div>
          <h1 style={bigTitle}>Progress</h1>
          <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>Your workouts and the rounds you logged.</div>
        </div>
        <div className="kb-prog-top" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="kb-prog-tiles" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            {tiles.map((t: string[]) => (
              <div key={t[1]} style={{ ...tileCard, padding: "16px 16px 14px", minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>{t[1]}</div>
                <div style={{ fontSize: 30, lineHeight: "36px", fontWeight: 800, color: t[0] === "0" || t[0] === "0/7" || t[0] === "—" ? theme.text.secondary : "#22D3EE", marginTop: 4, letterSpacing: "-0.02em" }}>{t[0]}</div>
                <div style={{ fontSize: 12, color: theme.text.secondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t[2]}</div>
              </div>
            ))}
          </div>
          <div className="kb-prog-week" style={tileCard}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 14 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: theme.text.primary }}>{"Last " + String(progRange) + " days"}</div>
              <div style={{ display: "flex", background: theme.fill.secondary, borderRadius: 12, padding: 3 }}>
                {[7, 30].map((n: number) => (
                  <button key={n} onClick={() => setProgRange(n)} style={{ border: "none", cursor: "pointer", height: 30, padding: "0 14px", borderRadius: 9, fontSize: 13, fontWeight: 700, background: progRange === n ? "#22D3EE" : "transparent", color: progRange === n ? "#04121A" : theme.text.secondary }}>
                    {String(n) + "D"}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
              {seven.map((k: string) => {
                const d = new Date(k + "T12:00:00");
                const on = days.indexOf(k) >= 0;
                const isToday = k === todayStr;
                return (
                  <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flex: "1 1 0", minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: theme.text.secondary }}>{L[d.getDay()]}</div>
                    <div aria-label={k + (on ? " trained" : "")} style={{ width: 34, height: 34, borderRadius: 17, boxSizing: "border-box", background: on ? "#22D3EE" : "transparent", border: on ? "2px solid #22D3EE" : isToday ? "2px solid rgba(34,211,238,0.6)" : "2px solid " + theme.border.subtle, color: on ? "#04121A" : theme.text.secondary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700 }}>
                      {String(d.getDate())}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
              {[[String(rangeDays), "Training days"], [String(rangeRounds), "Rounds"]].map((x: string[]) => (
                <div key={x[1]} style={{ flex: 1, background: theme.fill.secondary, borderRadius: 14, padding: "10px 12px" }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: theme.text.primary }}>{x[0]}</div>
                  <div style={{ fontSize: 12, color: theme.text.secondary }}>{x[1]}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={tileCard}>
            <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>Last workout</div>
            {last ? (
              <div style={{ display: "contents" }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#22D3EE", marginTop: 4 }}>{totalLine(last.blocks)}</div>
                <div style={{ fontSize: 14, color: theme.text.primary, marginTop: 6 }}>{titleOf(last) + " · " + prettyDate(last.date)}</div>
                <div style={{ fontSize: 13, lineHeight: "20px", color: theme.text.secondary, marginTop: 6 }}>
                  {last.blocks.map((b: { rounds: number; kg: number }, i: number) => "Block " + String(i + 1) + ": " + String(b.rounds) + " · " + String(b.kg) + " kg").join("  ·  ")}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 15, lineHeight: "22px", color: theme.text.primary, marginTop: 6 }}>Finish a workout and log your rounds. They show up here, so next time you know what to beat.</div>
            )}
          </div>
        </div>
        {amrapLogs.length > 0 ? (
          <div>
            <div style={eyebrow}>History</div>
            <div style={{ ...card, padding: "4px 20px" }}>
              {amrapLogs.slice(0, 30).map((entry: AmrapLog, idx: number, arr: AmrapLog[]) => listRow(titleOf(entry), totalLine(entry.blocks) + " · " + prettyDate(entry.date), "a" + entry.date + String(entry.dayId), idx === arr.length - 1))}
            </div>
          </div>
        ) : null}
        <div style={subtle}>
          {savingWorks
            ? "Your logs are saved on this device, and with your account when you are signed in."
            : "This page can't save on your device here, so logs last only while it is open."}
        </div>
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
        padding: settingsOpen && menuPinned ? (settingsMore ? "calc(172px + min(55vh, 460px) + env(safe-area-inset-top)) 20px 140px" : "calc(162px + env(safe-area-inset-top)) 20px 140px") : "calc(24px + env(safe-area-inset-top)) 20px 140px",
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
        {["workout", "progress", "photos", "timer", "videos", "library", "plan"].map((id: string) => {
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
                setMenuPinned(false);
                setSettingsMore(false);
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
          className={"kb-side-item" + (settingsOpen && menuPinned ? " kb-active" : "")}
          onClick={() => {
            if (settingsOpen && menuPinned) {
              setSettingsOpen(false);
              setMenuPinned(false);
              setSettingsMore(false);
            } else {
              setMenuPinned(true);
              setSettingsMore(true);
              setSettingsOpen(true);
            }
          }}
          aria-expanded={settingsOpen && menuPinned}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></g>
          </svg>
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
            <button
              onClick={() => {
                if (settingsOpen) {
                  setSettingsOpen(false);
                  setMenuPinned(false);
                } else {
                  setMenuPinned(true);
                  setSettingsMore(false);
                  setSettingsOpen(true);
                }
              }}
              aria-label="Settings"
              className="kb-gear"
              style={{ position: "absolute", right: 0, top: 8, width: 40, height: 40, borderRadius: 20, border: "none", cursor: "pointer", padding: 0, background: theme.fill.secondary, color: theme.text.secondary, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></g>
              </svg>
            </button>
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
        {tab === "workout" ? amrapScreen() : null}
        {tab === "timer" ? timerScreen() : null}
        {tab === "videos" ? videosScreen() : null}
        {tab === "library" ? libraryScreen() : null}
        {tab === "progress" ? progressScreen() : null}
        {tab === "photos" ? photosScreen() : null}
        {tab === "plan" ? planScreen() : null}
      </div>
        <nav className="kb-pillnav" aria-label="Main">
          {[["workout", "Workouts"], ["progress", "Progress"], ["menu", "Menu"]].map((x: string[]) => {
            const active = x[0] === "menu" ? settingsOpen && menuPinned : tab === x[0];
            return (
              <button
                key={x[0]}
                className={"kb-pill" + (active ? " kb-active" : "")}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (x[0] === "menu") {
                    if (settingsOpen) {
                      setSettingsOpen(false);
                      setMenuPinned(false);
                    } else {
                      setMenuPinned(true);
                      setSettingsMore(false);
                      setSettingsOpen(true);
                    }
                    return;
                  }
                  setTab(x[0] as Tab);
                  setSettingsOpen(false);
                  setMenuPinned(false);
                  try {
                    window.scrollTo(0, 0);
                  } catch {
                    // no scrolling here
                  }
                }}
              >
                {x[0] === "menu" ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></g></svg>
                ) : (
                  <NavIcon id={x[0]} size={18} />
                )}
                <span>{x[1]}</span>
              </button>
            );
          })}
        </nav>
      {settingsOpen && menuPinned ? (
        <div
          className="kb-menu"
          style={{ position: "fixed", left: 0, right: 0, top: 0, zIndex: 30, background: theme.bg.elevated, borderBottom: "1px solid " + theme.border.subtle, boxShadow: "0 6px 20px rgba(0,0,0,0.45)", padding: "calc(8px + env(safe-area-inset-top)) 12px 10px", boxSizing: "border-box" }}
        >
          <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: theme.text.secondary, letterSpacing: "0.08em", textTransform: "uppercase" }}>Menu</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    setMenuPinned(false);
                    setSettingsMore(false);
                  }}
                  aria-label="Close menu"
                  style={{ width: 28, height: 28, borderRadius: 14, border: "none", cursor: "pointer", padding: 0, background: "#22D3EE", color: "#04121A", display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></g></svg>
                </button>
              </div>
            </div>
            <div className="kb-menu-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {["workout", "progress", "photos", "timer", "videos", "library", "plan"].map((id: string) => {
                const found = tabs.find((t: { id: Tab; label: string }) => t.id === id);
                const label = id === "photos" ? "Pictures" : found ? found.label : id;
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setTab(id as Tab);
                      setSettingsOpen(false);
                      setMenuPinned(false);
                      setSettingsMore(false);
                      try {
                        window.scrollTo(0, 0);
                      } catch {
                        // no scrolling here
                      }
                    }}
                    aria-label={label}
                    style={{ border: "none", cursor: "pointer", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, height: 44, borderRadius: 12, padding: "4px 6px", fontSize: 10, fontWeight: 600, background: active ? "#22D3EE" : theme.fill.secondary, color: active ? "#04121A" : theme.text.primary, boxShadow: active ? "0 0 12px rgba(34,211,238,0.35)" : "none" }}
                  >
                    <NavIcon id={id} size={17} />
                    <span style={{ display: "block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => setSettingsMore(!settingsMore)}
                aria-label="Settings"
                aria-expanded={settingsMore}
                style={{ border: "none", cursor: "pointer", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, height: 44, borderRadius: 12, padding: "4px 6px", fontSize: 10, fontWeight: 600, background: settingsMore ? "#22D3EE" : theme.fill.secondary, color: settingsMore ? "#04121A" : theme.text.primary, boxShadow: settingsMore ? "0 0 12px rgba(34,211,238,0.35)" : "none" }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                  <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></g>
                </svg>
                <span style={{ display: "block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Settings</span>
              </button>
            </div>
            {settingsMore ? (
              <div className="kb-menu-scroll" style={{ maxHeight: "min(55vh, 460px)", overflowY: "auto", WebkitOverflowScrolling: "touch", paddingTop: 2 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <CoachPicker coach={coach} onChange={(id: CoachId) => { setCoach(id); saveCoach(id); }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Test sound</div>
              <button
                onClick={() => {
                  unlockAudio();
                  beep(2);
                  tick(0);
                  speak("Sound check", 500);
                  setTimeout(() => setSoundInfo(describeAudio()), 700);
                }}
                style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A" }}
              >
                Play
              </button>
            </div>
            {soundInfo ? <div style={{ fontSize: 11, lineHeight: "15px", color: theme.text.secondary, padding: "0 6px" }}>{soundInfo}</div> : null}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Beeps</div>
              <button onClick={toggleMute} style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: mute ? theme.border.subtle : "#22D3EE", color: mute ? theme.text.primary : "#04121A" }}>
                {mute ? "Off" : "On"}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: theme.fill.secondary, borderRadius: 14, padding: "6px 10px 6px 14px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.primary }}>Voice</div>
                <div style={{ fontSize: 12, lineHeight: "16px", color: theme.text.secondary, marginTop: 2 }}>Your trainer names each move and keeps you going.</div>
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
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
