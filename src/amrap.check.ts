import assert from "node:assert/strict";
import { ALL_DAYS, LEVEL_DAYS, amrapWeek, BLOCK_SEC, BLOCK_START, DAY_1, addAmrapLog, amrapDayFor, blockOpenLine, clockCue, completeStep, parseAmrapLogs, roundDoneLine, secondsLeft, stepFromRow, suggestedKg } from "./amrap";
import { coachDemo, parseTiming } from "./coach";
import { formCueFor } from "./beginner";
import { readFileSync } from "node:fs";
import type { AmrapLog, BlockPos } from "./amrap";

// Day 1 matches the SOP: A-B-A-B, exact doses, 8 kg start, 3-round target.
assert.deepEqual(DAY_1.blocks, ["A", "B", "A", "B"]);
assert.deepEqual(DAY_1.circuits.A.map((s) => [s.name, s.reps]), [["Kettlebell deadlift", 8], ["Goblet squat", 8], ["Kettlebell hip bridge", 10]]);
assert.deepEqual(DAY_1.circuits.B.map((s) => [s.name, s.reps, s.secs, s.sides]), [["Two-hand swing", 10, 0, 1], ["Goblet squat", 5, 0, 1], ["Suitcase march", 0, 15, 2]]);
assert.equal(DAY_1.startKg, 8);
assert.equal(DAY_1.targetRounds, 3);

// A round counts only when the whole circuit is done; partial reps carry the leftover moves.
const a = DAY_1.circuits.A;
let pos: BlockPos = BLOCK_START;
pos = completeStep(a, pos).pos;
assert.deepEqual(pos, { moveIdx: 1, side: 0, rounds: 0, partialReps: 8 });
pos = completeStep(a, pos).pos;
assert.equal(pos.partialReps, 16);
const lap = completeStep(a, pos);
assert.equal(lap.roundDone, true);
assert.deepEqual(lap.pos, { moveIdx: 0, side: 0, rounds: 1, partialReps: 0 });

// Each-side carry: Left, a side switch, then Right before the round closes.
const b = DAY_1.circuits.B;
let pb: BlockPos = { moveIdx: 2, side: 0, rounds: 2, partialReps: 15 };
const left = completeStep(b, pb);
assert.equal(left.switchSides, true);
assert.equal(left.roundDone, false);
assert.deepEqual(left.pos, { moveIdx: 2, side: 1, rounds: 2, partialReps: 15 });
pb = completeStep(b, left.pos).pos;
assert.deepEqual(pb, { moveIdx: 0, side: 0, rounds: 3, partialReps: 0 });

// The block clock runs on wall time and pauses subtract.
assert.equal(secondsLeft(1000, 0, 1000, BLOCK_SEC), 300);
assert.equal(secondsLeft(1000, 0, 61000, BLOCK_SEC), 240);
assert.equal(secondsLeft(1000, 10000, 61000, BLOCK_SEC), 250);
assert.equal(secondsLeft(0, 0, 400000, BLOCK_SEC), 0);

// Warm-up and cool-down rows.
assert.deepEqual(stepFromRow(["Hamstring stretch", "30 sec each leg"]), { name: "Hamstring stretch", label: "Hamstring stretch, 30 sec each leg", reps: 0, secs: 30, sides: 2, switchLabel: "Switch sides" });
assert.equal(stepFromRow(["Arm circles", "10 each way"]).switchLabel, "Switch direction");
assert.deepEqual([stepFromRow(["Hip bridges", "10 reps"]).reps, stepFromRow(["Hip bridges", "10 reps"]).sides], [10, 1]);
assert.equal(stepFromRow(["Chest and shoulder stretch", "30 sec"]).sides, 1);

// Logs: bad rows are dropped, same day replaces, the bell follows the last Day 1 log.
const entry: AmrapLog = { date: "2026-12-07", dayId: 1, blocks: [{ circuit: "A", rounds: 3, extraReps: 4, kg: 12, form: 8 }], effort: "right" };
assert.deepEqual(parseAmrapLogs([entry, { date: 1 }, null]), [entry]);
assert.deepEqual(parseAmrapLogs("nope"), []);
const redo: AmrapLog = { ...entry, effort: "hard" };
assert.deepEqual(addAmrapLog([entry], redo), [redo]);
assert.equal(suggestedKg(DAY_1, []), 8);
assert.equal(suggestedKg(DAY_1, [entry]), 12);

