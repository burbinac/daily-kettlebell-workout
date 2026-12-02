// What the coach says out loud as each rep lands: the count, then a short line that keeps the
// user company through the set. Every line here has a recording in voice/phrases.json.

const NUMBERS = [
  "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty",
];

// Two lines per move: the first opens the set, the second comes back later in it.
const MOVE_LINES: Record<string, string[]> = {
  "Goblet squat": ["Sit down between your heels, and drive up", "Chest tall, elbows in"],
  "Two-hand swing": ["Snap your hips", "Let the bell float"],
  "Kettlebell deadlift": ["Hips back, and stand tall", "Flat back, squeeze at the top"],
  "Hip hinge, no weight": ["Push your hips back, and stand tall", "Soft knees, long spine"],
  "Hip bridge": ["Drive your hips up, and squeeze", "Lower with control"],
  Halo: ["Around your head, nice and close", "Ribs down, elbows in"],
  "Overhead press": ["Press it up, close to your ear", "Squeeze your glutes, lower slow"],
  "Deadlift to row": ["Pull your elbow to your hip", "Flat back, lower slow"],
  "Plank pull-through": ["Drag it across, hips level", "Wide feet, stay square"],
  "Bodyweight squat": ["Sit back and down, then stand tall", "Knees out, chest up"],
  "Arm circles": ["Big smooth circles", "Shoulders down, relax your neck"],
};

const PUSH = ["Nice and smooth", "That's it", "Stay tight", "Looking strong", "Keep that pace", "You've got this"];

// Below this many seconds per rep there is only room for the number and the shortest calls.
const ROOM_FOR_A_LINE_SEC = 2.6;
// Below this, even a two-word call would be cut off by the next number, so she only counts.
const ROOM_FOR_A_CALL_SEC = 1.9;

export function repNumber(done: number, total: number, sides: number): string {
  const perSide = sides > 1 ? Math.floor(total / sides) : total;
  if (perSide <= 0 || done <= 0) return "";
  return NUMBERS[(done - 1) % perSide] || "";
}

// The line for rep `done` of `total`. `sides` is 2 when the amount is "each side" or "each way";
// the count then starts over for the second side. `move` is the move's main name.
export function repLine(move: string, done: number, total: number, sides: number, paceSec: number, eachWay: boolean): string {
  const number = repNumber(done, total, sides);
  if (!number) return "";
  const perSide = sides > 1 ? Math.floor(total / sides) : total;
  const count = ((done - 1) % perSide) + 1;
  const left = perSide - count;
  const lines = MOVE_LINES[move] || [];
  let tail = "";
  if (left === 0) {
    if (sides > 1 && done < total) tail = eachWay ? "Now change direction" : "Switch sides";
  } else if (paceSec < ROOM_FOR_A_CALL_SEC) {
    tail = "";
  } else if (left === 1) {
    tail = "Last one";
  } else if (left === 2 && perSide >= 5) {
    // Never a number here: "Four. Two more" is heard as the count jumping back to two.
    tail = "Almost there";
  } else if (paceSec >= ROOM_FOR_A_LINE_SEC) {
    if (count === 1) tail = lines[0] || "Let's go";
    else if (perSide >= 6 && count === Math.ceil(perSide / 2)) tail = "Halfway";
    else if (count % 2 === 1) tail = count % 4 === 3 && lines[1] ? lines[1] : PUSH[(count >> 1) % PUSH.length];
  }
  return tail ? number + ". " + tail : number;
}

// Opens a round: the first one starts it, the last one asks for everything.
export function roundPush(round: number, rounds: number): string {
  if (round <= 1) return "Let's go";
  return round >= rounds ? "Last round, give it everything" : "Let's go again";
}

const PRAISE = ["Nice work", "Good job", "Strong round"];

// Said as the rest between rounds starts.
export function roundPraise(round: number): string {
  return PRAISE[Math.max(0, round - 2) % PRAISE.length];
}

// Every line this file can produce, for voice/phrases.json.
export function allRepTalk(): string[] {
  const out = NUMBERS.concat(PUSH, PRAISE, ["Last one", "Two more", "Halfway", "Switch sides", "Now change direction", "Let's go", "Let's go again", "Last round, give it everything", "Keep breathing", "Almost there"]);
  Object.keys(MOVE_LINES).forEach((k) => MOVE_LINES[k].forEach((l) => out.push(l)));
  return out;
}
