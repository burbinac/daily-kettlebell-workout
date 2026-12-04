// Beginner follow-along: form cues, Form First track, kilogram progression, glossary.
// Pure helpers stay free of the app's stored keys so existing logs and settings are untouched.
import type { CSSProperties } from "react";

export type Track = "full" | "form" | "amrap";

export const TRACK_KEY = "kettlebell-track-v1";
export const BELL_KEY = "kettlebell-bell-kg-v1";
export const FORM_LOOK_SEC = 25;

export const BELL_LADDER = [4, 8, 12, 16, 20, 24, 28, 32];

export interface FormCue {
  setup: string;
  do: string;
  avoid: string;
}

export interface ProgSession {
  rounds: number;
  target: number;
  weights: Record<string, number>;
  topReps?: boolean;
}

export interface ProgStatus {
  ready: boolean;
  streak: number;
  nextKg: number;
}

const CUES: Record<string, FormCue> = {
  "Two-hand swing": {
    setup: "Feet a little wider than your hips. Both hands on the handle, arms long, shoulders down.",
    do: "Hike the bell back between your legs, snap your hips, and breathe out as it floats to chest height.",
    avoid: "Do not squat the swing, lift with your arms, or lean back at the top.",
  },
  "Goblet squat": {
    setup: "Bell at your chest, elbows tucked, feet about shoulder width, heels down.",
    do: "Sit between your knees and breathe in. Drive through your heels and breathe out to stand.",
    avoid: "Do not let your heels lift, knees cave in, or the bell pull your chest down.",
  },
  "Suitcase carry": {
    setup: "One bell in one hand, like a suitcase. Stand tall, ribs down, shoulders level.",
    do: "Walk slowly with short steps and breathe steadily. Switch hands each side.",
    avoid: "Do not lean away from the bell, shrug, or rush.",
  },
  "Overhead press": {
    setup: "Bell in the rack at your shoulder, wrist straight, feet under your hips, glutes tight.",
    do: "Breathe out and press the bell close to your ear until your arm is straight.",
    avoid: "Do not lean back, press out in front, or lose the squeeze in your glutes.",
  },
  "Kettlebell deadlift": {
    setup: "Bell between your feet. Hinge your hips back, flat back, both hands on the handle.",
    do: "Push the floor away, stand tall, and breathe out. Keep the bell close to your legs.",
    avoid: "Do not round your back, yank with your arms, or turn it into a deep squat.",
  },
  "Deadlift to row": {
    setup: "Hinge with a flat back. One hand on the bell, the other braced if you need it.",
    do: "Stand up to finish the deadlift, hinge again, and row your elbow toward your hip as you breathe out.",
    avoid: "Do not twist, round your back, or shrug the bell up.",
  },
  "Plank pull-through": {
    setup: "Wide feet, hands under your shoulders, bell just outside one hand.",
    do: "Brace, breathe out, and drag the bell slowly across to the other hand.",
    avoid: "Do not let your hips sway, or hold your breath.",
  },
  "Hip bridge": {
    setup: "On your back, knees bent, feet flat and close to your seat.",
    do: "Breathe out and lift your hips until knees, hips, and shoulders make one line.",
    avoid: "Do not overarch your lower back or push through your toes.",
  },
  Halo: {
    setup: "Hold the sides of the handle at your chest. Light bell, ribs down, elbows close.",
    do: "Circle the bell slowly around your head and keep breathing.",
    avoid: "Do not rush, drop your chin, or use a heavy bell while you learn.",
  },
  "Arm circles": {
    setup: "Stand tall, arms out to the sides, shoulders relaxed away from your ears.",
    do: "Make small controlled circles and breathe the whole time.",
    avoid: "Do not shrug or swing so fast you lose the shape.",
  },
  "Bodyweight squat": {
    setup: "Feet about shoulder width, toes slightly out, arms forward for balance.",
    do: "Sit hips down and back as you breathe in, then stand and breathe out.",
    avoid: "Do not let knees cave in, heels lift, or your chest collapse.",
  },
  "Hip hinge, no weight": {
    setup: "Feet under your hips, hands on your hips or sliding down your thighs.",
    do: "Push your hips back with a flat back until your hamstrings feel it. Breathe out to stand tall.",
    avoid: "Do not squat down, round your spine, or snap your knees locked.",
  },
  "Hamstring stretch": {
    setup: "One heel forward, that knee soft, hands on your hips or thigh.",
    do: "Hinge a little until you feel a gentle stretch. Breathe slowly and hold.",
    avoid: "Do not bounce or force a painful pull.",
  },
  "Hip flexor stretch": {
    setup: "Half-kneel, both hips facing forward, chest tall, front heel down.",
    do: "Shift your hips forward a little and breathe out. Keep the stretch mild.",
    avoid: "Do not arch your lower back or lean to one side.",
  },
  "Chest and shoulder stretch": {
    setup: "Stand tall and clasp your hands behind you, or hold a towel if you need room.",
    do: "Open your chest gently and breathe in. Keep the stretch mild.",
    avoid: "Do not shrug or push into pain.",
  },
};

