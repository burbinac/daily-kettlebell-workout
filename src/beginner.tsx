// Beginner follow-along: form cues, Form First track, kilogram progression, glossary.
// Pure helpers stay free of the app's stored keys so existing logs and settings are untouched.




export interface FormCue {
  setup: string;
  do: string;
  avoid: string;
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
  "Suitcase march": {
    setup: "One bell in one hand, like a suitcase. Stand tall, ribs down, shoulders level.",
    do: "Stay on the spot. Lift one knee to hip height, pause, set it down, then the other. Breathe steadily.",
    avoid: "Do not lean away from the bell, shrug, or rush the knee lifts.",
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
  "Kettlebell hip bridge": {
    setup: "On your back, knees bent, feet flat. Rest the bell on your hips and hold it with both hands.",
    do: "Breathe out and lift your hips until knees, hips, and shoulders make one line. Lower slowly.",
    avoid: "Do not overarch your lower back, push through your toes, or let the bell roll.",
  },
  "Around the world": {
    setup: "Stand tall, feet under your hips, light bell in one hand, ribs down.",
    do: "Pass the bell around your waist from hand to hand, in front and behind. Keep your hips still.",
    avoid: "Do not twist, lean, or rush the handoff behind your back.",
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
  "One-arm swing": {
    setup: "Feet a little wider than your hips. One hand on the handle, free arm out to the side, shoulders square.",
    do: "Hike the bell back, snap your hips, and breathe out as it floats to chest height. Switch hands each side.",
    avoid: "Do not let the bell twist your shoulders, lift with your arm, or lean back at the top.",
  },
  "Kettlebell clean": {
    setup: "Bell between your feet, one hand on the handle, hips back, flat back.",
    do: "Snap your hips and zip the bell up close to your body. Let it roll softly into the rack at your shoulder.",
    avoid: "Do not swing the bell out in front, let it bang your forearm, or bend your wrist back.",
  },
  "Racked squat": {
    setup: "Bell in the rack at one shoulder, elbow tucked, wrist straight, feet about shoulder width.",
    do: "Sit between your knees and breathe in. Drive through your heels and breathe out to stand.",
    avoid: "Do not lean toward the bell, let your elbow flare, or let your heels lift.",
  },
  "Single-arm row": {
    setup: "One foot forward, hinge with a flat back, free forearm on your front thigh, bell hanging under your shoulder.",
    do: "Breathe out and row your elbow toward your hip. Lower the bell slowly.",
    avoid: "Do not twist your chest open, round your back, or shrug the bell up.",
  },
  "Push press": {
    setup: "Bell in the rack at your shoulder, wrist straight, feet under your hips.",
    do: "Dip your knees a little, drive up through your legs, and press the bell overhead. Lower it to the rack.",
    avoid: "Do not dip forward onto your toes, lean back, or press before your legs have finished.",
  },
  "Goblet reverse lunge": {
    setup: "Bell at your chest, elbows tucked, feet under your hips, chest tall.",
    do: "Step one foot back and lower until both knees bend. Push through your front heel to stand.",
    avoid: "Do not let your front knee cave in, lean forward, or drop your back knee hard.",
  },
  "Kettlebell snatch": {
    setup: "Feet a little wider than your hips. One hand on the handle, hips back, flat back.",
    do: "Hike the bell back, snap your hips, and pull it close up your body. Punch your hand through to a straight arm overhead.",
    avoid: "Do not swing the bell wide, let it flip onto your forearm, or lean back to catch it.",
  },
  "Turkish get-up": {
    setup: "On your back, bell pressed up in one hand, that knee bent, other arm and leg out to the side.",
    do: "Eyes on the bell. Roll to your elbow, then your hand, lift your hips, sweep your leg back, and stand. Reverse it slowly.",
    avoid: "Do not rush, bend the arm holding the bell, or take your eyes off it.",
  },
  "Clean and press": {
    setup: "Bell between your feet, one hand on the handle, hips back, flat back.",
    do: "Clean the bell to the rack, pause, then breathe out and press it overhead. Lower it to the rack, then the floor.",
    avoid: "Do not press from a loose rack, lean back, or let the bell swing out in front.",
  },
  Windmill: {
    setup: "Bell locked out overhead in one hand, feet wide, toes turned away from the bell.",
    do: "Eyes on the bell. Push your hip toward the bell side and slide your free hand down your leg. Stand back up.",
    avoid: "Do not bend the arm holding the bell, round your back, or go lower than you can control.",
  },
  Thruster: {
    setup: "Bell in the rack at one shoulder, elbow tucked, feet about shoulder width.",
    do: "Squat down, then drive up and use that push to press the bell overhead in one motion.",
    avoid: "Do not press before you stand, let your heels lift, or lean away from the bell.",
  },
  "Single-leg deadlift": {
    setup: "Bell in one hand, stand on the opposite leg, that knee soft, hips square.",
    do: "Hinge forward as your free leg reaches back, flat back, bell close to your standing leg. Breathe out to stand.",
    avoid: "Do not open your hips to the side, round your back, or rush the balance.",
  },
  "Floor press": {
    setup: "On your back, knees bent, feet flat. Bell at your chest in one hand, upper arm on the floor.",
    do: "Breathe out and press the bell straight up over your shoulder. Lower it slowly until your elbow touches the floor.",
    avoid: "Do not bounce your elbow off the floor, bend your wrist back, or arch your lower back.",
  },
  "Dead bug": {
    setup: "On your back, hips and knees bent to 90 degrees, lower back pressed down. Bell held in both hands above your chest.",
    do: "Breathe out and lower the bell back over your head as far as your ribs stay down. Bring it back above your chest.",
    avoid: "Do not let your lower back lift off the floor, drop your legs, or hold your breath.",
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
















const AQUA = "#22D3EE";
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


