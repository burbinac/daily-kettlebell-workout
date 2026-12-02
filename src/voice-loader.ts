// Fetches the recorded session voice for a coach, once, after the app is on screen.
// Each coach has their own recordings; the files are large, so only the selected coach's is loaded.
import type { CoachId } from "./coach";

const VOICE_FILES: Record<CoachId, string> = {
  female: "voice-clips-female.js",
  male: "voice-clips.js",
};

const requested = new Set<CoachId>();

export function loadVoiceClips(coach: CoachId) {
  if (requested.has(coach)) return;
  requested.add(coach);
  const script = document.createElement("script");
  script.src = VOICE_FILES[coach];
  script.async = true;
  document.head.appendChild(script);
}
