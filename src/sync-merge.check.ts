import assert from "node:assert/strict";
import { DELETED_KEY, KEYS, decode, encode, hasData, idOf, merge, noteRemovals, parseDeleted } from "./sync-merge";

const LOG = "kettlebell-weight-log-v1";
const DAYS = "kettlebell-trained-days-v1";
const TIMES = "kettlebell-session-times-v1";
const AMRAP = "kettlebell-amrap-log-v1";
const TRACK = "kettlebell-track-v1";
const BELL = "kettlebell-bell-kg-v1";
const UNIT = "kettlebell-weight-unit-v1";

// Everything a new phone needs is mirrored; photos stay on the device.
[AMRAP, TRACK, BELL, UNIT].forEach((k) => assert.ok(KEYS.indexOf(k) >= 0, k));
assert.equal(KEYS.indexOf("kettlebell-progress-photos-v1"), -1);

// Plain-text keys go back exactly as the app wrote them.
assert.equal(encode(UNIT, decode(UNIT, "lb")), "lb");
assert.equal(encode(TRACK, decode(TRACK, "amrap")), "amrap");
assert.equal(encode(BELL, decode(BELL, "12")), "12");
assert.equal(encode(DAYS, decode(DAYS, '["2026-12-01"]')), '["2026-12-01"]');
assert.equal(decode(LOG, "not json"), undefined);

// The same entry with its properties in another order is still the same entry.
const swing = { move: "Two-hand swing", kg: 12, when: "2026-12-01" };
const swingReordered = { kg: 12, move: "Two-hand swing", when: "2026-12-01" };
const squat = { move: "Goblet squat", kg: 8, when: "2026-11-30" };
assert.equal(idOf(swing), idOf(swingReordered));
assert.notEqual(idOf(swing), idOf(squat));
assert.equal(idOf({ a: 1, b: undefined }), idOf({ a: 1 }));

// Two devices that each added something keep both, with no duplicates.
const both = merge({ [LOG]: [swing] }, { [LOG]: [swingReordered, squat] });
assert.deepEqual(both[LOG], [swing, squat]);
assert.deepEqual(merge({ [DAYS]: ["2026-12-01"] }, { [DAYS]: ["2026-11-29", "2026-12-01"] })[DAYS], ["2026-11-29", "2026-12-01"]);
assert.deepEqual(merge({ [TIMES]: { a: 100 } }, { [TIMES]: { a: 300, b: 50 } })[TIMES], { a: 300, b: 50 });

// A fresh browser takes the cloud values; an existing preference here wins.
assert.equal(merge({}, { [UNIT]: "lb", [BELL]: "12" })[UNIT], "lb");
assert.equal(merge({ [UNIT]: "kg" }, { [UNIT]: "lb" })[UNIT], "kg");

// An entry deleted here does not come back from the cloud copy.
let deleted = noteRemovals({}, LOG, [swing, squat], [swing]);
assert.deepEqual(deleted[LOG], [idOf(squat)]);
const afterDelete = merge({ [LOG]: [swing], [DELETED_KEY]: deleted }, { [LOG]: [swingReordered, squat] });
assert.deepEqual(afterDelete[LOG], [swing]);
assert.deepEqual(parseDeleted(afterDelete[DELETED_KEY])[LOG], [idOf(squat)]);

// An entry deleted on the other device is removed here too.
const deletedElsewhere = merge({ [LOG]: [swing, squat] }, { [LOG]: [swing], [DELETED_KEY]: deleted });
assert.deepEqual(deletedElsewhere[LOG], [swing]);

// Editing an entry replaces it instead of leaving the old version behind.
const heavier = { ...squat, kg: 12 };
const edited = noteRemovals({}, LOG, [squat], [heavier]);
assert.deepEqual(merge({ [LOG]: [heavier], [DELETED_KEY]: edited }, { [LOG]: [squat] })[LOG], [heavier]);

// Un-training a day and training it again keeps the day.
deleted = noteRemovals({}, DAYS, ["2026-12-01"], []);
deleted = noteRemovals(deleted, DAYS, [], ["2026-12-01"]);
assert.deepEqual(deleted[DAYS], []);
assert.deepEqual(merge({ [DAYS]: ["2026-12-01"], [DELETED_KEY]: deleted }, { [DAYS]: ["2026-12-01"] })[DAYS], ["2026-12-01"]);

// Saves that remove nothing, and non-list values, leave the record alone.
const untouched = {};
assert.equal(noteRemovals(untouched, LOG, [swing], [swing, squat]), untouched);
assert.equal(noteRemovals(untouched, TIMES, { a: 1 }, {}), untouched);

// Broken remove records are ignored rather than trusted.
assert.deepEqual(parseDeleted("nope"), {});
assert.deepEqual(parseDeleted({ [LOG]: ["x", 3], other: "bad" }), { [LOG]: ["x"] });

assert.equal(hasData({}), false);
assert.equal(hasData({ [LOG]: [], [TIMES]: {} }), false);
assert.equal(hasData({ [DELETED_KEY]: { [LOG]: ["x"] } }), false);
assert.equal(hasData({ [UNIT]: "lb" }), true);

console.log("sync-merge checks ok");
