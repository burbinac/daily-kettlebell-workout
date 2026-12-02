import { useGrokTheme, useState, useEffect, CSSProperties, ChangeEvent } from "grok/canvas";
import { AccountRows } from "./auth";
import { FormCues, FormDemo, FORM_FIRST, FORM_LOOK_SEC, FORM_TARGET, FORM_WEEK, GlossaryList, ProgressionCard, TrackToggle, canonicalMoveName, cueSpeech, loadBell, loadTrack, progressionStatus, saveBell, saveTrack } from "./beginner";
import { loadCoach, saveCoach, coachDemo, repPaceSec } from "./coach";
import { repLine, repNumber, roundPraise, roundPush } from "./rep-talk";
import { duckMusic, loadMusic, rewindMusic, saveMusic, shareSoundWithOtherApps, startMusic, stopMusic } from "./music";
import type { CoachId } from "./coach";
import { ChoicePreview, CoachIntro, CoachPicker, SessionDemo, useCoachTiming } from "./coach-ui";
import { loadVoiceClips } from "./voice-loader";
import { AMRAP_WEEK, DAY_1, addAmrapLog, loadAmrapLogs, saveAmrapLogs } from "./amrap";
import type { AmrapLog } from "./amrap";
import { AmrapScreen } from "./amrap-ui";
import type { ProgSession, Track } from "./beginner";

type DayKey = "A" | "B" | "C";
type Tab = "workout" | "timer" | "videos" | "library" | "progress" | "photos" | "plan";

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

interface StepDef {
  name: string;
  kind: "mob" | "act" | "move" | "practice" | "stretch" | "stretch1" | "stretch2";
  k: number;
}

interface Workout {
  title: string;
  focus: string;
  minutes: number;
  mainTitle: string;
  rounds: number;
  workSec: number;
  restSec: number;
  moves: Move[];
  finisherTitle: string;
  finisher: string;
  finalMove?: Move;
  finalSec?: number;
  coolMove?: string[];
  coolSec?: number;
}

// Day names show the muscle target (swing, deadlift and goblet squat pictures updated; day tabs: Day N with category subtitle; no gap when header hides; flat menu bar; smooth hide; tighter spacing; swipe steps; unified buttons; fixed step height; main set card; round circles; auto-run; finishers folded in; wrapped rows; settings sheet; voice; no back/next; full session; big move display; auto reps; rep pace; rep tick; big day category; day title; title above tabs; white title; stall fix; speech cancel; palette; violet card; tabs on top; menu tucks under header; gear menu sheet; sound unlock and test; keep dark colors; sound engine; soft tock; natural voice; voice clips; fullscreen session; pinned menu; library thumbs; top menu bar; settings tile; short streak; voice status; audio fallback; audio errors; clips via sound engine; slower voice; slowest voice; ux fixes; big move pictures; sharp pictures; library images; matched picture colors; no step labels, bars only; finish day asks first; icon menu; eight steps; swaps; library card)
const TARGET: Record<DayKey, string> = { A: "Glutes & legs", B: "Shoulders & core", C: "Full body" };

const WORKOUTS: Record<DayKey, Workout> = {
  A: {
    title: "Hinge and legs",
    focus: "Hips, glutes, legs",
    minutes: 24,
    mainTitle: "4 rounds, rest 45 seconds between rounds",
    rounds: 4,
    workSec: 30,
    restSec: 45,
    moves: [
      { name: "Two-hand swing", amount: "15 reps", cue: "Hike the bell back, snap your hips, let it float to chest height." },
      { name: "Goblet squat", amount: "10 reps", cue: "Bell at your chest, elbows tucked, sit between your knees." },
      { name: "Suitcase carry", amount: "30 sec each side", cue: "Walk tall with the bell at your side and do not lean." },
    ],
    finisherTitle: "",
    finisher: "",
    coolMove: ["Swing practice", "10 swings every minute, 5 min"],
    coolSec: 300,
  },
  B: {
    title: "Push and core",
    focus: "Shoulders, back, core",
    minutes: 24,
    mainTitle: "4 rounds, rest 45 seconds between rounds, then goblet squat practice",
    rounds: 5,
    workSec: 30,
    restSec: 45,
    moves: [
      { name: "Overhead press", amount: "6 reps each side", cue: "Squeeze your glutes and press close to your ear." },
      { name: "Deadlift to row", amount: "8 reps each side", cue: "Flat back, pull your elbow toward your hip." },
      { name: "Plank pull-through", amount: "5 reps each side", cue: "Wide feet, keep your hips level as you drag the bell across." },
    ],
    finisherTitle: "",
    finisher: "",
    finalMove: { name: "Goblet squat practice", amount: "8 squats every minute, 5 min", cue: "At the start of every minute do 8 goblet squats, rest the remainder, and repeat for 5 minutes." },
    finalSec: 300,
  },
  C: {
    title: "Full-body circuit",
    focus: "Heart rate, whole body",
    minutes: 23,
    mainTitle: "4 rounds, 30 seconds per move, rest 30 seconds between rounds, then easy swings",
    rounds: 5,
    workSec: 30,
    restSec: 30,
    moves: [
      { name: "Two-hand swing", amount: "30 sec", cue: "Hips do the work. Arms just guide the bell." },
      { name: "Goblet squat", amount: "30 sec", cue: "Keep your chest up and push through your heels." },
      { name: "Kettlebell deadlift", amount: "30 sec", cue: "Hinge back, bell between your feet, stand up tall." },
      { name: "Suitcase carry", amount: "30 sec", cue: "Brace your core. Switch sides each round." },
    ],
    finisherTitle: "",
    finisher: "",
    finalMove: { name: "Easy swings", amount: "10 swings, rest 20 sec, 5 min", cue: "Smooth form. Do 10 swings, rest 20 seconds, and repeat for 5 minutes." },
    finalSec: 300,
  },
};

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

const WEEK: string[][] = [
  ["Mon", "Glutes & legs"],
  ["Tue", "Shoulders & core"],
  ["Wed", "Full body"],
  ["Thu", "Glutes & legs"],
  ["Fri", "Shoulders & core"],
  ["Sat", "Full body"],
  ["Sun", "Rest · Easy walk and stretching"],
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
  day: DayKey;
  minutes: number;
  target: number;
  rounds: number;
  notes: string;
  unit: "kg" | "lb";
  weights: Record<string, number>;
  topReps?: boolean;
}

const SESSION_LOG_KEY = "kettlebell-session-log-v1";
const UNIT_KEY = "kettlebell-weight-unit-v1";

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
        day: p.day as DayKey,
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

