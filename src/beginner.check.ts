import assert from "node:assert/strict";
import { CUE_NAMES, cueSpeech, formCueFor, progressionStatus, sessionBell, sessionQualifies, stepBell } from "./beginner";

const names = [
  "Two-hand swing",
  "Goblet squat",
  "Suitcase carry",
  "Overhead press",
  "Kettlebell deadlift",
  "Deadlift to row",
  "Plank pull-through",
  "Hip bridge",
  "Halo",
  "Arm circles",
  "Bodyweight squat",
  "Hip hinge, no weight",
  "Hamstring stretch",
  "Hip flexor stretch",
  "Chest and shoulder stretch",
];

names.forEach((name) => {
  const cue = formCueFor(name);
  assert.ok(cue, name);
  assert.ok(cue.setup.length > 10, name + " setup");
  assert.ok(cue.do.length > 10, name + " do");
  assert.ok(cue.avoid.length > 10, name + " avoid");
  assert.equal(CUE_NAMES.indexOf(name) >= 0, true);
});

assert.equal(formCueFor("Hip hinge drill")?.setup, formCueFor("Hip hinge, no weight")?.setup);
assert.equal(formCueFor("Easy swings")?.do, formCueFor("Two-hand swing")?.do);
assert.match(cueSpeech("Goblet squat"), /Next, Goblet squat/);
assert.match(cueSpeech("Goblet squat"), /Setup/);
assert.match(cueSpeech("Goblet squat"), /Avoid/);

const full = (kg: number, rounds = 4, target = 4, topReps?: boolean) => ({
  rounds,
  target,
  weights: { "Two-hand swing": kg, "Goblet squat": kg },
  topReps,
});

assert.equal(sessionBell({ "Two-hand swing": 8, "Goblet squat": 8 }), 8);
assert.equal(sessionBell({ "Two-hand swing": 16.2 }), 16);
assert.equal(sessionBell({}), null);

assert.equal(sessionQualifies(full(8), 8), true);
assert.equal(sessionQualifies(full(8, 3, 4), 8), false);
assert.equal(sessionQualifies(full(8, 4, 4, false), 8), false);
assert.equal(sessionQualifies(full(12), 8), false);

const ready = progressionStatus([full(8), full(8), full(8, 2, 4)], 8);
assert.equal(ready.ready, true);
assert.equal(ready.streak, 2);
assert.equal(ready.nextKg, 12);

const one = progressionStatus([full(8)], 8);
assert.equal(one.ready, false);
assert.equal(one.streak, 1);

const broken = progressionStatus([full(8), full(8, 1, 4), full(8)], 8);
assert.equal(broken.ready, false);
assert.equal(broken.streak, 1);

const heavier = progressionStatus([full(12), full(12)], 8);
assert.equal(heavier.ready, false);
assert.equal(heavier.streak, 0);

assert.equal(stepBell(8, 1), 12);
assert.equal(stepBell(8, -1), 4);
assert.equal(stepBell(4, -1), 4);
assert.equal(stepBell(32, 1), 32);

console.log("beginner checks ok");