const CUE_ALIAS: Record<string, string> = {
  "Hip bridges": "Hip bridge",
  "Glute bridge": "Hip bridge",
  "Halos, light bell": "Halo",
  "Halo, light bell": "Halo",
  "Slow bodyweight squats": "Bodyweight squat",
  "Hip hinge, hands on hips": "Hip hinge, no weight",
  "Hip hinge drill": "Hip hinge, no weight",
  "Goblet squat practice": "Goblet squat",
  "Swing practice": "Two-hand swing",
  "Easy swings": "Two-hand swing",
};

// The library name for a variant ("Hip bridges" -> "Hip bridge"). Unknown names pass through.
export function canonicalMoveName(name: string): string {
  return CUE_ALIAS[name] || name;
}

export function formCueFor(name: string): FormCue | null {
  if (CUES[name]) return CUES[name];
  const alias = CUE_ALIAS[name];
  if (alias && CUES[alias]) return CUES[alias];
  return null;
}

export const CUE_NAMES: string[] = Object.keys(CUES);

export function cueSpeech(name: string): string {
  const cue = formCueFor(name);
  const spoken = name.replace(/, no weight/i, "").replace(/ drill/i, " drill");
  if (!cue) return "Next, " + spoken + ".";
  return "Next, " + spoken + ". Setup. " + cue.setup + " Do. " + cue.do + " Avoid. " + cue.avoid;
}

export interface GlossaryEntry {
  term: string;
  meaning: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Hip hinge",
    meaning: "Fold at your hips with a flat back and push your seat back. It is the pattern behind the deadlift and the swing. It is not a squat.",
  },
  {
    term: "Hike",
    meaning: "The backswing. You hike the bell behind you, between your legs, like a football hike. Then the hips snap it forward.",
  },
  {
    term: "Halo",
    meaning: "A slow circle of a light bell around your head. Hold the sides of the handle and keep your ribs down. It warms your shoulders.",
  },
  {
    term: "Suitcase carry",
    meaning: "Walk with the bell in one hand, like a suitcase. Stay tall and do not lean away from the weight. Then switch hands. That is each side.",
  },
  {
    term: "Rounds",
    meaning: "One pass through every move in the main set. A 4-round day means you do that list four times, resting between rounds.",
  },
  {
    term: "Each side",
    meaning: "Do the reps or the seconds on the left, then the same on the right. Both sides together are the full set.",
  },
  {
    term: "EMOM",
    meaning: "Every minute on the minute. At the start of each minute you do the reps, then rest for whatever time is left in that minute.",
  },
  {
    term: "AMRAP",
    meaning: "As many rounds as possible. Last AMRAP on Progress is the rounds you logged at the end of a guided session, out of that day's target.",
  },
];

export interface BeginnerMove {
  name: string;
  amount: string;
  cue: string;
}

export interface BeginnerDay {
  title: string;
  focus: string;
  minutes: number;
  mainTitle: string;
  rounds: number;
  workSec: number;
  restSec: number;
  moves: BeginnerMove[];
  finisherTitle: string;
  finisher: string;
}