function loadUnit(): "kg" | "lb" {
  try {
    return localStorage.getItem(UNIT_KEY) === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
}

function saveUnit(u: "kg" | "lb") {
  try {
    localStorage.setItem(UNIT_KEY, u);
  } catch {
    // ignore
  }
}

function shortMove(name: string): string {
  const map: Record<string, string> = {
    "Two-hand swing": "Swing",
    "Goblet squat": "Squat",
    "Overhead press": "Press",
    "Suitcase carry": "Carry",
    "Deadlift to row": "Row",
    "Plank pull-through": "Pull-through",
    "Kettlebell deadlift": "Deadlift",
    "Goblet squat practice": "Squat practice",
    "Easy swings": "Easy swings",
    "Swing practice": "Swing practice",
    "Hip hinge drill": "Hinge",
  };
  if (map[name]) return map[name];
  return name.replace(/^Kettlebell\s+/i, "");
}

function kgToDisplay(kg: number, unit: "kg" | "lb"): number {
  if (unit === "lb") return Math.round(kg * 2.20462);
  return Math.round(kg * 10) / 10;
}

function displayToKg(val: number, unit: "kg" | "lb"): number {
  if (unit === "lb") return Math.round((val / 2.20462) * 10) / 10;
  return val;
}

function lastKgForMove(name: string, log: LogEntry[], sessions: SessionLog[]): number {
  for (let i = 0; i < sessions.length; i++) {
    const w = sessions[i].weights[name];
    if (typeof w === "number") return w;
  }
  const hit = log.find((e: LogEntry) => e.move === name);
  if (hit) return hit.kg;
  return 8;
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

function ytSearch(q: string): string {
  return "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
}

function videosFor(name: string): string[][] {
  if (name === "Two-hand swing") {
    return [
      ["Kettlebell swing basics", "https://www.youtube.com/watch?v=yHxcTn1UeAc"],
      ["Swing tutorial for beginners", "https://www.youtube.com/watch?v=6ggi1bqBGeg"],
    ];
  }
  if (name === "Goblet squat") {
    return [
      ["Goblet squat for beginners", "https://www.youtube.com/watch?v=bOSuODsyd6g"],
      ["10 minute swings and squats", "https://www.youtube.com/watch?v=VLwajhRb4lQ"],
    ];
  }
  if (name === "Kettlebell deadlift") {
    return [
      ["StrongFirst swing drill, starts with the hinge", "https://www.youtube.com/watch?v=jRhW6kOYNF8"],
      ["Search YouTube: kettlebell deadlift", ytSearch("kettlebell deadlift beginner")],
    ];
  }
  return [["Search YouTube: " + name.toLowerCase(), ytSearch("kettlebell " + name.toLowerCase() + " beginner")]];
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
  stage: number;
  stageName: string;
  name: string;
  say: string;
  secs: number;
  reps: number;
  round: number;
  moveIdx: number;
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
  workSec?: number;
  restSec?: number;
  practiceMin?: number;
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

function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const two = (n: number) => (n < 10 ? "0" : "") + String(n);
  return h > 0 ? String(h) + ":" + two(m) + ":" + two(s) : String(m) + ":" + two(s);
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

function todayKey(): DayKey {
  const now = new Date();
  const localDays = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  const keys: DayKey[] = ["A", "B", "C"];
  return keys[localDays % 3];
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
  const [day, setDay] = useState<DayKey>(todayKey());
  const [track, setTrack] = useState<Track>(() => loadTrack());
  const [bellKg, setBellKg] = useState<number>(() => loadBell());
  const [coach, setCoach] = useState<CoachId>(() => loadCoach());
  // The session voice follows the selected coach.
  useEffect(() => {
    loadVoiceClips(coach);
  }, [coach]);
  // Re-renders once coaches/timing.json arrives, so newly delivered clips show up.
  useCoachTiming();
  const [jumpGlossary, setJumpGlossary] = useState<boolean>(false);
  const [stage, setStage] = useState<number>(0);
  const [swipeStart, setSwipeStart] = useState<{ x: number; y: number } | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [log, setLog] = useState<LogEntry[]>(() => loadLog());
  const [canStore] = useState<boolean>(() => canSave());
  const [saveFailed, setSaveFailed] = useState<boolean>(false);
  const [cfg, setCfg] = useState<Record<string, DayCfg>>(() => loadCfg());
  const [mute, setMute] = useState<boolean>(() => loadMute());
  const [music, setMusic] = useState<boolean>(() => loadMusic());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsMore, setSettingsMore] = useState<boolean>(false);
  const [menuPinned, setMenuPinned] = useState<boolean>(false);
  const [confirmFinish, setConfirmFinish] = useState<boolean>(false);
  const [swaps, setSwaps] = useState<Record<string, string[]>>(() => loadSwaps());
  const [swapOpen, setSwapOpen] = useState<string>("");
  const [soundInfo, setSoundInfo] = useState<string>("");
  const [libOpen, setLibOpen] = useState<string>("");
  const [libPhoto, setLibPhoto] = useState<Record<string, boolean>>({});
  const [voice, setVoice] = useState<boolean>(() => loadVoice());
  const [wkView, setWkView] = useState<"overview" | "step">("overview");
  const [progRange, setProgRange] = useState<number>(7);
  const [zoom, setZoom] = useState<{ src: string; name: string } | null>(null);
  const [ovClosed, setOvClosed] = useState<Record<string, boolean>>({
    warm: typeof window !== "undefined" && window.matchMedia ? !window.matchMedia("(min-width: 1100px)").matches : true,
  });
  const [ovTouched] = useState<{ v: boolean }>({ v: false });
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 1100px)");
    const onChange = () => {
      if (ovTouched.v) return;
      setOvClosed((prev: Record<string, boolean>) => ({ ...prev, warm: !mq.matches }));
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if ((mq as any).addListener) (mq as any).addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", onChange);
      else if ((mq as any).removeListener) (mq as any).removeListener(onChange);
    };
  }, []);
  const [sessionLogs, setSessionLogs] = useState<SessionLog[]>(() => loadSessionLogs());
  const [amrapLogs, setAmrapLogs] = useState<AmrapLog[]>(() => loadAmrapLogs());
  const [guideSheet, setGuideSheet] = useState<null | "weights" | "rounds">(null);
  const [sheetUnit, setSheetUnit] = useState<"kg" | "lb">(() => loadUnit());
  const [sheetWeights, setSheetWeights] = useState<Record<string, number>>({});
  const [sheetNotes, setSheetNotes] = useState<string>("");
  const [sheetRounds, setSheetRounds] = useState<number>(0);
  const [sheetTopReps, setSheetTopReps] = useState<boolean>(true);
  const [guideResume, setGuideResume] = useState<"advance" | "finish" | null>(null);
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
  const baseW = (track === "form" ? FORM_FIRST : WORKOUTS)[day] as Workout;
  const cfgKey = track === "form" ? "form-" + day : day;
  const dc: DayCfg = cfg[cfgKey] || {};
  const extra = baseW.finalMove ? 1 : 0;
  const mainRounds: number = dc.rounds !== undefined ? dc.rounds : baseW.rounds - extra;
  const hasPractice: boolean = !!baseW.finalMove || !!baseW.coolMove;
  const basePracticeSec: number = baseW.finalSec || baseW.coolSec || 300;
  const practiceSec: number = dc.practiceMin !== undefined ? dc.practiceMin * 60 : basePracticeSec;
  const applySwap = (m: Move): Move => {
    const sw = swaps[m.name];
    return sw ? { name: sw[0], amount: m.amount, cue: "Swapped in for " + m.name + ". " + sw[1], orig: m.name } : m;
  };
  const w: Workout = {
    ...baseW,
    moves: baseW.moves.map(applySwap),
    rounds: mainRounds + extra,
    workSec: dc.workSec !== undefined ? dc.workSec : baseW.workSec,
    restSec: dc.restSec !== undefined ? dc.restSec : baseW.restSec,
    finalSec: baseW.finalMove ? practiceSec : baseW.finalSec,
    coolSec: baseW.coolMove ? practiceSec : baseW.coolSec,
  };
  function setSwap(orig: string, sub: string[] | null) {
    const next: Record<string, string[]> = { ...swaps };
    if (sub) next[orig] = sub;
    else delete next[orig];
    setSwaps(next);
    saveSwaps(next);
    setSwapOpen("");
  }
  function setDayCfg(patch: DayCfg) {
    const next: Record<string, DayCfg> = { ...cfg, [cfgKey]: { ...dc, ...patch } };
    setCfg(next);
    saveCfg(next);
  }
  function resetDayCfg() {
    const next: Record<string, DayCfg> = { ...cfg };
    delete next[cfgKey];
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
  const ROUND_LIST: number[] = [];
  for (let r = 1; r <= ROUNDS; r++) ROUND_LIST.push(r);
  const savingWorks = canStore && !saveFailed;
  const [chartMove, setChartMove] = useState<string>("");
  const [curRound, setCurRound] = useState<number>(1);
  const [setsDone, setSetsDone] = useState<Record<string, boolean>>({});
  const timer = useTimer();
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
  const [coolOn, setCoolOn] = useState<boolean>(false);
  const [coolLeft, setCoolLeft] = useState<number>(0);

  useEffect(() => {
    if (!coolOn) return;
    const id = setInterval(() => setCoolLeft((l: number) => l - 1), 1000);
    return () => clearInterval(id);
  }, [coolOn]);

  useEffect(() => {
    if (!coolOn || coolLeft > 0) return;
    beep(1, true);
    setCoolOn(false);
    setCoolLeft(0);
    if (!done[day + "-cool"]) toggle(day + "-cool");
  }, [coolLeft, coolOn]);

  useEffect(() => {
    setCoolOn(false);
    setCoolLeft(0);
  }, [day]);

  useEffect(() => {
    setCurRound((c: number) => Math.min(c, ROUNDS));
  }, [ROUNDS]);

  // Workout time also counts while the auto-run or the cool-down timer is going.
  useEffect(() => {
    if (!(runOn || coolOn) || timer.running) return;
    const id = setInterval(() => timer.bumpSession(), 1000);
    return () => clearInterval(id);
  }, [runOn, coolOn, timer.running]);

  const lastIsFinal: boolean = !!w.finalMove && curRound === ROUNDS;
  const shownMoves: Move[] = lastIsFinal && w.finalMove ? [w.finalMove] : w.moves;
  const shownBase: number = lastIsFinal ? w.moves.length : 0;
  const practiceMove: Move | undefined = w.finalMove ? w.finalMove : w.coolMove ? { name: w.coolMove[0], amount: w.coolMove[1], cue: "" } : undefined;
  // Eight steps: two warm-up steps, one step per main move, the practice block, and the stretches (split in two when the day is short).
  const stepDefs: StepDef[] = [
    { name: "Mobilize", kind: "mob", k: 0 },
    { name: "Activate", kind: "act", k: 0 },
  ];
  w.moves.forEach((m: Move, k: number) => stepDefs.push({ name: m.name, kind: "move", k }));
  if (practiceMove) stepDefs.push({ name: practiceMove.name, kind: "practice", k: 0 });
  if (stepDefs.length >= 7) {
    stepDefs.push({ name: "Stretch", kind: "stretch", k: 0 });
  } else {
    stepDefs.push({ name: "Stretch legs and hips", kind: "stretch1", k: 0 });
    stepDefs.push({ name: "Stretch chest", kind: "stretch2", k: 0 });
  }
  const stageList: string[] = stepDefs.map((d: StepDef) => d.name);
  const lastStage: number = stageList.length - 1;
  const practiceIdx: number = Math.max(0, stepDefs.findIndex((d: StepDef) => d.kind === "practice"));
  const stretchStage = (row: number): number => {
    const one = stepDefs.findIndex((d: StepDef) => d.kind === "stretch");
    if (one >= 0) return one;
    return stepDefs.findIndex((d: StepDef) => d.kind === (row < 2 ? "stretch1" : "stretch2"));
  };
  const clockOf = (n: number): string => (n >= 60 ? String(Math.floor(n / 60)) + ":" + (n % 60 < 10 ? "0" : "") + String(n % 60) : String(n) + "s");

  useEffect(() => {
    setStage((st: number) => Math.min(st, lastStage));
  }, [day]);

  // The whole session as one list: warm-up moves, the main set with rests, then the cool down.
  const script: RunItem[] = [];
  WARMUP.forEach((row: string[], wi: number) => {
    const t = parseTarget(row[1]);
    const warmSay = sayMove({ name: row[0], amount: row[1], cue: "" });
    const plan = t.reps > 0 ? repPlan(coach, row[0], row[1], t.reps, (wi === 0 ? "Warm up. " : "") + warmSay) : null;
    script.push({ kind: "move", stage: wi < 2 ? 0 : 1, stageName: "Warm up", name: row[0], say: warmSay, secs: plan ? plan.secs : t.secs, reps: t.reps, round: 0, moveIdx: 0, ...(plan || {}) });
  });
  for (let r = 1; r <= ROUNDS; r++) {
    const isFinalRound = !!w.finalMove && r === ROUNDS;
    const roundMoves: Move[] = isFinalRound && w.finalMove ? [w.finalMove] : w.moves;
    roundMoves.forEach((m: Move, k: number) => {
      const betweenRounds = k === 0 && r > 1 && w.restSec > 0;
      const lookSec = betweenRounds ? w.restSec : FORM_LOOK_SEC;
      const moveStage = isFinalRound ? practiceIdx : 2 + k;
      if (lookSec > 0) {
        script.push({ kind: "rest", stage: moveStage, stageName: "Main set", name: "Rest", say: (betweenRounds ? recordedLead(roundPraise(r)) : "") + "Rest, " + String(lookSec) + " seconds", secs: lookSec, reps: 0, round: r, moveIdx: -1, preview: m.name });
      }
      const t = isFinalRound ? { reps: 0, secs: 0 } : parseTarget(m.amount);
      const isReps = !isFinalRound && t.reps > 0;
      const moveSay = (k === 0 ? "Round " + String(r) + ". " + recordedLead(roundPush(r, ROUNDS)) : "") + sayMove(m);
      const plan = isReps ? repPlan(coach, m.name, m.amount, t.reps, moveSay) : null;
      script.push({
        ...(plan || {}),
        kind: "move",
        stage: moveStage,
        stageName: "Main set",
        name: m.name,
        say: moveSay,
        secs: isFinalRound ? w.finalSec || w.workSec : plan ? plan.secs : w.workSec,
        reps: isReps ? t.reps : 0,
        round: r,
        moveIdx: k,
      });
    });
  }
  if (w.coolMove) {
    script.push({ kind: "move", stage: practiceIdx, stageName: "Cool down", name: w.coolMove[0], say: sayMove({ name: w.coolMove[0], amount: w.coolMove[1], cue: "" }), secs: w.coolSec || 300, reps: 0, round: 0, moveIdx: 0 });
  }
  COOLDOWN.forEach((row: string[], ci: number) => {
    const t = parseTarget(row[1]);
    script.push({ kind: "move", stage: stretchStage(ci), stageName: "Cool down", name: row[0], say: sayMove({ name: row[0], amount: row[1], cue: "" }), secs: t.secs > 0 ? t.secs : 30, reps: 0, round: 0, moveIdx: 0 });
  });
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
  const repTag = (idx: number): string => (curItem && runIdx === idx && curItem.kind === "move" && curItem.reps > 0 ? String(repCount) + "/" + String(curItem.reps) : "");

  function finishRun() {
    beep(1, true);
    speak("Session complete. Nice work.", 800);
    setRunPhase("done");
    setRunOn(false);
    setRunLeft(0);
    setRunCount(0);
    setGuideSheet(null);
    setGuideResume(null);
    markToday();
  }

  function openWeightsSheet(resume: "advance" | "finish") {
    const init: Record<string, number> = {};
    w.moves.forEach((m: Move) => {
      const fromState = weights[m.name];
      const known = log.some((e: LogEntry) => e.move === m.name) || sessionLogs.some((s: SessionLog) => typeof s.weights[m.name] === "number");
      init[m.name] = fromState !== undefined ? fromState : known ? lastKgForMove(m.name, log, sessionLogs) : bellKg;
    });
    setSheetWeights(init);
    setSheetNotes("");
    setSheetUnit(loadUnit());
    setGuideResume(resume);
    setRunOn(false);
    setGuideSheet("weights");
  }

  function openRoundsSheet(resume: "advance" | "finish") {
    setSheetRounds(0);
    setSheetTopReps(true);
    setGuideResume(resume);
    setRunOn(false);
    setGuideSheet("rounds");
  }

  function applyAdvance(fromIdx: number) {
    const cur = script[fromIdx];
    const nxt = script[fromIdx + 1];
    if (!cur || !nxt) {
      finishRun();
      return;
    }
    const stageChange = nxt.stageName !== cur.stageName;
    const big = stageChange || nxt.kind === "rest" || cur.kind === "rest";
    beep(big ? 2 : 1);
    // After a counted set the last number gets a moment to land before the next thing is announced.
    const counted = cur.kind === "move" && cur.reps > 0;
    speak((stageChange ? nxt.stageName + ". " : "") + nxt.say, counted ? 950 : big ? 650 : 350);
    if (nxt.kind === "rest" && nxt.preview) scheduleFormCue(nxt.preview);
    setRunIdx(fromIdx + 1);
    setRunLeft(nxt.secs);
    setRunCount(0);
    if (nxt.stage !== cur.stage) setStage(nxt.stage);
    if (nxt.round > 0) setCurRound(nxt.round);
    setRunOn(true);
  }

  function closeGuideSheet() {
    const resume = guideResume;
    setGuideSheet(null);
    setGuideResume(null);
    if (resume === "finish") {
      finishRun();
      return;
    }
    if (resume === "advance") {
      applyAdvance(runIdx);
    }
  }

  function continueWeights() {
    // Persist the chosen weights into the live steppers and the weight log.
    const nextWeights: Record<string, number> = { ...weights, ...sheetWeights };
    setWeights(nextWeights);
    let nextLog: LogEntry[] = log;
    w.moves.forEach((m: Move) => {
      const kg = sheetWeights[m.name] !== undefined ? sheetWeights[m.name] : bellKg;
      const entry: LogEntry = { move: m.name, kg: kg, when: new Date().toLocaleDateString() };
      nextLog = [entry, ...nextLog];
    });
    setLog(nextLog);
    setSaveFailed(!saveLog(nextLog));
    saveUnit(sheetUnit);
    const resume = guideResume;
    setGuideSheet(null);
    setGuideResume(null);
    if (resume === "finish") finishRun();
    else if (resume === "advance") applyAdvance(runIdx);
  }

  function continueRounds() {
    const weightMap: Record<string, number> = { ...sheetWeights };
    if (Object.keys(weightMap).length === 0) {
      w.moves.forEach((m: Move) => {
        const known = log.some((e: LogEntry) => e.move === m.name) || sessionLogs.some((s: SessionLog) => typeof s.weights[m.name] === "number");
        weightMap[m.name] = weights[m.name] !== undefined ? weights[m.name] : known ? lastKgForMove(m.name, log, sessionLogs) : bellKg;
      });
    }
    const entry: SessionLog = {
      date: todayStr,
      day: day,
      minutes: w.minutes,
      target: mainRounds,
      rounds: sheetRounds,
      notes: sheetNotes,
      unit: sheetUnit,
      weights: weightMap,
      topReps: sheetTopReps && sheetRounds >= mainRounds,
    };
    const next: SessionLog[] = [entry, ...sessionLogs.filter((s: SessionLog) => s.date !== todayStr || s.day !== day)];
    setSessionLogs(next);
    saveSessionLogs(next);
    saveUnit(sheetUnit);
    const resume = guideResume;
    setGuideSheet(null);
    setGuideResume(null);
    if (resume === "finish") finishRun();
    else if (resume === "advance") applyAdvance(runIdx);
  }

  // Moves to the next item: one beep between moves, two for rest, a new round or a new step, then speaks it.
  // Before the main set, opens the weights sheet; after the main set, opens the rounds sheet.
  function advance() {
    if (guideSheet) return;
    const cur = script[runIdx];
    const nxt = script[runIdx + 1];
    if (!cur) {
      finishRun();
      return;
    }
    if (!nxt) {
      if (cur.stageName === "Main set") {
        openRoundsSheet("finish");
        return;
      }
      finishRun();
      return;
    }
    if (cur.stageName === "Warm up" && nxt.stageName === "Main set") {
      openWeightsSheet("advance");
      return;
    }
    if (cur.stageName === "Main set" && nxt.stageName !== "Main set") {
      openRoundsSheet("advance");
      return;
    }
    applyAdvance(runIdx);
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
    setCurRound(1);
    setGuideSheet(null);
    setGuideResume(null);
  }, [day, track]);
  useEffect(() => {
    if (!guideSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeGuideSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guideSheet, guideResume, runIdx]);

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
    runPhase === "run" ? (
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

  function runStart() {
    unlockAudio();
    rewindMusic();
    setConfirmFinish(false);
    setRunIdx(0);
    setRunLeft(script[0].secs);
    setRunCount(0);
    setRunPhase("run");
    setRunOn(true);
    setStage(0);
    setCurRound(1);
    setSettingsOpen(false);
    setMenuPinned(false);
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
    speak("Warm up. " + script[0].say, 650);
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
  const defaultKg = bellKg;

  function toggleOpen(key: string, current: boolean) {
    setOpen((prev: Record<string, boolean>) => ({ ...prev, [key]: !current }));
  }

  function setKeyOf(idx: number, r: number): string {
    return day + "-" + String(idx) + "-r" + String(r);
  }

  function setsLogged(idx: number): number {
    return ROUND_LIST.filter((r: number) => !!setsDone[setKeyOf(idx, r)]).length;
  }

  // Logs (or un-logs) this move's set for the current round, saves the weight, and moves to the next round once every move in the round is logged.
  function logSet(idx: number, name: string) {
    const k = setKeyOf(idx, curRound);
    const wasLogged = !!setsDone[k];
    const next: Record<string, boolean> = { ...setsDone, [k]: !wasLogged };
    setSetsDone(next);
    if (wasLogged) return;
    logWeight(name);
    const roundComplete = shownMoves.every((_m: Move, j: number) => !!next[setKeyOf(shownBase + j, curRound)]);
    if (roundComplete && curRound < ROUNDS) setCurRound(curRound + 1);
    const moveComplete = shownBase > 0 ? true : ROUND_LIST.every((r: number) => !!next[setKeyOf(idx, r)]);
    if (moveComplete && !done[day + "-" + String(idx)]) toggle(day + "-" + String(idx));
  }

  function _setAllOpen(value: boolean) {
    setOpen((prev: Record<string, boolean>) => {
      const next: Record<string, boolean> = { ...prev };
      w.moves.forEach((_m: Move, idx: number) => {
        next[day + "-" + String(idx)] = value;
      });
      return next;
    });
  }

  function changeKg(name: string, delta: number) {
    setWeights((prev: Record<string, number>) => {
      const current = prev[name] === undefined ? defaultKg : prev[name];
      return { ...prev, [name]: Math.max(2, Math.min(60, current + delta)) };
    });
  }

  function logWeight(name: string) {
    const kg = weights[name] === undefined ? defaultKg : weights[name];
    const entry: LogEntry = { move: name, kg: kg, when: new Date().toLocaleDateString() };
    const next: LogEntry[] = [entry, ...log];
    setLog(next);
    setSaveFailed(!saveLog(next));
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

  const thumbOf = (name: string): string => MUSCLE[name] || MUSCLE[name.replace(/s$/, "")] || "";
  const listRow = (left: string, right: string, key: string, last: boolean, hotIdx?: number) => (
    <div
      key={key}
      className={"kb-row" + (hotIdx !== undefined && curItem && runIdx === hotIdx ? " kb-cur" : "")}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 16,
        padding: "14px 0",
        borderBottom: last ? "none" : "1px solid " + theme.border.subtle,
        flexWrap: "wrap",
        background: hotIdx !== undefined && curItem && runIdx === hotIdx ? "rgba(34, 211, 238, 0.10)" : "transparent",
      }}
    >
      <div style={{ flex: "1 1 auto", minWidth: 0, fontSize: hotIdx !== undefined ? 20 : 17, lineHeight: hotIdx !== undefined ? "26px" : undefined, fontWeight: hotIdx !== undefined ? 700 : 400, color: theme.text.primary, wordBreak: "normal", overflowWrap: "normal" }}>{left}</div>
      <div style={{ fontSize: hotIdx !== undefined ? 13 : 15, color: theme.text.secondary, marginLeft: "auto", textAlign: "right" }}>{(hotIdx !== undefined && repTag(hotIdx) !== "" ? repTag(hotIdx) + " \u00b7 " : "") + right}</div>
      {hotIdx !== undefined && thumbOf(left) ? (
        <img src={thumbOf(left)} alt={left + " muscles"} style={{ display: "block", flex: "0 0 100%", width: "100%", height: "auto", borderRadius: 16, background: "#050C18" }} />
      ) : null}
    </div>
  );

  function toggle(key: string) {
    const next: Record<string, boolean> = { ...done, [key]: !done[key] };
    setDone(next);
    const finished = w.moves.every((_m: Move, idx: number) => !!next[day + "-" + String(idx)]) && (!w.finalMove || !!next[day + "-" + String(w.moves.length)]) && (!w.coolMove || !!next[day + "-cool"]);
    if (finished) markToday();
  }

  const dayKeys: DayKey[] = ["A", "B", "C"];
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

  const stageBody = () => {
    const def: StepDef = stepDefs[stage] || stepDefs[0];
    const swapUi = (m: Move, key: string) => {
      const origName = m.orig || m.name;
      const lib = LIBRARY.find((L: LibItem) => L.name === origName);
      if (!lib || shownBase > 0) return null;
      const pickerOpen = swapOpen === key;
      return (
        <div className="kb-move-swap" style={{ padding: "0 12px 12px 12px", display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            onClick={() => setSwapOpen(pickerOpen ? "" : key)}
            style={{ ...pillBtn("rgba(34, 211, 238, 0.12)", "#22D3EE"), ...SMALL_BTN, width: "100%", border: "1px solid rgba(34, 211, 238, 0.45)" }}
          >
            {pickerOpen ? "Close swaps" : m.orig ? "\u21c4 Swap again" : "\u21c4 Swap this exercise"}
          </button>
          {pickerOpen ? (
            <div style={{ background: theme.fill.secondary, borderRadius: 16, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 13, lineHeight: "18px", color: theme.text.secondary }}>
                {"Tap one to use it instead of " + origName + ". It works about the same muscles: " + lib.muscles + "."}
              </div>
              {m.orig ? (
                <button
                  onClick={() => setSwap(origName, null)}
                  style={{ textAlign: "left", background: "none", border: "none", borderBottom: "1px solid " + theme.border.subtle, padding: "12px 0", cursor: "pointer", color: theme.text.primary, fontSize: 16, fontWeight: 600 }}
                >
                  {"\u21a9 Back to " + origName}
                </button>
              ) : null}
              {lib.subs.map((sb: string[]) => {
                const active = !!swaps[origName] && swaps[origName][0] === sb[0];
                return (
                  <button
                    key={sb[0]}
                    onClick={() => setSwap(origName, sb)}
                    style={{ textAlign: "left", background: "none", border: "none", borderBottom: "1px solid " + theme.border.subtle, padding: "12px 0", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>{sb[0]}</div>
                      <div style={{ fontSize: 13, lineHeight: "18px", color: theme.text.secondary, marginTop: 2 }}>{sb[1]}</div>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#22D3EE", flex: "0 0 auto" }}>{active ? "In use \u2713" : "Use"}</div>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      );
    };
    if (def.kind === "mob" || def.kind === "act") {
      const from = def.kind === "mob" ? 0 : 2;
      const rows: string[][] = WARMUP.slice(from, def.kind === "mob" ? 2 : WARMUP.length);
      return (
        <div className="kb-list-card" style={card}>
          <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 8, color: theme.text.primary }}>{def.name}</div>
          {rows.map((row: string[], i: number) => listRow(row[0], row[1], "w" + String(from + i), i === rows.length - 1, from + i))}
        </div>
      );
    }
    if (def.kind === "move" || (def.kind === "practice" && !!w.finalMove)) {
      const stepBase: number = def.kind === "practice" ? w.moves.length : 0;
      const stepK: number = def.kind === "practice" ? 0 : def.k;
      const stepMoves: Move[] = def.kind === "practice" && w.finalMove ? [w.finalMove] : [w.moves[def.k]];
      return (
        <div className="kb-step-card" style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="kb-rounds" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, background: theme.fill.secondary, borderRadius: 18, padding: "14px 8px" }}>
            {ROUND_LIST.map((r: number) => {
              const complete = runPhase === "done" || r < curRound;
              const current = !complete && r === curRound;
              return (
                <button
                  key={r}
                  onClick={() => {
                    if (runPhase === "run") return;
                    setCurRound(r);
                  }}
                  aria-label={"Round " + String(r) + " of " + String(ROUNDS)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    boxSizing: "border-box",
                    padding: 0,
                    cursor: "pointer",
                    background: complete ? "#22D3EE" : current ? "rgba(34, 211, 238, 0.16)" : "transparent",
                    border: complete || current ? "2px solid #22D3EE" : "2px solid " + theme.border.subtle,
                    boxShadow: current ? "0 0 12px rgba(34, 211, 238, 0.55)" : "none",
                    color: complete ? "#04121A" : "#22D3EE",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {complete ? "\u2713" : current ? String(r) : ""}
                </button>
              );
            })}
          </div>
          <div style={{ padding: "0", margin: 0, overflow: "hidden", background: "transparent" }}>
            {stepMoves.map((m: Move, kk: number) => {
              const k = stepK + kk;
              const i = stepBase + k;
              const key = day + "-" + String(i);
              const isDone = !!done[key];
              const isOpen = open[key] === true;
              const kg = weights[m.name] === undefined ? defaultKg : weights[m.name];
              const vids = videosFor(m.name);
              const last = allLog.find((e: LogEntry) => e.move === m.name);
              return (
                <div key={key} className={"kb-move" + (curItem && curItem.stage === stage && curItem.kind === "move" && curItem.moveIdx === k ? " kb-cur" : "")} style={{ borderBottom: kk === stepMoves.length - 1 ? "none" : "1px solid " + theme.border.subtle, background: curItem && curItem.stage === stage && curItem.kind === "move" && curItem.moveIdx === k ? "rgba(34, 211, 238, 0.10)" : "transparent" }}>
                  <div className="kb-move-head" style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 12px" }}>
                    <button
                      onClick={() => toggle(key)}
                      aria-label="Mark done"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        flex: "0 0 28px",
                        border: "none",
                        cursor: "pointer",
                        fontSize: 14,
                        fontWeight: 600,
                        padding: 0,
                        background: isDone ? theme.fill.accent : theme.fill.secondary,
                        color: isDone ? theme.text.onColor : theme.text.secondary,
                      }}
                    >
                      {isDone ? "✓" : String(i + 1)}
                    </button>
                    <button
                      onClick={() => toggleOpen(key, isOpen)}
                      aria-label={"Details for " + m.name}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        background: "none",
                        border: "none",
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        color: theme.text.primary,
                        display: "flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        columnGap: 10,
                        rowGap: 4,
                      }}
                    >
                      <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                        <div style={{ fontSize: 20, lineHeight: "26px", fontWeight: 700, color: theme.text.primary, wordBreak: "normal", overflowWrap: "normal", textDecoration: isDone ? "line-through" : "none", opacity: isDone ? 0.6 : 1 }}>{m.name}</div>
                        {m.orig ? <div style={{ fontSize: 12, fontWeight: 600, color: "#22D3EE", marginTop: 2 }}>{"Swapped in for " + m.orig}</div> : null}
                      </div>
                      <div style={{ fontSize: 13, color: theme.text.secondary, flex: "1 1 auto", minWidth: 0, textAlign: "right", wordBreak: "normal", overflowWrap: "normal" }}>{(curItem && curItem.stage === stage && curItem.moveIdx === k && repTag(runIdx) !== "" ? repTag(runIdx) + " \u00b7 " : "") + m.amount}</div>
                      {stepBase > 0 ? null : (
                        <div style={{ fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", flex: "0 0 auto", color: setsLogged(i) === (w.finalMove ? ROUNDS - 1 : ROUNDS) ? "#22D3EE" : theme.text.secondary }}>{String(setsLogged(i)) + "/" + String(w.finalMove ? ROUNDS - 1 : ROUNDS)}</div>
                      )}
                      <div style={{ fontSize: 20, color: theme.text.secondary, transform: isOpen ? "rotate(90deg)" : "none", lineHeight: "20px" }}>{"\u203a"}</div>
                    </button>
                  </div>
                  {coachDemo(coach, m.name) ? (
                    <div className="kb-move-pic kb-coach-step" style={{ padding: "0 12px 12px 12px" }}>
                      <ChoicePreview name={m.name} muscleSrc={MUSCLE[m.name] || ""} coach={coach} forceVideo={runPhase === "run"} />
                    </div>
                  ) : MUSCLE[m.name] ? (
                    <div className="kb-move-pic" style={{ padding: "0 12px 12px 12px" }}>
                      <img src={MUSCLE[m.name]} alt={m.name + " muscles"} style={{ display: "block", width: "100%", height: "auto", borderRadius: 16, background: "#050C18" }} />
                    </div>
                  ) : null}
                  {runPhase === "run" ? null : (
                    <div className="kb-move-cues" style={{ padding: "0 12px 14px 12px" }}>
                      <FormCues name={m.name} text={theme.text.secondary} />
                    </div>
                  )}
                  {swapUi(m, key)}
                  {!isOpen && m.cue ? (
                    <div className="kb-move-cue" style={{ display: "none" }}>{m.cue}</div>
                  ) : null}
                  {isOpen ? (
                    <div className="kb-move-detail" style={{ padding: "0 12px 16px 12px", display: "flex", flexDirection: "column", gap: 14 }}>
                      <div style={{ fontSize: 14, lineHeight: "20px", color: theme.text.secondary, overflowWrap: "anywhere" }}>{m.cue}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#22D3EE" }}>{"Round " + String(curRound) + " of " + String(ROUNDS) + (setsDone[setKeyOf(i, curRound)] ? " \u00b7 logged" : " \u00b7 up next")}</div>
                        <div style={{ display: "flex", gap: 6 }}>
                          {ROUND_LIST.map((r: number) => (
                            <div
                              key={r}
                              style={{ width: 10, height: 10, borderRadius: 5, boxSizing: "border-box", background: setsDone[setKeyOf(i, r)] ? "#22D3EE" : "transparent", border: "1.5px solid " + (setsDone[setKeyOf(i, r)] || r === curRound ? "#22D3EE" : theme.text.secondary), opacity: setsDone[setKeyOf(i, r)] || r === curRound ? 1 : 0.45 }}
                            />
                          ))}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <button onClick={() => changeKg(m.name, -2)} style={{ ...roundBtn(theme.fill.secondary, theme.text.primary), width: 34, height: 34, borderRadius: 17, fontSize: 18 }}>
                          {"\u2212"}
                        </button>
                        <div style={{ minWidth: 60, textAlign: "center", fontSize: 20, fontWeight: 600, color: theme.text.primary }}>{String(kg)} kg</div>
                        <button onClick={() => changeKg(m.name, 2)} style={{ ...roundBtn(theme.fill.secondary, theme.text.primary), width: 34, height: 34, borderRadius: 17, fontSize: 18 }}>
                          +
                        </button>
                        <button
                          onClick={() => logSet(i, m.name)}
                          style={{
                            ...pillBtn(setsDone[setKeyOf(i, curRound)] ? "rgba(34, 211, 238, 0.16)" : "#22D3EE", setsDone[setKeyOf(i, curRound)] ? "#22D3EE" : "#04121A"),
                            ...SMALL_BTN,
                            flex: 1,
                          }}
                        >
                          {setsDone[setKeyOf(i, curRound)] ? "Logged \u2713" : "Log set"}
                        </button>
                      </div>
                      {vids.length > 0 ? (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {vids.map((v: string[]) => (
                            <a
                              key={v[1]}
                              href={v[1]}
                              target="_blank"
                              rel="noreferrer"
                              style={{ textDecoration: "none", fontSize: 13, fontWeight: 600, color: "#22D3EE", border: "1px solid rgba(34, 211, 238, 0.45)", background: "rgba(34, 211, 238, 0.08)", borderRadius: 14, padding: "5px 12px", whiteSpace: "nowrap" }}
                            >
                              {"\u25b6 " + v[0]}
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="kb-step-hint" style={{ fontSize: 13, color: theme.text.secondary, padding: "0 4px" }}>
            Tap a move for cues, weight and videos. Tap the circle to mark it done.
            {!savingWorks ? " Logs can't be saved on this device here, so they last only while the page is open." : ""}
          </div>
        </div>
      );
    }
    return (
      <div className="kb-list-card" style={card}>
        <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 8, color: theme.text.primary }}>{def.name}</div>
        {def.kind === "practice" && w.coolMove ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, background: theme.fill.secondary, borderRadius: 18, padding: "12px 12px", marginBottom: 8 }}>
            <button
              onClick={() => toggle(day + "-cool")}
              aria-label="Mark done"
              style={{ width: 28, height: 28, borderRadius: 14, flex: "0 0 28px", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 600, padding: 0, background: done[day + "-cool"] ? theme.fill.accent : theme.border.subtle, color: done[day + "-cool"] ? theme.text.onColor : theme.text.secondary }}
            >
              {done[day + "-cool"] ? "\u2713" : ""}
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary, overflowWrap: "anywhere" }}>{w.coolMove[0]}</div>
              <div style={{ fontSize: 14, color: theme.text.secondary, overflowWrap: "anywhere" }}>{coolOn || coolLeft > 0 ? clockOf(coolLeft) : w.coolMove[1]}</div>
            </div>
            <button
              onClick={() => {
                if (coolOn) setCoolOn(false);
                else {
                  if (coolLeft <= 0) {
                    setCoolLeft(w.coolSec || 300);
                    beep(2);
                    speak(w.coolMove ? w.coolMove[0] + ", " + w.coolMove[1].replace(/\bmin\b/g, "minutes") : "", 650);
                  }
                  setCoolOn(true);
                }
              }}
              style={{ ...SMALL_BTN, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A", flex: "0 0 auto" }}
            >
              {coolOn ? "Pause" : coolLeft > 0 ? "Resume" : "Start"}
            </button>
          </div>
        ) : null}
        {def.kind === "practice"
          ? null
          : COOLDOWN.map((row: string[], i: number) => ({ row, i }))
              .filter((x: { row: string[]; i: number }) => def.kind === "stretch" || (def.kind === "stretch1" ? x.i < 2 : x.i >= 2))
              .map((x: { row: string[]; i: number }, n: number, arr: { row: string[]; i: number }[]) =>
                listRow(x.row[0], x.row[1], "c" + String(x.i), n === arr.length - 1, script.length - COOLDOWN.length + x.i)
              )}
      </div>
    );
  };

  // Day overview: the whole day at a glance, in sections with one compact row per exercise. Tapping a row opens that step.
  const overviewBody = () => {
    type ORow = { name: string; amount: string; stage: number };
    const warm: ORow[] = [];
    const main: ORow[] = [];
    const cool: ORow[] = [];
    stepDefs.forEach((d: StepDef, i: number) => {
      if (d.kind === "mob" || d.kind === "act") {
        const from = d.kind === "mob" ? 0 : 2;
        WARMUP.slice(from, d.kind === "mob" ? 2 : WARMUP.length).forEach((r: string[]) => warm.push({ name: r[0], amount: r[1], stage: i }));
      } else if (d.kind === "move") {
        const m = w.moves[d.k];
        main.push({ name: m.name, amount: m.amount, stage: i });
      } else if (d.kind === "practice" && practiceMove) {
        main.push({ name: practiceMove.name, amount: practiceMove.amount, stage: i });
      } else {
        COOLDOWN.forEach((r: string[], ci: number) => {
          if (d.kind === "stretch" || (d.kind === "stretch1" ? ci < 2 : ci >= 2)) cool.push({ name: r[0], amount: r[1], stage: i });
        });
      }
    });
    const icon = (id: string) => (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {id === "warm" ? <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.8 2.5-5 .3 1.6 1 2.6 2 3 0-3 .2-5.5.5-8z" /> : null}
          {id === "main" ? <g><circle cx="12" cy="14.5" r="5.5" /><path d="M9 9.5V7a3 3 0 0 1 6 0v2.5" /></g> : null}
          {id === "cool" ? <g><path d="M5 19c0-8 6-13 14-14-1 8-6 14-14 14z" /><path d="M5 19l7-7" /></g> : null}
        </g>
      </svg>
    );
    const sections: { id: string; title: string; sub: string; rows: ORow[] }[] = [
      { id: "warm", title: "Warm-up", sub: "Mobilize, then activate", rows: warm },
      { id: "main", title: "Workout", sub: w.mainTitle, rows: main },
      { id: "cool", title: "Cool down", sub: "Stretch and breathe", rows: cool },
    ];
    return (
      <div className="kb-overview" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {sections.map((sec: { id: string; title: string; sub: string; rows: ORow[] }) => (
          <div key={sec.id} className="kb-ov-card" style={{ background: theme.bg.subtle, borderRadius: 22, padding: "16px 16px 6px", boxShadow: theme.shadow.card }}>
            <button
              className="kb-ov-head"
              onClick={() => {
                ovTouched.v = true;
                setOvClosed({ ...ovClosed, [sec.id]: !ovClosed[sec.id] });
              }}
              aria-expanded={!ovClosed[sec.id]}
              aria-label={(ovClosed[sec.id] ? "Show " : "Hide ") + sec.title}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", background: "none", border: "none", padding: 0, marginBottom: ovClosed[sec.id] ? 10 : 6, cursor: "pointer" }}
            >
              <div style={{ width: 32, height: 32, borderRadius: 10, background: "rgba(34, 211, 238, 0.14)", color: "#22D3EE", display: "flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto" }}>{icon(sec.id)}</div>
              <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                <div style={{ fontSize: 17, fontWeight: 700, color: theme.text.primary }}>{sec.title}</div>
                <div style={{ fontSize: 13, color: theme.text.secondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ovClosed[sec.id] ? String(sec.rows.length) + " exercises" : sec.sub}</div>
              </div>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "0 0 auto", color: theme.text.secondary, transform: ovClosed[sec.id] ? "rotate(0deg)" : "rotate(180deg)", transition: "transform 0.2s" }}><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {(ovClosed[sec.id] ? [] : sec.rows).map((r: ORow, i: number) => (
              <button
                key={r.name + i}
                className="kb-ov-row"
                onClick={() => {
                  setStage(r.stage);
                  setWkView("step");
                  try {
                    window.scrollTo(0, 0);
                  } catch {
                    // no scrolling here
                  }
                }}
                aria-label={"Open " + r.name}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minWidth: 0, textAlign: "left", background: "none", border: "none", borderTop: "1px solid " + theme.border.subtle, padding: "10px 0", cursor: "pointer" }}
              >
                <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary, overflowWrap: "anywhere" }}>{r.name}</div>
                  <div style={{ fontSize: 13, color: theme.text.secondary, marginTop: 2 }}>{r.amount}</div>
                </div>
                {thumbOf(r.name) ? (
                  <img
                    className="kb-ov-thumb"
                    src={thumbOf(r.name)}
                    alt=""
                    role="button"
                    aria-label={"Enlarge " + r.name + " picture"}
                    onClick={(e: any) => {
                      e.stopPropagation();
                      setZoom({ src: thumbOf(r.name), name: r.name });
                    }}
                    style={{ cursor: "zoom-in",  width: 64, height: 64, flex: "0 0 64px", borderRadius: 14, objectFit: "cover", background: "#050C18" }} />
                ) : (
                  <div className="kb-ov-thumb" style={{ width: 64, height: 64, flex: "0 0 64px", borderRadius: 14, background: "#050C18", color: "rgba(34,211,238,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}>{icon(sec.id)}</div>
                )}
              </button>
            ))}
          </div>
        ))}
        {zoom ? (
          <div className="kb-zoom" role="dialog" aria-modal="true" aria-label={zoom.name} onClick={() => setZoom(null)} style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(3, 6, 10, 0.92)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 20, boxSizing: "border-box" }}>
            <button onClick={() => setZoom(null)} aria-label="Close picture" style={{ position: "absolute", top: "calc(16px + env(safe-area-inset-top))", right: 16, width: 44, height: 44, borderRadius: 22, border: "none", cursor: "pointer", padding: 0, background: "#22D3EE", color: "#04121A", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></g></svg>
            </button>
            <img src={zoom.src} alt={zoom.name + " picture"} onClick={(e: any) => e.stopPropagation()} style={{ display: "block", maxWidth: "min(100%, 1000px)", maxHeight: "calc(100vh - 140px)", objectFit: "contain", borderRadius: 18, background: "#050C18", boxShadow: "0 0 40px rgba(34,211,238,0.18)" }} />
            <div style={{ fontSize: 18, fontWeight: 700, color: "#F3F6FA", textAlign: "center" }}>{zoom.name}</div>
          </div>
        ) : null}
      </div>
    );
  };

  const amrapScreen = () => (
    <AmrapScreen
      day={DAY_1}
      coach={coach}
      header={
        <div style={{ display: "contents" }}>
          <div className="kb-coach-card">
            <CoachPicker coach={coach} onChange={(id: CoachId) => { setCoach(id); saveCoach(id); }} />
            <CoachIntro coach={coach} />
          </div>
          <TrackToggle track={track} onChange={(next: Track) => { setTrack(next); saveTrack(next); }} />
        </div>
      }
      warmup={WARMUP}
      cooldown={COOLDOWN}
      logs={amrapLogs}
      muscleSrc={thumbOf}
      palette={{ base: theme.bg.base, subtle: theme.bg.subtle, fill: theme.fill.secondary, text: theme.text.primary, sub: theme.text.secondary, shadow: theme.shadow.card }}
      sound={{ speak, beep, tick, unlock: unlockAudio, release: releaseAudio, hush }}
      onSave={(entry: AmrapLog) => {
        const next = addAmrapLog(amrapLogs, entry);
        setAmrapLogs(next);
        saveAmrapLogs(next);
        markToday();
      }}
    />
  );

  const workoutScreen = () => track === "amrap" ? amrapScreen() : sessionWrap(
    <div className={"kb-workout" + (runPhase === "run" ? " kb-running" : "")} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {runPhase === "run" ? null : (
        <div style={{ display: "contents" }}>
      <div className="kb-wk-head" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
        <div className="kb-wk-target" style={{ fontSize: 32, lineHeight: "38px", fontWeight: 800, letterSpacing: "-0.02em", color: "#FBBF24", overflowWrap: "anywhere" }}>{(track === "form" ? FORM_TARGET : TARGET)[day]}</div>
        <div style={{ fontSize: 15, fontWeight: 600, color: theme.text.secondary }}>{track === "form" ? "Form First · about " + String(w.minutes) + " min" : String(w.minutes) + " min"}</div>
      </div>
      <div className="kb-coach-card">
        <CoachPicker coach={coach} onChange={(id: CoachId) => { setCoach(id); saveCoach(id); }} />
        <CoachIntro coach={coach} />
      </div>
      <TrackToggle track={track} onChange={(next: Track) => { setTrack(next); saveTrack(next); }} />
      {track === "form" ? (
        <div style={{ fontSize: 15, lineHeight: "22px", color: theme.text.secondary, textAlign: "center" }}>
          Weeks 1–2. Hip hinge, deadlift, two-hand swing, goblet squat and suitcase carry. Fewer rounds, so form comes before the full 4-round days.
        </div>
      ) : null}
      <ProgressionCard bellKg={bellKg} status={progressionStatus(sessionLogs, bellKg)} onBell={(kg: number) => { setBellKg(kg); saveBell(kg); }} compact bg={theme.bg.subtle} fill={theme.fill.secondary} text={theme.text.primary} sub={theme.text.secondary} shadow={theme.shadow.card} />
      <div className="kb-wk-days" style={{ display: "flex", alignItems: "center", background: theme.fill.secondary, borderRadius: 16, padding: 4, gap: 0 }}>
        {dayKeys.map((k: DayKey, idx: number) => (
          <div key={k} style={{ display: "flex", alignItems: "center", flex: 1, minWidth: 0 }}>
            {idx > 0 ? (
              <div style={{ width: 1, height: 20, flex: "0 0 auto", background: "rgba(150,165,185,0.35)" }} />
            ) : null}
            <button
              onClick={() => {
                setDay(k);
                setStage(0);
                setCurRound(1);
                setWkView("overview");
              }}
              style={{
                flex: 1,
                minWidth: 0,
                height: 40,
                margin: "0 2px",
                border: "none",
                borderRadius: 12,
                cursor: "pointer",
                fontSize: 14,
                fontWeight: day === k ? 700 : 500,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                padding: "0 6px",
                background: day === k ? "#22D3EE" : "transparent",
                color: day === k ? "#06201D" : theme.text.secondary,
                boxShadow: day === k ? "0 0 14px rgba(34,211,238,0.45)" : "none",
              }}
            >
              {"Day " + String(idx + 1)}
            </button>
          </div>
        ))}
      </div>
      {wkView === "step" ? (
        <button className="kb-wk-back" onClick={() => setWkView("overview")} style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: "4px 0", marginBottom: -8, cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 600 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Day overview</span>
        </button>
      ) : null}
      {wkView === "step" ? (
      <div className="kb-wk-bars" style={{ display: "flex", gap: 6 }}>
        {stageList.map((s: string, i: number) => (
          <button
            key={s}
            onClick={() => setStage(i)}
            aria-label={s}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              border: "none",
              padding: 0,
              cursor: "pointer",
              background: i <= stage ? "#22D3EE" : theme.border.default,
            }}
          />
        ))}
      </div>
      ) : null}
        </div>
      )}
      {runPhase === "run" && curItem ? (
        <div className={"kb-run" + (curItem.kind === "rest" && curItem.preview ? " kb-resting" : "") + (fullVideoName ? " kb-full-on" : "")} style={{ display: "flex", flexDirection: "column", gap: 16, background: theme.bg.subtle, borderRadius: 28, padding: "22px 20px", border: "2px solid #A78BFA", boxShadow: "0 0 26px rgba(167, 139, 250, 0.28)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ background: "#A78BFA", color: "#14102A", fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", borderRadius: 999, padding: "6px 12px" }}>Full session</div>
            <div style={{ fontSize: 13, color: theme.text.secondary }}>{String(runIdx + 1) + " of " + String(script.length)}</div>
          </div>
          <CoachPicker compact coach={coach} onChange={(id: CoachId) => { setCoach(id); saveCoach(id); }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: theme.fill.secondary, borderRadius: 18, padding: "10px 16px" }}>
            <div style={{ fontSize: 14, color: theme.text.secondary }}>Workout time</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: theme.text.primary, fontVariantNumeric: "tabular-nums" }}>{fmtTime(timer.sessionSec)}</div>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: theme.fill.secondary, overflow: "hidden" }}>
            <div style={{ width: String(Math.round(((runIdx + 1) / script.length) * 100)) + "%", height: "100%", background: "#A78BFA" }} />
          </div>
          <div className="kb-run-main" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 14, color: theme.text.secondary, fontWeight: 600 }}>
              {curItem.stageName + (ROUNDS > 1 && curItem.round > 0 ? " \u00b7 Round " + String(curItem.round) + " of " + String(ROUNDS) : "")}
            </div>
            <div style={{ fontSize: 44, lineHeight: "48px", fontWeight: 800, letterSpacing: "-0.02em", color: theme.text.primary, overflowWrap: "anywhere" }}>{curItem.kind === "rest" && curItem.preview ? curItem.preview : curItem.name}</div>
            <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 700, color: "#A78BFA", overflowWrap: "anywhere" }}>
              {curItem.kind === "rest" && curItem.preview ? "Next move" : curItem.say.slice(Math.max(0, curItem.say.indexOf(curItem.name + ", ")) + curItem.name.length + 2)}
            </div>
            {curItem.kind === "move" && curItem.reps > 0 ? null : (
              <div style={{ fontSize: 56, lineHeight: "60px", fontWeight: 700, color: runOn ? theme.text.primary : theme.text.secondary }}>{clockOf(Math.max(0, runLeft))}</div>
            )}
          </div>
          {curItem.kind === "move" && coachDemo(coach, curItem.name) ? (
            <div className="kb-run-work-demo">
              <SessionDemo key={runIdx} name={curItem.name} muscleSrc={thumbOf(curItem.name)} coach={coach} strip playing={runOn && !sideChange} leadSec={curItem.leadSec} rate={curItem.clipRate} onRep={curItem.reps > 0 ? onCoachRep : undefined} />
            </div>
          ) : null}
          {curItem.kind === "move" && curItem.reps > 0 ? (
            <button
              className="kb-run-rep"
              onClick={tapRep}
              aria-label={"Count a rep of " + curItem.name}
              style={{ width: "100%", minHeight: 150, borderRadius: 24, border: "2px solid #A78BFA", background: "rgba(167, 139, 250, 0.12)", color: "#A78BFA", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: 12, opacity: runOn ? 1 : 0.5 }}
            >
              <div style={{ fontSize: 72, fontWeight: 800, lineHeight: "76px", letterSpacing: "-0.02em" }}>{String(repCount) + "/" + String(curItem.reps)}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary, fontVariantNumeric: "tabular-nums" }}>{clockOf(Math.max(0, runLeft)) + " left"}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: theme.text.secondary }}>{clipPaced ? "Counts with the coach. Tap to speed up" : "Counts itself, " + String(Math.round(paceSec * 10) / 10) + "s per rep. Tap to speed up"}</div>
            </button>
          ) : null}
          {curItem.kind === "rest" && curItem.preview ? (
            <div className="kb-rest-preview" aria-label="Next move form preview" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <SessionDemo name={curItem.preview} muscleSrc={thumbOf(curItem.preview)} coach={coach} />
              <FormCues name={curItem.preview} text={theme.text.primary} />
            </div>
          ) : null}
          {script[runIdx + 1] && !(curItem.kind === "rest" && curItem.preview) ? (
            <div style={{ fontSize: 14, color: theme.text.secondary, textAlign: "center", overflowWrap: "anywhere" }}>
              {"Next: " + (script[runIdx + 1].kind === "rest" ? "Rest" : script[runIdx + 1].name)}
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={runStop} style={{ ...SMALL_BTN, flex: 1, height: 48, borderRadius: 24, border: "none", cursor: "pointer", background: theme.border.subtle, color: theme.text.primary }}>
              Stop
            </button>
            <button
              onClick={toggleRun}
              style={{ ...SMALL_BTN, flex: 1, height: 48, borderRadius: 24, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A" }}
            >
              {runOn ? "Pause" : "Resume"}
            </button>
          </div>
          <button onClick={toggleMusic} aria-pressed={music} style={{ ...SMALL_BTN, alignSelf: "center", border: "none", cursor: "pointer", background: "transparent", color: theme.text.secondary }}>
            {music ? "Mute music" : "Play music"}
          </button>
          {fullVideoName ? (
            <button type="button" className="kb-full-hud" onClick={toggleRun} aria-label={runOn ? "Pause session" : "Resume session"}>
              <span className="kb-full-tag kb-full-name">{curItem.kind === "rest" ? "Next: " + fullVideoName : fullVideoName}</span>
              <span className="kb-full-tag kb-full-time">{clockOf(Math.max(0, runLeft))}</span>
              {curItem.kind === "move" && curItem.reps > 0 ? <span className="kb-full-tag kb-full-reps">{String(repCount) + "/" + String(curItem.reps)}</span> : null}
              {runOn ? null : <span className="kb-full-tag kb-full-paused">Paused · Tap to resume</span>}
            </button>
          ) : null}
        </div>
      ) : null}
      {runPhase !== "run" && wkView === "overview" ? overviewBody() : (
      <div
        className="kb-wk-stage"
        style={{ touchAction: "pan-y", display: "flex", flexDirection: "column", opacity: runPhase === "run" ? 0.55 : 1 }}
        onTouchStart={(e: any) => {
          const t = e.touches && e.touches[0];
          if (t) setSwipeStart({ x: t.clientX, y: t.clientY });
        }}
        onTouchEnd={(e: any) => {
          const t = e.changedTouches && e.changedTouches[0];
          if (!swipeStart || !t) return;
          const dx = t.clientX - swipeStart.x;
          const dy = t.clientY - swipeStart.y;
          setSwipeStart(null);
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx < 0) setStage(Math.min(lastStage, stage + 1));
          else setStage(Math.max(0, stage - 1));
        }}
      >
        {stageBody()}
      </div>
      )}
      {runPhase === "run" ? (() => {
        const seenNames: string[] = [];
        if (curItem) seenNames.push(curItem.kind === "move" ? curItem.name : (script[runIdx + 1] ? script[runIdx + 1].name : ""));
        const upNext: RunItem[] = [];
        for (let i = runIdx + 1; i < script.length && upNext.length < 5; i++) {
          const it: RunItem = script[i];
          if (it.kind !== "move" || seenNames.indexOf(it.name) !== -1) continue;
          seenNames.push(it.name);
          upNext.push(it);
        }
        if (upNext.length === 0) return null;
        return (
          <div className="kb-upnext" aria-label="Up next">
            <div className="kb-upnext-title">Up next</div>
            <div className="kb-upnext-row">
              {upNext.map((it: RunItem, i: number) => (
                <div key={it.name + i} className="kb-upnext-tile">
                  {thumbOf(it.name) ? <img src={thumbOf(it.name)} alt={it.name + " muscles"} /> : <div className="kb-upnext-blank" />}
                  <div className="kb-upnext-name">{it.name}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })() : null}
      {runPhase === "run" ? null : (
        <button
          onClick={() => {
            setTab("videos");
            try {
              window.scrollTo(0, 0);
            } catch {
              // scrolling not allowed here
            }
          }}
          className="kb-wk-learn"
          style={{ alignSelf: "center", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "6px 10px", marginTop: -8, cursor: "pointer", color: "#22D3EE", fontSize: 15, fontWeight: 600 }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9.5" /><path d="M10 8.5v7l5.5-3.5z" /></g>
          </svg>
          <span>Learn the moves</span>
        </button>
      )}
      {runPhase === "run" && !trainedToday ? (
        confirmFinish ? (
          <div className="kb-wk-finish" style={{ display: "flex", flexDirection: "column", gap: 12, background: theme.fill.secondary, borderRadius: 22, padding: 16 }}>
            <div style={{ textAlign: "center", fontSize: 15, fontWeight: 600, color: theme.text.primary }}>Finish day? This counts today toward your streak and stops the session.</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setConfirmFinish(false)} style={{ ...SMALL_BTN, flex: 1, height: 44, borderRadius: 22, border: "none", cursor: "pointer", background: theme.border.subtle, color: theme.text.primary }}>
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirmFinish(false);
                  hush();
                  markToday();
                  runStop();
                }}
                style={{ ...SMALL_BTN, flex: 1, height: 44, borderRadius: 22, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A" }}
              >
                Finish day
              </button>
            </div>
          </div>
        ) : (
          <button className="kb-wk-finish" onClick={() => setConfirmFinish(true)} style={{ ...SMALL_BTN, width: "100%", height: 44, borderRadius: 22, border: "none", cursor: "pointer", background: theme.fill.secondary, color: theme.text.primary }}>
            Finish day
          </button>
        )
      ) : null}
      {runPhase === "run" ? null : (
        <div
          className="kb-startbar"
          style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20, padding: "28px 20px calc(16px + env(safe-area-inset-bottom)) 20px", background: "linear-gradient(to bottom, rgba(5, 8, 12, 0) 0%, rgba(5, 8, 12, 0.82) 45%, rgba(5, 8, 12, 0.95) 100%)", pointerEvents: "none", boxSizing: "border-box" }}
        >
          <button
            onClick={runStart}
            style={{ ...SMALL_BTN, display: "block", width: "100%", maxWidth: 600, margin: "0 auto", height: 54, borderRadius: 27, border: "none", cursor: "pointer", background: "#22D3EE", color: "#04121A", fontSize: 17, fontWeight: 700, boxShadow: "0 6px 22px rgba(34, 211, 238, 0.35)", pointerEvents: "auto" }}
          >
            {runPhase === "done" ? "Again" : "Start full session"}
          </button>
        </div>
      )}
    </div>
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
          {track === "amrap" ? "4 × 5-minute AMRAP, every day of the week. Day 1 is ready; Days 2–7 are coming next." : track === "form" ? "Form First, weeks 1–2. About 15 minutes. The full 3-day routine is still here when you switch back." : "Three sessions on repeat, with Sunday off. Or switch to Form First for a lighter first two weeks."}
        </div>
      </div>
      <TrackToggle track={track} onChange={(next: Track) => { setTrack(next); saveTrack(next); }} />
      <div className="kb-plan-week" style={{ ...card, padding: "4px 20px" }}>
        {(track === "amrap" ? AMRAP_WEEK : track === "form" ? FORM_WEEK : WEEK).map((row: string[], i: number, all: string[][]) => listRow(row[0], row[1], "k" + String(i), i === all.length - 1))}
      </div>
      <div style={card}>
        <div style={eyebrow}>Your swaps</div>
        {Object.keys(swaps).length === 0 ? (
          <div style={subtle}>No swaps yet. On a workout step tap Swap this exercise, or pick Use in the Library. A swap applies to every day that has that move.</div>
        ) : (
          Object.keys(swaps).map((orig: string, i: number, arr: string[]) => (
            <div key={orig} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: i === arr.length - 1 ? "none" : "1px solid " + theme.border.subtle }}>
              <div style={{ flex: 1, minWidth: 0, fontSize: 16, color: theme.text.primary }}>{orig + " \u2192 " + swaps[orig][0]}</div>
              <button onClick={() => setSwap(orig, null)} style={{ ...pillBtn(theme.fill.secondary, theme.text.secondary), ...SMALL_BTN }}>
                Undo
              </button>
            </div>
          ))
        )}
      </div>
      <ProgressionCard bellKg={bellKg} status={progressionStatus(sessionLogs, bellKg)} onBell={(kg: number) => { setBellKg(kg); saveBell(kg); }} bg={theme.bg.subtle} fill={theme.fill.secondary} text={theme.text.primary} sub={theme.text.secondary} shadow={theme.shadow.card} />
      <div style={card}>
        <div style={eyebrow}>Before you start</div>
        <div style={{ ...subtle, paddingTop: 8 }}>
          {track === "form"
            ? "Stay on Form First until the hinge, deadlift, swing, goblet squat and suitcase carry feel smooth. Then switch to the full routine. Stop if you feel sharp pain."
            : "New to the bell? Use Form First for about 15 minutes a day for two weeks, then come back to these 4-round days. Stop if you feel sharp pain."}
        </div>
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
    const names: string[] = [];
    allLog.forEach((e: LogEntry) => {
      if (names.indexOf(e.move) < 0) names.push(e.move);
    });
    const selMove = names.indexOf(chartMove) >= 0 ? chartMove : names.length > 0 ? names[0] : "";
    const series: LogEntry[] = allLog.filter((e: LogEntry) => e.move === selMove).reverse();
    const chart = () => {
      const W = 600;
      const H = 260;
      const left = 44;
      const right = 20;
      const top = 20;
      const bottom = 40;
      const vals = series.map((e: LogEntry) => e.kg);
      const lo = Math.max(0, Math.min(...vals) - 2);
      const hi = Math.max(...vals) + 2;
      const span = hi - lo === 0 ? 1 : hi - lo;
      const px = (i: number) => (series.length === 1 ? left + (W - left - right) / 2 : left + (i * (W - left - right)) / (series.length - 1));
      const py = (v: number) => top + (1 - (v - lo) / span) * (H - top - bottom);
      const pts = series.map((e: LogEntry, i: number) => String(px(i)) + "," + String(py(e.kg))).join(" ");
      const ticks: number[] = [lo, lo + span / 2, hi];
      const color = theme.dataviz.categorical[0];
      return (
        <svg width="100%" viewBox={"0 0 " + String(W) + " " + String(H)} style={{ display: "block" }}>
          {ticks.map((t: number, i: number) => (
            <g key={"t" + String(i)}>
              <line x1={left} x2={W - right} y1={py(t)} y2={py(t)} stroke={theme.border.subtle} strokeWidth="1" />
              <text x={left - 8} y={py(t) + 4} textAnchor="end" fontSize="12" fill={theme.text.tertiary}>
                {String(Math.round(t * 10) / 10)}
              </text>
            </g>
          ))}
          {series.length > 1 ? <polyline points={pts} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : null}
          {series.map((e: LogEntry, i: number) => (
            <circle key={"c" + String(i)} cx={px(i)} cy={py(e.kg)} r="5" fill={color} />
          ))}
          <text x={px(0)} y={H - 12} textAnchor={series.length === 1 ? "middle" : "start"} fontSize="12" fill={theme.text.tertiary}>
            {series[0].when}
          </text>
          {series.length > 1 ? (
            <text x={px(series.length - 1)} y={H - 12} textAnchor="end" fontSize="12" fill={theme.text.tertiary}>
              {series[series.length - 1].when}
            </text>
          ) : null}
        </svg>
      );
    };
    return (
      <div className="kb-screen kb-prog" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div>
          <div style={eyebrow}>Your training</div>
          <h1 style={bigTitle}>Progress</h1>
          <div style={{ ...subtle, fontSize: 18, lineHeight: "26px", marginTop: 8 }}>
            Finished days, timed sessions and logged weights from this device and your account.
          </div>
        </div>
        <ProgressionCard bellKg={bellKg} status={progressionStatus(sessionLogs, bellKg)} onBell={(kg: number) => { setBellKg(kg); saveBell(kg); }} bg={theme.bg.subtle} fill={theme.fill.secondary} text={theme.text.primary} sub={theme.text.secondary} shadow={theme.shadow.card} />
        {(() => {
          const sum = (isos: string[]) => isos.reduce((a: number, k: string) => a + (sessions[k] || 0), 0);
          const totalSec = Object.keys(sessions).reduce((a: number, k: string) => a + (sessions[k] || 0), 0);
          const lastN = (n: number): string[] => {
            const out: string[] = [];
            const t = new Date();
            for (let i = n - 1; i >= 0; i--) out.push(isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i)));
            return out;
          };
          const seven = lastN(7);
          const range = lastN(progRange);
          const rangeDays = range.filter((k: string) => days.indexOf(k) >= 0).length;
          const rangeSec = sum(range);
          const latest = allLog[0];
          const mins = (sec: number) => String(Math.round(sec / 60));
          const lastAmrap = sessionLogs[0];
          const tiles: string[][] = [
            [String(days.length), "Total workouts", days.length === 1 ? "day trained" : "days trained"],
            [mins(totalSec), "Minutes trained", "timed sessions"],
            [String(trainedThisWeek) + "/7", "This week", "days trained"],
            [latest ? String(latest.kg) + " kg" : "\u2014", "Latest weight", latest ? latest.move : "none logged yet"],
            [lastAmrap ? String(lastAmrap.rounds) + "/" + String(lastAmrap.target) : "\u2014", "Last AMRAP", lastAmrap ? prettyDate(lastAmrap.date) + " \u00b7 rounds you logged" : "Log rounds at the end of a session"],
          ];
          const L = ["S", "M", "T", "W", "T", "F", "S"];
          return (
            <div className="kb-prog-top" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="kb-prog-tiles" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                {tiles.map((t: string[]) => (
                  <div key={t[1]} style={{ background: theme.bg.subtle, borderRadius: 20, padding: "16px 16px 14px", boxShadow: theme.shadow.card, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>{t[1]}</div>
                    <div style={{ fontSize: 30, lineHeight: "36px", fontWeight: 800, color: t[0] === "0" || t[0] === "0/7" || t[0] === "\u2014" ? theme.text.secondary : "#22D3EE", marginTop: 4, letterSpacing: "-0.02em" }}>{t[0]}</div>
                    <div style={{ fontSize: 12, color: theme.text.secondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t[2]}</div>
                  </div>
                ))}
              </div>
              <div className="kb-prog-week" style={{ background: theme.bg.subtle, borderRadius: 20, padding: 16, boxShadow: theme.shadow.card }}>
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
                        <div aria-label={k + (on ? " trained" : "")} style={{ width: 34, height: 34, borderRadius: 17, boxSizing: "border-box", background: on ? "#22D3EE" : "transparent", border: on ? "2px solid #22D3EE" : isToday ? "2px solid rgba(34,211,238,0.7)" : "2px solid " + theme.border.default, boxShadow: on ? "0 0 12px rgba(34,211,238,0.45)" : "none", color: on ? "#04121A" : theme.text.secondary, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700 }}>
                          {String(d.getDate())}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                  {[[String(rangeDays), "Training days"], [mins(rangeSec), "Minutes"]].map((x: string[]) => (
                    <div key={x[1]} style={{ flex: 1, background: theme.fill.secondary, borderRadius: 14, padding: "10px 12px" }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: theme.text.primary }}>{x[0]}</div>
                      <div style={{ fontSize: 12, color: theme.text.secondary }}>{x[1]}</div>
                    </div>
                  ))}
                </div>
                {days.length === 0 ? <div style={{ ...subtle, fontSize: 13, marginTop: 12 }}>Finish a day to fill your first circle.</div> : null}
              </div>
              {sessionLogs[0] ? (() => {
                const s = sessionLogs[0];
                const parts = Object.keys(s.weights).map((k: string) => shortMove(k) + " " + String(kgToDisplay(s.weights[k], s.unit)) + " " + s.unit);
                return (
                  <div key="last-amrap" style={{ background: theme.bg.subtle, borderRadius: 20, padding: 16, boxShadow: theme.shadow.card }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>Last AMRAP detail</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: "#22D3EE", marginTop: 4 }}>{String(s.rounds) + " of " + String(s.target) + " rounds"}</div>
                    <div style={{ fontSize: 14, lineHeight: "20px", color: theme.text.secondary, marginTop: 6 }}>AMRAP means as many rounds as possible. This is the rounds you logged on the session sheet after the main set, out of that day's target. It updates when you tap Continue there.</div>
                    <div style={{ fontSize: 13, color: theme.text.secondary, marginTop: 4 }}>{prettyDate(s.date) + " \u00b7 Day " + s.day + " \u00b7 " + String(s.minutes) + " min" + (s.topReps ? " \u00b7 top reps" : "")}</div>
                    {parts.length > 0 ? <div style={{ fontSize: 14, color: theme.text.primary, marginTop: 10, lineHeight: "20px" }}>{parts.join(" \u00b7 ")}</div> : null}
                    {s.notes ? <div style={{ fontSize: 13, color: theme.text.secondary, marginTop: 8, fontStyle: "italic" }}>{s.notes}</div> : null}
                  </div>
                );
              })() : (
                <div style={{ background: theme.bg.subtle, borderRadius: 20, padding: 16, boxShadow: theme.shadow.card }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: theme.text.secondary }}>Last AMRAP</div>
                  <div style={{ fontSize: 15, lineHeight: "22px", color: theme.text.primary, marginTop: 6 }}>AMRAP means as many rounds as possible. Finish a guided session and log your rounds on the sheet after the main set. That number shows up here, next to the day's target.</div>
                </div>
              )}
            </div>
          );
        })()}
        {names.length > 0 ? (
          <div style={{ ...card, padding: "4px 20px" }}>
            {names.map((n: string, idx: number) => {
              const list = allLog.filter((e: LogEntry) => e.move === n);
              const latest = list[0].kg;
              const first = list[list.length - 1].kg;
              const diff = latest - first;
              const change = list.length > 1 ? (diff >= 0 ? "+" : "−") + String(Math.abs(diff)) + " kg since the first log" : "First log";
              return listRow(n, String(latest) + " kg · " + change, "p" + n, idx === names.length - 1);
            })}
          </div>
        ) : null}
        {names.length > 0 ? (
          <div className="kb-prog-chart" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={eyebrow}>Weight over time</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {names.map((n: string) => (
                <button
                  key={n}
                  onClick={() => setChartMove(n)}
                  style={{
                    height: 36,
                    padding: "0 16px",
                    borderRadius: 18,
                    border: "none",
                    cursor: "pointer",
                    fontSize: 15,
                    fontWeight: 600,
                    background: n === selMove ? theme.fill.primary : theme.fill.secondary,
                    color: n === selMove ? theme.text.onPrimary : theme.text.primary,
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <div style={card}>{chart()}</div>
            <div style={subtle}>Each dot is a logged weight in kg, oldest on the left.</div>
          </div>
        ) : null}
        {Object.keys(sessions).length > 0 ? (
          <div>
            <div style={eyebrow}>Workout time</div>
            <div style={{ ...card, padding: "4px 20px" }}>
              {Object.keys(sessions)
                .sort()
                .reverse()
                .slice(0, 14)
                .map((k: string, idx: number, arr: string[]) => listRow(prettyDate(k), fmtTime(sessions[k]), "ses" + k, idx === arr.length - 1))}
            </div>
          </div>
        ) : null}
        {allLog.length > 0 ? (
          <div>
            <div style={eyebrow}>History</div>
            <div style={{ ...card, padding: "4px 20px" }}>
              {allLog.map((e: LogEntry, idx: number) =>
                listRow(e.move, String(e.kg) + " kg · " + e.when, "h" + String(idx), idx === allLog.length - 1),
              )}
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
        {tab === "workout" ? workoutScreen() : null}
        {tab === "timer" ? timerScreen() : null}
        {tab === "videos" ? videosScreen() : null}
        {tab === "library" ? libraryScreen() : null}
        {tab === "progress" ? progressScreen() : null}
        {tab === "photos" ? photosScreen() : null}
        {tab === "plan" ? planScreen() : null}
      </div>
      {runPhase === "run" ? null : (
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
                  if (x[0] === "workout") setWkView("overview");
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
      )}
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
                  {row("Seconds per move", String(w.workSec) + "s", () => setDayCfg({ workSec: Math.max(10, w.workSec - 5) }), () => setDayCfg({ workSec: Math.min(120, w.workSec + 5) }))}
                  {row("Rest between rounds", String(w.restSec) + "s", () => setDayCfg({ restSec: Math.max(0, w.restSec - 5) }), () => setDayCfg({ restSec: Math.min(180, w.restSec + 5) }))}
                  {hasPractice
                    ? row("Practice block", String(Math.round(practiceSec / 60)) + " min", () => setDayCfg({ practiceMin: Math.max(1, Math.round(practiceSec / 60) - 1) }), () => setDayCfg({ practiceMin: Math.min(15, Math.round(practiceSec / 60) + 1) }))
                    : null}
                </div>
              );
            })()}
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
            <button onClick={resetDayCfg} style={{ ...SMALL_BTN, alignSelf: "center", border: "none", cursor: "pointer", background: "transparent", color: theme.text.secondary }}>
              Reset this day
            </button>
              </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {guideSheet ? (
        <div
          className="kb-guide"
          role="dialog"
          aria-modal="true"
          aria-label={guideSheet === "weights" ? "Set the weight you used" : "Next attempt recommendation"}
          onClick={closeGuideSheet}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            background: "rgba(3, 6, 10, 0.72)",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            boxSizing: "border-box",
            padding: "12px 12px calc(12px + env(safe-area-inset-bottom)) 12px",
          } as CSSProperties}
        >
          <div
            onClick={(e: any) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 520,
              maxHeight: "min(88vh, 760px)",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
              background: "#1A222C",
              borderRadius: 28,
              boxShadow: "0 -8px 40px rgba(0,0,0,0.55)",
              padding: "18px 18px 20px",
              boxSizing: "border-box",
              color: "#F3F6FA",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: "28px" }}>
                  {"AMRAP · " + String(w.minutes) + " mins"}
                </div>
                {guideSheet === "rounds" ? (
                  <div style={{ fontSize: 15, fontWeight: 600, color: "#B7C2D0", marginTop: 4 }}>Next attempt recommendation</div>
                ) : null}
              </div>
              <button
                onClick={closeGuideSheet}
                aria-label="Close"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                  flex: "0 0 auto",
                  background: "#2F3A47",
                  color: "#F3F6FA",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></g></svg>
              </button>
            </div>

            {guideSheet === "weights" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ fontSize: 17, fontWeight: 600, color: "#F3F6FA" }}>Set the weight you used.</div>
                <div style={{ alignSelf: "flex-start", display: "flex", background: "#2F3A47", borderRadius: 12, padding: 3 }}>
                  {(["kg", "lb"] as ("kg" | "lb")[]).map((u: "kg" | "lb") => (
                    <button
                      key={u}
                      onClick={() => setSheetUnit(u)}
                      style={{
                        height: 32,
                        padding: "0 16px",
                        borderRadius: 9,
                        border: "none",
                        cursor: "pointer",
                        fontSize: 14,
                        fontWeight: 700,
                        background: sheetUnit === u ? "#22D3EE" : "transparent",
                        color: sheetUnit === u ? "#04121A" : "#B7C2D0",
                      }}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {w.moves.map((m: Move) => {
                    const kg = sheetWeights[m.name] !== undefined ? sheetWeights[m.name] : bellKg;
                    const shown = kgToDisplay(kg, sheetUnit);
                    const step = sheetUnit === "lb" ? 5 : 2;
                    return (
                      <div key={m.name} style={{ display: "flex", alignItems: "center", gap: 12, background: "#222B36", borderRadius: 18, padding: "12px 14px" }}>
                        <div style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 700 }}>{shortMove(m.name)}</div>
                        <button
                          onClick={() => setSheetWeights({ ...sheetWeights, [m.name]: Math.max(2, displayToKg(shown - step, sheetUnit)) })}
                          aria-label={"Less weight for " + m.name}
                          style={{ width: 40, height: 40, borderRadius: 20, border: "none", cursor: "pointer", fontSize: 22, padding: 0, background: "#2F3A47", color: "#F3F6FA" }}
                        >
                          {"\u2212"}
                        </button>
                        <div style={{ minWidth: 72, textAlign: "center", fontSize: 18, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                          {String(shown) + " " + sheetUnit}
                        </div>
                        <button
                          onClick={() => setSheetWeights({ ...sheetWeights, [m.name]: Math.min(60, displayToKg(shown + step, sheetUnit)) })}
                          aria-label={"More weight for " + m.name}
                          style={{ width: 40, height: 40, borderRadius: 20, border: "none", cursor: "pointer", fontSize: 22, padding: 0, background: "#2F3A47", color: "#F3F6FA" }}
                        >
                          +
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Notes</div>
                  <div style={{ fontSize: 13, color: "#98A5B5", marginBottom: 8, lineHeight: "18px" }}>
                    Add anything you want to remember about this part.
                  </div>
                  <textarea
                    value={sheetNotes}
                    onChange={(e: any) => setSheetNotes(e.target.value)}
                    rows={3}
                    placeholder="Optional"
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      borderRadius: 14,
                      border: "1px solid #3A4655",
                      background: "#12151A",
                      color: "#F3F6FA",
                      padding: 12,
                      fontSize: 15,
                      fontFamily: "inherit",
                      resize: "vertical",
                    }}
                  />
                </div>
                <button
                  onClick={continueWeights}
                  style={{
                    width: "100%",
                    height: 54,
                    borderRadius: 27,
                    border: "none",
                    cursor: "pointer",
                    background: "#F3F6FA",
                    color: "#04121A",
                    fontSize: 17,
                    fontWeight: 700,
                    marginTop: 4,
                  }}
                >
                  Continue
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ fontSize: 14, color: "#98A5B5" }}>Based on your result for this segment.</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, background: "#222B36", borderRadius: 20, padding: "18px 14px" }}>
                  <button
                    onClick={() => setSheetRounds(Math.max(0, sheetRounds - 1))}
                    aria-label="Fewer rounds"
                    style={{ width: 48, height: 48, borderRadius: 24, border: "none", cursor: "pointer", fontSize: 26, padding: 0, background: "#2F3A47", color: "#F3F6FA" }}
                  >
                    {"\u2212"}
                  </button>
                  <div style={{ textAlign: "center", minWidth: 110 }}>
                    <div style={{ fontSize: 40, fontWeight: 800, lineHeight: "44px", fontVariantNumeric: "tabular-nums" }}>{String(sheetRounds)}</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#B7C2D0" }}>Rounds</div>
                  </div>
                  <button
                    onClick={() => setSheetRounds(Math.min(40, sheetRounds + 1))}
                    aria-label="More rounds"
                    style={{ width: 48, height: 48, borderRadius: 24, border: "none", cursor: "pointer", fontSize: 26, padding: 0, background: "#2F3A47", color: "#F3F6FA" }}
                  >
                    +
                  </button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={{ background: "#222B36", borderRadius: 16, padding: "14px 14px 12px" }}>
                    <div style={{ fontSize: 13, color: "#98A5B5", fontWeight: 600 }}>Target</div>
                    <div style={{ fontSize: 26, fontWeight: 800, color: "#22D3EE", marginTop: 4 }}>{String(mainRounds)}</div>
                    <div style={{ fontSize: 12, color: "#98A5B5" }}>rounds</div>
                  </div>
                  <div style={{ background: "#222B36", borderRadius: 16, padding: "14px 14px 12px" }}>
                    <div style={{ fontSize: 13, color: "#98A5B5", fontWeight: 600 }}>Actual</div>
                    <div style={{ fontSize: 26, fontWeight: 800, color: "#F3F6FA", marginTop: 4 }}>{String(sheetRounds)}</div>
                    <div style={{ fontSize: 12, color: "#98A5B5" }}>rounds</div>
                  </div>
                </div>
                <button
                  onClick={() => setSheetTopReps(!sheetTopReps)}
                  aria-pressed={sheetTopReps}
                  style={{ display: "flex", alignItems: "flex-start", gap: 10, width: "100%", textAlign: "left", background: "#222B36", border: "none", borderRadius: 16, padding: 14, cursor: "pointer", color: "#F3F6FA" }}
                >
                  <span style={{ width: 22, height: 22, borderRadius: 6, flex: "0 0 22px", marginTop: 1, background: sheetTopReps ? "#22D3EE" : "transparent", border: "2px solid #22D3EE", color: "#04121A", fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{sheetTopReps ? "\u2713" : ""}</span>
                  <span>
                    <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>I hit the top reps</span>
                    <span style={{ display: "block", fontSize: 13, lineHeight: "18px", color: "#98A5B5", marginTop: 2 }}>Every move reached the reps or seconds written for it. Two sessions like that, at the same kilograms, mean you are ready for +4 kg.</span>
                  </span>
                </button>
                <div style={{ background: "#222B36", borderRadius: 16, padding: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#22D3EE", marginBottom: 6 }}>Recommendation</div>
                  <div style={{ fontSize: 14, lineHeight: "20px", color: "#B7C2D0" }}>
                    {(() => {
                      const filled: Record<string, number> = Object.keys(sheetWeights).length > 0 ? { ...sheetWeights } : { ...weights };
                      if (Object.keys(filled).length === 0) w.moves.forEach((m: Move) => { filled[m.name] = bellKg; });
                      const prior: ProgSession[] = sessionLogs.filter((s: SessionLog) => s.date !== todayStr || s.day !== day);
                      const status = progressionStatus([{ rounds: sheetRounds, target: mainRounds, weights: filled, topReps: sheetTopReps && sheetRounds >= mainRounds }, ...prior], bellKg);
                      if (sheetRounds < mainRounds) return "Keep " + String(bellKg) + " kg. Finish every round at the top reps before you add weight. The step up is 4 kg, for example 8 kg to 12 kg to 16 kg.";
                      if (!sheetTopReps) return "Rounds are done, but the top reps were not. Stay at " + String(bellKg) + " kg and make the reps smooth next time.";
                      if (status.ready) return "Two sessions in a row at " + String(bellKg) + " kg with every round at the top reps. You are ready for " + String(status.nextKg) + " kg.";
                      return "Nice work at " + String(bellKg) + " kg. Do this once more, all rounds at the top reps, and the app will tell you to move up 4 kg.";
                    })()}
                  </div>
                </div>
                <button
                  onClick={continueRounds}
                  style={{
                    width: "100%",
                    height: 54,
                    borderRadius: 27,
                    border: "none",
                    cursor: "pointer",
                    background: "#F3F6FA",
                    color: "#04121A",
                    fontSize: 17,
                    fontWeight: 700,
                    marginTop: 4,
                  }}
                >
                  Continue
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
