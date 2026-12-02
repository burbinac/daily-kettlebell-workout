import assert from "node:assert/strict";
import { canonicalMove, coachDemo, coachIntro, parseTiming } from "./coach";

assert.equal(canonicalMove("Two-hand swing"), "Two-hand swing");
assert.equal(canonicalMove("Swing practice"), "Two-hand swing");
assert.equal(canonicalMove("Easy swings"), "Two-hand swing");
assert.equal(canonicalMove("Goblet squat"), "Goblet squat");
assert.equal(canonicalMove("Hip bridges"), "Hip bridge");
assert.equal(canonicalMove("Goblet squat practice"), "Goblet squat");

// No timing.json yet: only the two swing clips that shipped before it play.
const none = {};
const female = coachDemo("female", "Two-hand swing", none);
const male = coachDemo("male", "Easy swings", none);
assert.ok(female && female.src.indexOf("female-two-hand-swing.mp4") >= 0);
assert.ok(female && female.poster.indexOf("female-two-hand-swing.jpg") >= 0);
assert.equal(female && female.timing, undefined);
assert.ok(male && male.src.indexOf("male-two-hand-swing.mp4") >= 0);
assert.equal(coachDemo("female", "Goblet squat", none), null);
assert.equal(coachDemo("male", "Hip bridge", none), null);

// A timing.json entry is all a new clip needs, and it carries its loop window.
const timing = parseTiming({
  "female-goblet-squat": { mode: "reps", loopStart: 0.1, loopEnd: 5, repPeaks: [3.2, 1.1], switchSidesHalfway: false },
  "female-suitcase-carry": { mode: "timed", loopStart: 0.08, loopEnd: 10, repPeaks: [], switchSidesHalfway: true },
  "female-halo": { mode: "reps", loopStart: 4, loopEnd: 2, repPeaks: [], switchSidesHalfway: false },
  "female-arm-circles": { mode: "laps", loopStart: 0, loopEnd: 2, repPeaks: [], switchSidesHalfway: false },
});
const squat = coachDemo("female", "Goblet squat practice", timing);
assert.ok(squat && squat.src.indexOf("female-goblet-squat.mp4") >= 0);
assert.deepEqual(squat && squat.timing && squat.timing.repPeaks, [1.1, 3.2]);
const carry = coachDemo("female", "Suitcase carry", timing);
assert.equal(carry && carry.timing && carry.timing.switchSidesHalfway, true);
assert.equal(coachDemo("male", "Goblet squat", timing), null);

// Broken entries are skipped without hiding the valid ones.
assert.equal(coachDemo("female", "Halo", timing), null);
assert.equal(coachDemo("female", "Arm circles", timing), null);
assert.deepEqual(parseTiming(null), {});
assert.deepEqual(parseTiming([1, 2]), {});

assert.deepEqual(coachIntro("female"), { src: "coaches/female-intro.mp4", poster: "coaches/female-intro.jpg" });
assert.deepEqual(coachIntro("male"), { src: "coaches/male-intro.mp4", poster: "coaches/male-intro.jpg" });

console.log("coach checks ok");