// Lighter ~15 minute days. Same three-day shape as the full routine, fewer rounds, fundamentals only.
export const FORM_FIRST: Record<"A" | "B" | "C", BeginnerDay> = {
  A: {
    title: "Hinge drill",
    focus: "Hinge, deadlift, swing",
    minutes: 15,
    mainTitle: "2 rounds, rest 45 seconds between rounds",
    rounds: 2,
    workSec: 30,
    restSec: 45,
    moves: [
      { name: "Hip hinge drill", amount: "8 reps", cue: "No bell. Push your hips back with a flat back, then stand tall." },
      { name: "Kettlebell deadlift", amount: "8 reps", cue: "Same hinge, now with the bell. Flat back, stand up tall." },
      { name: "Two-hand swing", amount: "8 reps", cue: "Hike, snap the hips, and let the bell float. Stop at chest height." },
    ],
    finisherTitle: "",
    finisher: "",
  },
  B: {
    title: "Squat and carry",
    focus: "Squat, carry, hinge",
    minutes: 15,
    mainTitle: "2 rounds, rest 45 seconds between rounds",
    rounds: 2,
    workSec: 30,
    restSec: 45,
    moves: [
      { name: "Goblet squat", amount: "6 reps", cue: "Bell at your chest. Sit between your knees and stand tall." },
      { name: "Suitcase carry", amount: "20 sec each side", cue: "Walk tall. Switch hands so both sides match." },
      { name: "Hip hinge drill", amount: "6 reps", cue: "Reset the hinge before the next day of swings." },
    ],
    finisherTitle: "",
    finisher: "",
  },
  C: {
    title: "Easy circuit",
    focus: "All five fundamentals",
    minutes: 15,
    mainTitle: "2 rounds, 20 seconds per move, rest 30 seconds between rounds",
    rounds: 2,
    workSec: 20,
    restSec: 30,
    moves: [
      { name: "Hip hinge drill", amount: "20 sec", cue: "Smooth hinges. Flat back the whole time." },
      { name: "Kettlebell deadlift", amount: "20 sec", cue: "Quiet reps. The bell stays close." },
      { name: "Two-hand swing", amount: "20 sec", cue: "Hips do the work. Arms only guide the bell." },
      { name: "Goblet squat", amount: "20 sec", cue: "Chest up, heels down." },
      { name: "Suitcase carry", amount: "20 sec", cue: "One side this round. Switch on the next round." },
    ],
    finisherTitle: "",
    finisher: "",
  },
};

export const FORM_TARGET: Record<"A" | "B" | "C", string> = {
  A: "Learn the hinge",
  B: "Squat and carry",
  C: "Put it together",
};

export const FORM_WEEK: string[][] = [
  ["Mon", "Hinge, deadlift, swing"],
  ["Tue", "Squat and carry"],
  ["Wed", "Easy circuit"],
  ["Thu", "Hinge, deadlift, swing"],
  ["Fri", "Squat and carry"],
  ["Sat", "Easy circuit"],
  ["Sun", "Rest · Easy walk and stretching"],
];

export function loadTrack(): Track {
  try {
    const saved = localStorage.getItem(TRACK_KEY);
    return saved === "form" || saved === "amrap" ? saved : "full";
  } catch {
    return "full";
  }
}

export function saveTrack(track: Track) {
  try {
    localStorage.setItem(TRACK_KEY, track);
  } catch {
    // preference only
  }
}

export function loadBell(): number {
  try {
    const n = Number(localStorage.getItem(BELL_KEY));
    if (BELL_LADDER.indexOf(n) >= 0) return n;
  } catch {
    // fall through
  }
  return 8;
}

export function saveBell(kg: number) {
  try {
    localStorage.setItem(BELL_KEY, String(kg));
  } catch {
    // preference only
  }
}

export function nearestBell(kg: number): number | null {
  if (!(kg > 0)) return null;
  let best = BELL_LADDER[0];
  let bestD = Infinity;
  BELL_LADDER.forEach((step: number) => {
    const d = Math.abs(step - kg);
    if (d < bestD - 0.001) {
      bestD = d;
      best = step;
    }
  });
  return bestD <= 2 ? best : null;
}

// The bell a session was done with: the heaviest logged weight, snapped to the 4 kg ladder.
export function sessionBell(weights: Record<string, number>): number | null {
  const vals: number[] = [];
  Object.keys(weights).forEach((k: string) => {
    const n = weights[k];
    if (typeof n === "number" && n > 0) vals.push(n);
  });
  if (vals.length === 0) return null;
  return nearestBell(Math.max.apply(null, vals));
}

