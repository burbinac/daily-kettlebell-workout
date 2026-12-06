// 7-day 4×5-minute AMRAP plan (HANDOFF.md §3). Data and session rules only, no UI.
// Day 1 is built first; Days 2–7 wait on product decisions (new moves, tracks).

export const BLOCK_SEC = 300;
export const CHANGEOVER_SEC = 30;
export const SWITCH_SEC = 3;
export const AMRAP_LOG_KEY = "kettlebell-amrap-log-v1";

// One thing to do: a rep move (tap Done) or a timed move. sides = 2 means "each side / each way".
export interface Step {
  name: string;
  label: string;
  reps: number;
  secs: number;
  sides: 1 | 2;
  switchLabel: string;
}

export type CircuitId = "A" | "B";

export interface PlanDay {
  id: number;
  weekday: string;
  title: string;
  focus: string;
  startKg: number;
  targetRounds: number;
  circuits: Record<CircuitId, Step[]>;
  blocks: CircuitId[];
}

function reps(name: string, n: number, label: string): Step {
  return { name, label, reps: n, secs: 0, sides: 1, switchLabel: "" };
}

function timedEachSide(name: string, secs: number, label: string): Step {
  return { name, label, reps: 0, secs, sides: 2, switchLabel: "Switch sides" };
}

export const DAY_1: PlanDay = {
  id: 1,
  weekday: "Mon",
  title: "Hinge & Legs",
  focus: "Glutes, hamstrings, quads, trunk",
  startKg: 8,
  targetRounds: 3,
  circuits: {
    A: [
      reps("Kettlebell deadlift", 8, "8 kettlebell deadlifts"),
      reps("Goblet squat", 8, "8 goblet squats"),
      reps("Kettlebell hip bridge", 10, "10 kettlebell hip bridges"),
    ],
    B: [
      reps("Two-hand swing", 10, "10 two-hand swings"),
      reps("Goblet squat", 5, "5 goblet squats"),
      timedEachSide("Suitcase march", 15, "Suitcase march, 15 s each side"),
    ],
  },
  blocks: ["A", "B", "A", "B"],
};

// Turns a warm-up or cool-down row like ["Hamstring stretch", "30 sec each leg"] into a Step.
export function stepFromRow(row: string[]): Step {
  const [name, amount] = row;
  const secs = /(\d+)\s*sec/i.exec(amount);
  const count = /(\d+)/.exec(amount);
  const eachWay = /each way/i.test(amount);
  const sides: 1 | 2 = /each (side|leg|way)/i.test(amount) ? 2 : 1;
  return {
    name,
    label: name + ", " + amount,
    reps: secs ? 0 : count ? Number(count[1]) : 0,
    secs: secs ? Number(secs[1]) : 0,
    sides,
    switchLabel: sides === 2 ? (eachWay ? "Switch direction" : "Switch sides") : "",
  };
}

// Where you are inside one 5-minute block.
export interface BlockPos {
  moveIdx: number;
  side: 0 | 1;
  rounds: number;
  partialReps: number;
}

export const BLOCK_START: BlockPos = { moveIdx: 0, side: 0, rounds: 0, partialReps: 0 };

export interface Advance {
  pos: BlockPos;
  switchSides: boolean;
  roundDone: boolean;
}

// Finishing the current move (or the first side of it). Rounds only count when the whole circuit is done.
export function completeStep(circuit: Step[], pos: BlockPos): Advance {
  const step = circuit[pos.moveIdx];
  if (step.sides === 2 && pos.side === 0) {
    return { pos: { ...pos, side: 1 }, switchSides: true, roundDone: false };
  }
  const next = pos.moveIdx + 1;
  if (next >= circuit.length) {
    return { pos: { moveIdx: 0, side: 0, rounds: pos.rounds + 1, partialReps: 0 }, switchSides: false, roundDone: true };
  }
  return { pos: { moveIdx: next, side: 0, rounds: pos.rounds, partialReps: pos.partialReps + step.reps * step.sides }, switchSides: false, roundDone: false };
}

// Seconds left in a block, from wall-clock time so a sleeping phone never drifts.
export function secondsLeft(startedAt: number, pausedMs: number, now: number, total: number): number {
  return Math.max(0, total - (now - startedAt - pausedMs) / 1000);
}

export type Effort = "easy" | "right" | "hard";