// Seven workouts per level, one per weekday, each 4 blocks of 5 minutes: 20 minutes of work.
assert.deepEqual(LEVEL_DAYS.beginner.map((d) => d.id), [1, 2, 3, 4, 5, 6, 7]);
assert.deepEqual(LEVEL_DAYS.intermediate.map((d) => d.id), [11, 12, 13, 14, 15, 16, 17]);
assert.deepEqual(LEVEL_DAYS.advanced.map((d) => d.id), [21, 22, 23, 24, 25, 26, 27]);
assert.deepEqual(LEVEL_DAYS.intermediate.map((d) => d.weekday), LEVEL_DAYS.beginner.map((d) => d.weekday));
assert.deepEqual(LEVEL_DAYS.advanced.map((d) => d.weekday), LEVEL_DAYS.beginner.map((d) => d.weekday));
for (const d of ALL_DAYS) assert.equal(d.blocks.length * BLOCK_SEC, 20 * 60);
assert.equal(amrapDayFor(new Date(2026, 11, 4), "advanced").id, 25);
assert.deepEqual([LEVEL_DAYS.beginner[0].startKg, LEVEL_DAYS.intermediate[0].startKg, LEVEL_DAYS.advanced[0].startKg], [8, 12, 16]);
assert.equal(amrapDayFor(new Date(2026, 11, 4)).weekday, "Fri");
assert.equal(amrapDayFor(new Date(2026, 11, 6)).weekday, "Sun");

// Every move in every workout has its spoken line in voice/phrases.json and a form cue.
// Beginner moves all have a clip of Lía; intermediate and advanced moves are not filmed yet.
const timing = parseTiming(JSON.parse(readFileSync("src/coaches/timing.json", "utf8")));
const phrases = JSON.parse(readFileSync("voice/phrases.json", "utf8")) as Record<string, string>;
for (const d of ALL_DAYS) {
  for (const s of [...d.circuits.A, ...d.circuits.B]) {
    if (d.id <= 7) assert.ok(coachDemo("female", s.name, timing), "no clip for " + s.name);
    assert.ok(phrases[s.label.toLowerCase()], "no recording for " + s.label);
    assert.ok(formCueFor(s.name), "no form cue for " + s.name);
  }
}

// Beginner rotation leans on the upper body: Monday is the leg day; every other day has at most
// 2 leg moves and at least 2 shoulder, back or arm moves, so legs get days off.
const LEG_MOVES = ["Kettlebell deadlift", "Goblet squat", "Kettlebell hip bridge", "Two-hand swing"];
const UPPER_MOVES = ["Floor press", "Dead bug", "Overhead press", "Single-arm row", "Deadlift to row", "Plank pull-through", "Halo", "Around the world"];
for (const d of LEVEL_DAYS.beginner.slice(1)) {
  const names = [...d.circuits.A, ...d.circuits.B].map((s) => s.name);
  assert.ok(names.filter((n) => LEG_MOVES.includes(n)).length <= 2, d.title + " is leg-heavy");
  assert.ok(names.filter((n) => UPPER_MOVES.includes(n)).length >= 2, d.title + " has too little upper body");
}
assert.deepEqual(amrapWeek("beginner")[5], ["Sat", "Day 6 · Upper body & Core"]);
assert.deepEqual(amrapWeek("advanced")[5], ["Sat", "Day 6 · Squat & Core"]);

// Workouts are kettlebell-only: the no-bell moves stay in the warm-up and cool-down.
const NO_BELL = ["Hip bridge", "Bodyweight squat", "Arm circles", "Hip hinge, no weight", "Hamstring stretch", "Hip flexor stretch", "Chest and shoulder stretch"];
for (const d of ALL_DAYS) {
  for (const s of [...d.circuits.A, ...d.circuits.B]) assert.equal(NO_BELL.includes(s.name), false, d.title + " has " + s.name);
}

// The trainer's lines: praise changes each round, the last block gets its own push, and the clock calls come once.
assert.equal(roundDoneLine(1), "Round 1 done. Nice work");
assert.equal(roundDoneLine(2), "Round 2 done. Good job");
assert.equal(blockOpenLine(DAY_1, 0), "Block 1. Circuit A. Five minutes. 8 kettlebell deadlifts");
assert.equal(blockOpenLine(DAY_1, 3), "Block 4. Circuit B. Last block, give it everything. 10 two-hand swings");
assert.equal(clockCue(150.2, 150), "Halfway. Keep moving");
assert.equal(clockCue(150, 149.8), "");
assert.equal(clockCue(60.1, 59.9), "One minute left");
assert.equal(clockCue(10.1, 9.9), "Ten seconds, finish strong");
for (const line of ["Halfway", "Keep moving", "One minute left", "Ten seconds, finish strong", "Last block, give it everything", "Good job"]) {
  assert.ok(phrases[line.toLowerCase()], "no recording for " + line);
}

console.log("amrap checks ok");