export function sessionQualifies(session: ProgSession, bellKg: number): boolean {
  if (!(session.target > 0) || session.rounds < session.target) return false;
  if (session.topReps === false) return false;
  return sessionBell(session.weights) === bellKg;
}

// Newest session first. Streak breaks at the first session that missed the rule.
export function progressionStatus(logsNewestFirst: ProgSession[], bellKg: number): ProgStatus {
  let streak = 0;
  for (let i = 0; i < logsNewestFirst.length; i++) {
    if (!sessionQualifies(logsNewestFirst[i], bellKg)) break;
    streak++;
  }
  const nextKg = bellKg + 4;
  return { ready: streak >= 2, streak: streak, nextKg: nextKg };
}

export function ladderWindow(bellKg: number): number[] {
  const idx = Math.max(0, BELL_LADDER.indexOf(bellKg));
  const end = Math.min(BELL_LADDER.length, Math.max(idx + 1, 1) + 1);
  const start = Math.max(0, end - 3);
  const from = BELL_LADDER.indexOf(bellKg) < 0 ? 0 : start;
  return BELL_LADDER.slice(from, from + 3);
}

export function stepBell(bellKg: number, dir: number): number {
  const idx = BELL_LADDER.indexOf(bellKg);
  const i = idx < 0 ? 1 : idx;
  const next = Math.max(0, Math.min(BELL_LADDER.length - 1, i + dir));
  return BELL_LADDER[next];
}

const AQUA = "#22D3EE";
const ON_AQUA = "#04121A";
const AMBER = "#FBBF24";

export function FormDemo(props: { name: string; src: string }) {
  const label = props.name + " form demo. The picture moves between the start pose and the finish pose.";
  if (!props.src) {
    return (
      <div className="kb-pose kb-pose-fallback" role="img" aria-label={label}>
        <svg viewBox="0 0 120 80" width="100%" height="100%" aria-hidden="true">
          <g fill="none" stroke={AQUA} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle className="kb-fig-head" cx="60" cy="16" r="6" />
            <path className="kb-fig-body" d="M60 22 L60 46 L48 68 M60 46 L74 66 M60 30 L42 38 M60 30 L78 26" />
          </g>
        </svg>
      </div>
    );
  }
  return (
    <div className="kb-pose" role="img" aria-label={label}>
      <img className="kb-pose-a" src={props.src} alt="" />
      <img className="kb-pose-b" src={props.src} alt="" />
    </div>
  );
}

export function FormCues(props: { name: string; text: string }) {
  const cue = formCueFor(props.name);
  if (!cue) return null;
  const rows: { k: string; v: string }[] = [
    { k: "Setup", v: cue.setup },
    { k: "Do", v: cue.do },
    { k: "Avoid", v: cue.avoid },
  ];
  return (
    <div className="kb-cues" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {rows.map((row) => (
        <div key={row.k} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div style={{ flex: "0 0 58px", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: row.k === "Avoid" ? AMBER : AQUA, paddingTop: 2 }}>{row.k}</div>
          <div style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "21px", color: props.text }}>{row.v}</div>
        </div>
      ))}
    </div>
  );
}