export interface AmrapBlockLog {
  circuit: CircuitId;
  rounds: number;
  extraReps: number;
  kg: number;
  form: number | null;
}

export interface AmrapLog {
  date: string;
  dayId: number;
  blocks: AmrapBlockLog[];
  effort: Effort | null;
}

function isBlockLog(b: unknown): b is AmrapBlockLog {
  if (!b || typeof b !== "object") return false;
  const x = b as Record<string, unknown>;
  return (x.circuit === "A" || x.circuit === "B") && typeof x.rounds === "number" && typeof x.extraReps === "number" && typeof x.kg === "number" && (x.form === null || typeof x.form === "number");
}

export function parseAmrapLogs(raw: unknown): AmrapLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e: unknown): e is AmrapLog => {
    if (!e || typeof e !== "object") return false;
    const x = e as Record<string, unknown>;
    return typeof x.date === "string" && typeof x.dayId === "number" && Array.isArray(x.blocks) && x.blocks.every(isBlockLog);
  });
}

export function loadAmrapLogs(): AmrapLog[] {
  try {
    return parseAmrapLogs(JSON.parse(localStorage.getItem(AMRAP_LOG_KEY) || "[]"));
  } catch {
    return [];
  }
}

// Newest first, one entry per day and plan day: logging the same day twice replaces it.
export function addAmrapLog(list: AmrapLog[], entry: AmrapLog): AmrapLog[] {
  return [entry, ...list.filter((e) => e.date !== entry.date || e.dayId !== entry.dayId)];
}

