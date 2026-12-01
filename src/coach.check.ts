import assert from "node:assert/strict";
import { canonicalMove, coachDemo, coachIntro } from "./coach";

assert.equal(canonicalMove("Two-hand swing"), "Two-hand swing");
assert.equal(canonicalMove("Swing practice"), "Two-hand swing");
assert.equal(canonicalMove("Easy swings"), "Two-hand swing");
assert.equal(canonicalMove("Goblet squat"), "Goblet squat");

const female = coachDemo("female", "Two-hand swing");
const male = coachDemo("male", "Easy swings");
assert.ok(female && female.src.indexOf("female-two-hand-swing.mp4") >= 0);
assert.ok(female && female.poster.indexOf("female-two-hand-swing.jpg") >= 0);
assert.ok(male && male.src.indexOf("male-two-hand-swing.mp4") >= 0);
assert.equal(coachDemo("female", "Goblet squat"), null);
assert.equal(coachDemo("male", "Hip bridge"), null);
assert.ok(coachIntro("female"));
assert.equal(coachIntro("male"), null);

console.log("coach checks ok");