export function TrackToggle(props: { track: Track; onChange: (track: Track) => void }) {
  const options: { id: Track; label: string }[] = [
    { id: "full", label: "Full routine" },
    { id: "form", label: "Form First" },
    { id: "amrap", label: "7-day plan" },
  ];
  return (
    <div aria-label="Training track" style={{ display: "flex", background: "rgba(47, 58, 71, 0.9)", borderRadius: 16, padding: 4, gap: 4 }}>
      {options.map((opt) => {
        const on = props.track === opt.id;
        return (
          <button
            key={opt.id}
            onClick={() => props.onChange(opt.id)}
            aria-pressed={on}
            style={{
              flex: 1,
              minWidth: 0,
              height: 40,
              border: "none",
              borderRadius: 12,
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 700,
              background: on ? AQUA : "transparent",
              color: on ? ON_AQUA : "#B7C2D0",
              boxShadow: on ? "0 0 14px rgba(34,211,238,0.4)" : "none",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function GlossaryList() {
  return (
    <dl id="kb-glossary" aria-label="Beginner glossary" style={{ margin: 0 }}>
      {GLOSSARY.map((entry: GlossaryEntry, i: number) => (
        <div key={entry.term} style={{ padding: "12px 0", borderTop: i === 0 ? "none" : "1px solid rgba(58, 70, 85, 0.9)" }}>
          <dt style={{ fontSize: 17, fontWeight: 700, color: "#F3F6FA" }}>{entry.term}</dt>
          <dd style={{ margin: "4px 0 0", fontSize: 15, lineHeight: "22px", color: "#B7C2D0" }}>{entry.meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgressionCard(props: {
  bellKg: number;
  status: ProgStatus;
  onBell: (kg: number) => void;
  compact?: boolean;
  bg: string;
  fill: string;
  text: string;
  sub: string;
  shadow: string;
}) {
  const steps = ladderWindow(props.bellKg);
  const ready = props.status.ready;
  const wrap: CSSProperties = {
    background: props.bg,
    borderRadius: 22,
    padding: props.compact ? "14px 16px" : 18,
    boxShadow: props.shadow,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  };
  return (
    <section aria-label="Kettlebell weight progression" style={wrap}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: AQUA }}>Bell in kilograms</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: props.sub }}>{props.status.streak + " of 2 sessions"}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {steps.map((kg: number) => {
          const on = kg === props.bellKg;
          const isNext = ready && kg === props.status.nextKg;
          return (
            <div key={kg} style={{ flex: 1, textAlign: "center", background: on ? "rgba(34,211,238,0.16)" : props.fill, borderRadius: 14, padding: "10px 4px", boxShadow: isNext ? "inset 0 0 0 1.5px #22D3EE" : "none" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: on || isNext ? AQUA : props.text }}>{String(kg)}</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: props.sub }}>{on ? "now" : isNext ? "next" : "kg"}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <button onClick={() => props.onBell(stepBell(props.bellKg, -1))} aria-label="Lighter kettlebell" style={stepBtn(props.fill, props.text)}>−</button>
        <div style={{ textAlign: "center", minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: props.text }}>{String(props.bellKg) + " kg"}</div>
          <div style={{ fontSize: 12, color: props.sub }}>Steps of 4 kg · 8, then 12, then 16</div>
        </div>
        <button onClick={() => props.onBell(stepBell(props.bellKg, 1))} aria-label="Heavier kettlebell" style={stepBtn(props.fill, props.text)}>+</button>
      </div>
      {ready ? (
        <div style={{ background: "rgba(34,211,238,0.12)", borderRadius: 16, padding: "12px 14px" }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: AQUA }}>Ready to move up +4 kg</div>
          <div style={{ fontSize: 14, lineHeight: "20px", color: props.text, marginTop: 4 }}>
            {"You finished every round at the top reps for two sessions in a row at " + String(props.bellKg) + " kg. Next bell: " + String(props.status.nextKg) + " kg."}
          </div>
          <button onClick={() => props.onBell(props.status.nextKg)} style={{ marginTop: 10, height: 40, padding: "0 16px", borderRadius: 20, border: "none", cursor: "pointer", background: AQUA, color: ON_AQUA, fontWeight: 700, fontSize: 15 }}>
            {"Use " + String(props.status.nextKg) + " kg next"}
          </button>
        </div>
      ) : (
        <div style={{ fontSize: 14, lineHeight: "20px", color: props.sub }}>
          {props.status.streak === 1
            ? "One more full session at this bell, with every round at the top reps, and you move up 4 kg."
            : "Finish every round at the top reps for two sessions in a row at this bell. Then move up 4 kg."}
        </div>
      )}
      {props.compact ? null : (
        <div style={{ fontSize: 14, lineHeight: "21px", color: props.sub }}>
          Pick a starting bell in kilograms. If you can deadlift it for 8 smooth reps with a flat back, start there. Most beginners start at 8 kg. Use 4 kg if 8 kg rounds your back or pulls you onto your toes. Move up only when this card says you are ready: 8 kg, then 12 kg, then 16 kg.
        </div>
      )}
    </section>
  );
}

function stepBtn(bg: string, color: string): CSSProperties {
  return { width: 40, height: 40, borderRadius: 20, border: "none", cursor: "pointer", fontSize: 22, padding: 0, background: bg, color: color, flex: "0 0 auto" };
}
