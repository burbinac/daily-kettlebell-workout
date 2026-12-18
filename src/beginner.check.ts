import assert from "node:assert/strict";
import { CUE_NAMES, formCueFor } from "./beginner";

const names = [
  "Two-hand swing",
  "Goblet squat",
  "Suitcase carry",
  "Suitcase march",
  "Overhead press",
  "Kettlebell deadlift",
  "Deadlift to row",
  "Plank pull-through",
  "Hip bridge",
  "Kettlebell hip bridge",
  "Around the world",
  "Halo",
  "Arm circles",
  "Bodyweight squat",
  "Hip hinge, no weight",
  "Hamstring stretch",
  "Hip flexor stretch",
  "Chest and shoulder stretch",
  "One-arm swing",
  "Kettlebell clean",
  "Racked squat",
  "Single-arm row",
  "Push press",
  "Goblet reverse lunge",
  "Kettlebell snatch",
  "Turkish get-up",
  "Clean and press",
  "Windmill",
  "Thruster",
  "Single-leg deadlift",
  "Floor press",
  "Dead bug",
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

console.log("beginner checks ok");