export function saveAmrapLogs(list: AmrapLog[]): boolean {
  try {
    localStorage.setItem(AMRAP_LOG_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// Said when a round is finished, in turn, so the trainer does not repeat herself.
const ROUND_PRAISE = ["Nice work", "Good job", "Strong round", "Looking strong", "Keep that pace", "You've got this"];

export function roundDoneLine(rounds: number): string {
  return "Round " + String(rounds) + " done. " + ROUND_PRAISE[(rounds - 1) % ROUND_PRAISE.length];
}

// How a block opens. The last one asks for everything instead of naming the time.
export function blockOpenLine(day: PlanDay, blockIdx: number): string {
  const circuit = day.blocks[blockIdx];
  const push = blockIdx === day.blocks.length - 1 ? "Last block, give it everything" : "Five minutes";
  return "Block " + String(blockIdx + 1) + ". Circuit " + circuit + ". " + push + ". " + day.circuits[circuit][0].label;
}

// The trainer's call as the block clock passes halfway, one minute and ten seconds. Empty in between.
const CLOCK_CUES: [number, string][] = [
  [BLOCK_SEC / 2, "Halfway. Keep moving"],
  [60, "One minute left"],
  [10, "Ten seconds, finish strong"],
];

export function clockCue(leftBefore: number, leftNow: number): string {
  const hit = CLOCK_CUES.find(([at]) => leftBefore > at && leftNow <= at && leftNow > 0);
  return hit ? hit[1] : "";
}

// The bell to suggest: the last one logged for this plan day, else the day's start load.
export function suggestedKg(day: PlanDay, logs: AmrapLog[]): number {
  const last = logs.find((e) => e.dayId === day.id && e.blocks.length > 0);
  return last ? last.blocks[0].kg : day.startKg;
}

export const KG_CHOICES = [4, 8, 12, 16];

// A 20-minute AMRAP day built from rows like ["Halo", "5 each way"]. Every move has a coach clip.
function amrapDay(id: number, weekday: string, title: string, focus: string, a: string[][], b: string[][], startKg = 8): PlanDay {
  return { id, weekday, title, focus, startKg, targetRounds: 3, circuits: { A: a.map(stepFromRow), B: b.map(stepFromRow) }, blocks: ["A", "B", "A", "B"] };
}

export type Level = "beginner" | "intermediate" | "advanced";

export const LEVELS: { id: Level; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

export const LEVEL_KEY = "kettlebell-level-v1";

// Seven workouts per level, Monday to Sunday. Ids never overlap, so a logged workout keeps its level:
// beginner 1-7, intermediate 11-17, advanced 21-27.
export const LEVEL_DAYS: Record<Level, PlanDay[]> = {
  beginner: [
    DAY_1,
    amrapDay(2, "Tue", "Push & Core", "Shoulders, chest, trunk",
      [["Overhead press", "5 reps each side"], ["Halo", "5 each way"], ["Plank pull-through", "4 reps each side"]],
      [["Two-hand swing", "10 reps"], ["Goblet squat", "6 reps"], ["Kettlebell hip bridge", "10 reps"]]),
    amrapDay(3, "Wed", "Pull & Carry", "Back, grip, trunk",
      [["Deadlift to row", "6 reps each side"], ["Kettlebell deadlift", "8 reps"], ["Suitcase march", "15 sec each side"]],
      [["Two-hand swing", "10 reps"], ["Plank pull-through", "4 reps each side"], ["Kettlebell hip bridge", "10 reps"]]),
    amrapDay(4, "Thu", "Mobility flow", "Hips, shoulders, easy pace",
      [["Halo", "5 each way"], ["Goblet squat", "6 reps"], ["Kettlebell hip bridge", "10 reps"]],
      [["Kettlebell deadlift", "8 reps"], ["Around the world", "5 each way"], ["Suitcase march", "15 sec each side"]]),
    amrapDay(5, "Fri", "Full-body fundamentals", "Every main move",
      [["Two-hand swing", "10 reps"], ["Goblet squat", "6 reps"], ["Overhead press", "4 reps each side"]],
      [["Kettlebell deadlift", "8 reps"], ["Deadlift to row", "5 reps each side"], ["Suitcase march", "15 sec each side"]]),
    amrapDay(6, "Sat", "Squat & Core", "Quads, glutes, trunk",
      [["Goblet squat", "8 reps"], ["Plank pull-through", "4 reps each side"], ["Around the world", "5 each way"]],
      [["Goblet squat", "5 reps"], ["Halo", "5 each way"], ["Kettlebell hip bridge", "12 reps"]]),
    amrapDay(7, "Sun", "Easy reset", "Light, loosen up",
      [["Kettlebell deadlift", "8 reps"], ["Halo", "5 each way"], ["Around the world", "5 each way"]],
      [["Goblet squat", "6 reps"], ["Kettlebell hip bridge", "10 reps"], ["Suitcase march", "15 sec each side"]]),
  ],
  intermediate: [
    amrapDay(11, "Mon", "Hinge & Legs", "Glutes, hamstrings, quads, trunk",
      [["One-arm swing", "8 reps each side"], ["Racked squat", "5 reps each side"], ["Kettlebell hip bridge", "12 reps"]],
      [["Kettlebell deadlift", "8 reps"], ["Goblet reverse lunge", "5 reps each side"], ["Suitcase march", "15 sec each side"]], 12),
    amrapDay(12, "Tue", "Push & Core", "Shoulders, chest, trunk",
      [["Push press", "5 reps each side"], ["Halo", "5 each way"], ["Plank pull-through", "4 reps each side"]],
      [["Kettlebell clean", "5 reps each side"], ["Goblet squat", "8 reps"], ["Around the world", "5 each way"]], 12),
    amrapDay(13, "Wed", "Pull & Carry", "Back, grip, trunk",
      [["Single-arm row", "8 reps each side"], ["One-arm swing", "8 reps each side"], ["Suitcase march", "15 sec each side"]],
      [["Kettlebell clean", "5 reps each side"], ["Deadlift to row", "6 reps each side"], ["Plank pull-through", "4 reps each side"]], 12),
    amrapDay(14, "Thu", "Mobility flow", "Hips, shoulders, easy pace",
      [["Halo", "5 each way"], ["Goblet reverse lunge", "5 reps each side"], ["Around the world", "5 each way"]],
      [["Kettlebell deadlift", "8 reps"], ["Racked squat", "5 reps each side"], ["Kettlebell hip bridge", "12 reps"]], 12),
    amrapDay(15, "Fri", "Full-body fundamentals", "Every main move",
      [["Kettlebell clean", "5 reps each side"], ["Racked squat", "5 reps each side"], ["Push press", "5 reps each side"]],
      [["One-arm swing", "8 reps each side"], ["Single-arm row", "8 reps each side"], ["Goblet reverse lunge", "5 reps each side"]], 12),
    amrapDay(16, "Sat", "Squat & Core", "Quads, glutes, trunk",
      [["Racked squat", "5 reps each side"], ["Plank pull-through", "4 reps each side"], ["Around the world", "5 each way"]],
      [["Goblet reverse lunge", "5 reps each side"], ["Goblet squat", "8 reps"], ["Halo", "5 each way"]], 12),
    amrapDay(17, "Sun", "Easy reset", "Light, loosen up",
      [["Kettlebell deadlift", "8 reps"], ["Halo", "5 each way"], ["Around the world", "5 each way"]],
      [["Goblet squat", "8 reps"], ["Single-arm row", "8 reps each side"], ["Suitcase march", "15 sec each side"]], 12),
  ],
  advanced: [
    amrapDay(21, "Mon", "Hinge & Legs", "Glutes, hamstrings, quads, trunk",
      [["Kettlebell snatch", "5 reps each side"], ["Racked squat", "5 reps each side"], ["Single-leg deadlift", "5 reps each side"]],
      [["One-arm swing", "8 reps each side"], ["Thruster", "5 reps each side"], ["Suitcase march", "15 sec each side"]], 16),
    amrapDay(22, "Tue", "Push & Core", "Shoulders, chest, trunk",
      [["Clean and press", "4 reps each side"], ["Windmill", "4 reps each side"], ["Plank pull-through", "4 reps each side"]],
      [["Push press", "5 reps each side"], ["Thruster", "5 reps each side"], ["Around the world", "5 each way"]], 16),
    amrapDay(23, "Wed", "Pull & Carry", "Back, grip, trunk",
      [["Kettlebell snatch", "5 reps each side"], ["Single-arm row", "8 reps each side"], ["Suitcase march", "15 sec each side"]],
      [["Kettlebell clean", "5 reps each side"], ["Single-leg deadlift", "5 reps each side"], ["Plank pull-through", "4 reps each side"]], 16),
    amrapDay(24, "Thu", "Mobility flow", "Hips, shoulders, easy pace",
      [["Turkish get-up", "1 rep each side"], ["Halo", "5 each way"], ["Windmill", "4 reps each side"]],
      [["Single-leg deadlift", "5 reps each side"], ["Goblet reverse lunge", "5 reps each side"], ["Around the world", "5 each way"]], 16),
    amrapDay(25, "Fri", "Full-body fundamentals", "Every main move",
      [["Clean and press", "4 reps each side"], ["Thruster", "5 reps each side"], ["One-arm swing", "8 reps each side"]],
      [["Kettlebell snatch", "5 reps each side"], ["Racked squat", "5 reps each side"], ["Single-arm row", "8 reps each side"]], 16),
    amrapDay(26, "Sat", "Squat & Core", "Quads, glutes, trunk",
      [["Thruster", "5 reps each side"], ["Windmill", "4 reps each side"], ["Goblet reverse lunge", "5 reps each side"]],
      [["Racked squat", "5 reps each side"], ["Turkish get-up", "1 rep each side"], ["Plank pull-through", "4 reps each side"]], 16),
    amrapDay(27, "Sun", "Easy reset", "Light, loosen up",
      [["Turkish get-up", "1 rep each side"], ["Halo", "5 each way"], ["Kettlebell deadlift", "8 reps"]],
      [["Windmill", "4 reps each side"], ["Goblet squat", "8 reps"], ["Around the world", "5 each way"]], 16),
  ],
};

// Every workout of every level, for looking a logged one up by id.
export const ALL_DAYS: PlanDay[] = LEVELS.flatMap((l) => LEVEL_DAYS[l.id]);

// Today's suggested workout at a level: Monday is the first, Sunday the seventh.
export function amrapDayFor(date: Date, level: Level = "beginner"): PlanDay {
  return LEVEL_DAYS[level][(date.getDay() + 6) % 7];
}

export function loadLevel(): Level {
  try {
    const v = localStorage.getItem(LEVEL_KEY);
    if (v === "intermediate" || v === "advanced") return v;
  } catch {
    // preference only
  }
  return "beginner";
}

export function saveLevel(level: Level) {
  try {
    localStorage.setItem(LEVEL_KEY, level);
  } catch {
    // preference only
  }
}

// The week at a glance (HANDOFF.md §3.2).
export const AMRAP_WEEK: string[][] = [
  ["Mon", "Day 1 · Hinge & Legs"],
  ["Tue", "Day 2 · Push & Core"],
  ["Wed", "Day 3 · Pull & Carry"],
  ["Thu", "Day 4 · Mobility flow"],
  ["Fri", "Day 5 · Full-body fundamentals"],
  ["Sat", "Day 6 · Squat & Core"],
  ["Sun", "Day 7 · Easy reset"],
];
