// AI coach preference and clip registry.
// Stored on its own key so weight logs, day settings, swaps, and cloud sync stay untouched.
//
// To add a demo for another move, drop these files in src/coaches/ (the build copies them
// next to index.html) and add the move name here:
//   coaches/female-<slug>.mp4
//   coaches/female-<slug>.jpg   poster
//   coaches/male-<slug>.mp4
//   coaches/male-<slug>.jpg
// Swing practice and Easy swings share the two-hand swing clip.

export type CoachId = "female" | "male";

export const COACH_KEY = "kettlebell-coach-v1";

export interface CoachClip {
  src: string;
  poster: string;
}

export interface CoachOption {
  id: CoachId;
  label: string;
  portrait: string;
}

const BASE = "coaches/";

export const COACHES: CoachOption[] = [
  { id: "female", label: "Female", portrait: BASE + "female-portrait.jpg" },
  { id: "male", label: "Male", portrait: BASE + "male-portrait.jpg" },
];

// Canonical exercise name -> filename slug. Only moves listed here play a coach video.
const MOVE_SLUG: Record<string, string> = {
  "Two-hand swing": "two-hand-swing",
};

const MOVE_ALIAS: Record<string, string> = {
  "Swing practice": "Two-hand swing",
  "Easy swings": "Two-hand swing",
};

export function canonicalMove(name: string): string {
  return MOVE_ALIAS[name] || name;
}

export function coachLabel(id: CoachId): string {
  return id === "male" ? "Male" : "Female";
}

export function loadCoach(): CoachId {
  try {
    const v = localStorage.getItem(COACH_KEY);
    if (v === "male" || v === "female") return v;
  } catch {
    // preference only
  }
  return "female";
}

export function saveCoach(id: CoachId) {
  try {
    localStorage.setItem(COACH_KEY, id);
  } catch {
    // preference only
  }
}

export function coachDemo(coach: CoachId, moveName: string): CoachClip | null {
  const slug = MOVE_SLUG[canonicalMove(moveName)];
  if (!slug) return null;
  return {
    src: BASE + coach + "-" + slug + ".mp4",
    poster: BASE + coach + "-" + slug + ".jpg",
  };
}

// Spoken intro. Only the female coach has one today. It never autoplays.
export function coachIntro(coach: CoachId): CoachClip | null {
  if (coach !== "female") return null;
  return { src: BASE + "female-intro.mp4", poster: BASE + "female-intro.jpg" };
}
