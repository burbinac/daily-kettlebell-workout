import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NO_BELL_MOVES, PLAN_DAYS, planDay, planDayFor } from "./plan";
import { coachDemo, parseTiming } from "./coach";

const timing = parseTiming(JSON.parse(readFileSync("src/coaches/timing.json", "utf8")));

// Seven days in week order, Monday first.
assert.deepEqual(PLAN_DAYS.map((d) => d.id), [1, 2, 3, 4, 5, 6, 7]);
assert.deepEqual(PLAN_DAYS.map((d) => d.weekday), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);

for (const d of PLAN_DAYS) {
  assert.equal(d.moves.length, 6, "Day " + d.id + " has circuit A and circuit B, three moves each");
  for (const m of d.moves) {
    // A move without a coach clip would show no demo in the session.
    assert.ok(coachDemo("female", m.name, timing), "Day " + d.id + ": no coach clip for " + m.name);
    // The session reads the amount as a rep count or seconds; anything else would give the move no time.
    assert.match(m.amount, /^\d+ (reps|reps each side|each way|sec each (side|leg))$/, "Day " + d.id + ": " + m.name + " amount " + m.amount);
  }
}

// Every day logs the bell for at least one move, so the bell progression always has a weight to read.
for (const d of PLAN_DAYS) {
  assert.ok(d.moves.some((m) => NO_BELL_MOVES.indexOf(m.name) < 0), "Day " + d.id + " has no bell move");
}
// A misspelled name here would quietly log the bell for a move done without it.
for (const name of NO_BELL_MOVES) {
  assert.ok(coachDemo("female", name, timing), "NO_BELL_MOVES names an unknown move: " + name);
}

// Monday opens Day 1, Wednesday Day 3, Sunday Day 7.
assert.equal(planDayFor(new Date(2026, 11, 7)).id, 1);
assert.equal(planDayFor(new Date(2026, 11, 9)).id, 3);
assert.equal(planDayFor(new Date(2026, 11, 13)).id, 7);

// An unknown saved day falls back to Day 1 instead of breaking the screen.
assert.equal(planDay(4).title, "Mobility flow");
assert.equal(planDay(99).id, 1);

console.log("plan checks ok");
