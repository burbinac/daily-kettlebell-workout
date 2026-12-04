import assert from "node:assert/strict";
import { BLOCK_SEC, BLOCK_START, DAY_1, addAmrapLog, completeStep, parseAmrapLogs, secondsLeft, stepFromRow, suggestedKg } from "./amrap";
import type { AmrapLog, BlockPos } from "./amrap";

// Day 1 matches the SOP: A-B-A-B, exact doses, 8 kg start, 3-round target.
assert.deepEqual(DAY_1.blocks, ["A", "B", "A", "B"]);
assert.deepEqual(DAY_1.circuits.A.map((s) => [s.name, s.reps]), [["Kettlebell deadlift", 8], ["Goblet squat", 8], ["Hip bridge", 10]]);
assert.deepEqual(DAY_1.circuits.B.map((s) => [s.name, s.reps, s.secs, s.sides]), [["Two-hand swing", 10, 0, 1], ["Goblet squat", 5, 0, 1], ["Suitcase carry", 0, 15, 2]]);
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

console.log("amrap checks ok");
