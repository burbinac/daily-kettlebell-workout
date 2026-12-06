// Workout screen: the chosen AMRAP card, the guided 4×5-minute AMRAP session, and the block log.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { SessionDemo } from "./coach-ui";
import { coachDemo } from "./coach";
import type { CoachId } from "./coach";
import { BLOCK_SEC, BLOCK_START, CHANGEOVER_SEC, KG_CHOICES, SWITCH_SEC, blockOpenLine, clockCue, completeStep, roundDoneLine, secondsLeft, stepFromRow, suggestedKg } from "./amrap";
import { rewindMusic } from "./music";
import type { AmrapBlockLog, AmrapLog, BlockPos, Effort, PlanDay, Step } from "./amrap";

const AQUA = "#22D3EE";
const ON_AQUA = "#04121A";

export interface SoundKit {
  speak: (text: string, delay?: number) => void;
  beep: (count: number, long?: boolean) => void;
  tick: (n: number) => void;
  unlock: () => void;
  release: () => void;
  hush: () => void;
  // Starts or stops the workout beat. It only plays when the user has music switched on.
  music: (on: boolean) => void;
}

export interface Palette {
  base: string;
  subtle: string;
  fill: string;
  text: string;
  sub: string;
  shadow: string;
}

type Phase = "idle" | "warmup" | "block" | "changeover" | "cooldown" | "log" | "done";

interface BlockResult {
  rounds: number;
  extraReps: number;
}

function clock(sec: number): string {
  const s = Math.ceil(Math.max(0, sec));
  return String(Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0");
}

export function totalLine(results: { rounds: number; extraReps: number }[]): string {
  const rounds = results.reduce((n, r) => n + r.rounds, 0);
  const extra = results.reduce((n, r) => n + r.extraReps, 0);
  return String(rounds) + (rounds === 1 ? " round" : " rounds") + (extra > 0 ? " + " + String(extra) + (extra === 1 ? " rep" : " reps") : "");
}

// Keeps the screen awake during a session where the browser supports it (iOS Safari 16.4+).
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    if (!nav.wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let live = true;
    const acquire = () => {
      if (!nav.wakeLock || document.visibilityState !== "visible") return;
      nav.wakeLock
        .request("screen")
        .then((l) => {
          if (live) lock = l;
          else l.release().catch(() => undefined);
        })
        .catch(() => undefined);
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", acquire);
      if (lock) lock.release().catch(() => undefined);
    };
  }, [active]);
}

function Stepper(props: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; palette: Palette }) {
  const btn: CSSProperties = { width: 40, height: 40, borderRadius: 12, border: "none", background: props.palette.fill, color: props.palette.text, fontSize: 20, fontWeight: 700, cursor: "pointer" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <button type="button" style={btn} aria-label={"Less " + props.label} onClick={() => props.onChange(Math.max(props.min, props.value - 1))}>
        −
      </button>
      <div aria-label={props.label} style={{ minWidth: 36, textAlign: "center", fontSize: 20, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {props.value}
      </div>
      <button type="button" style={btn} aria-label={"More " + props.label} onClick={() => props.onChange(Math.min(props.max, props.value + 1))}>
        +
      </button>
    </div>
  );
}

export function Chips<T extends string | number>(props: { label: string; options: { id: T; text: string }[]; value: T | null; onChange: (v: T) => void; palette: Palette }) {
  return (
    <div role="group" aria-label={props.label} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {props.options.map((o) => {
        const on = props.value === o.id;
        return (
          <button
            key={String(o.id)}
            type="button"
            aria-pressed={on}
            onClick={() => props.onChange(o.id)}
            style={{ minWidth: 40, height: 36, padding: "0 12px", borderRadius: 10, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, background: on ? AQUA : props.palette.fill, color: on ? ON_AQUA : props.palette.sub }}
          >
            {o.text}
          </button>
        );
      })}
    </div>
  );
}

// The seven workouts as a sideways row of cards, each with the trainer doing its first move.
export function WorkoutPicker(props: { days: PlanDay[]; chosenId: number; todayId: number; coach: CoachId; muscleSrc: (name: string) => string; onChoose: (id: number) => void }) {
  const row = useRef<HTMLDivElement | null>(null);
  // Opens with the chosen card in view, so today's workout is never off to the side.
  useEffect(() => {
    const el = row.current;
    const card = el ? (el.querySelector(".kb-on") as HTMLElement | null) : null;
    if (el && card) el.scrollLeft = card.offsetLeft - el.offsetLeft - 20;
  }, []);
  return (
    <div ref={row} className="kb-pick" role="listbox" aria-label="Choose a workout">
      {props.days.map((d) => {
        const lead = d.circuits.A[0].name;
        const clip = coachDemo(props.coach, lead);
        const on = d.id === props.chosenId;
        return (
          <button key={String(d.id)} type="button" role="option" aria-selected={on} className={"kb-pick-card" + (on ? " kb-on" : "")} onClick={() => props.onChoose(d.id)}>
            <img src={clip ? clip.poster : props.muscleSrc(lead)} alt="" loading="lazy" />
            <span className="kb-pick-day">{d.id === props.todayId ? "Today" : d.weekday}</span>
            <span className="kb-pick-title">{d.title}</span>
            <span className="kb-pick-min">20 min</span>
          </button>
        );
      })}
    </div>
  );
}

export function AmrapScreen(props: {
  day: PlanDay;
  coach: CoachId;
  header: ReactNode;
  warmup: string[][];
  cooldown: string[][];
  logs: AmrapLog[];
  muscleSrc: (name: string) => string;
  palette: Palette;
  sound: SoundKit;
  onSave: (log: AmrapLog) => void;
}) {
  const { day, palette: pal, sound } = props;
  const warmSteps: Step[] = props.warmup.map(stepFromRow);
  const coolSteps: Step[] = props.cooldown.map(stepFromRow);

  const [phase, setPhase] = useState<Phase>("idle");
  const [now, setNow] = useState<number>(() => Date.now());
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [listIdx, setListIdx] = useState(0);
  const [side, setSide] = useState<0 | 1>(0);
  const [blockIdx, setBlockIdx] = useState(0);
  const [pos, setPos] = useState<BlockPos>(BLOCK_START);
  const [blockStartedAt, setBlockStartedAt] = useState(0);
  const [stepStartedAt, setStepStartedAt] = useState(0);
  const [switchUntil, setSwitchUntil] = useState<number | null>(null);
  const [changeoverAt, setChangeoverAt] = useState(0);
  const [results, setResults] = useState<BlockResult[]>([]);
  const [rows, setRows] = useState<AmrapBlockLog[]>([]);
  const [effort, setEffort] = useState<Effort | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const ticks = useRef(0);
  const lastBlockLeft = useRef(BLOCK_SEC);

  const active = phase === "warmup" || phase === "block" || phase === "changeover" || phase === "cooldown";
  useWakeLock(active);

  useEffect(() => {
    if (!active || pausedAt !== null) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, pausedAt]);

  // The beat plays while the workout runs and stops with a pause.
  useEffect(() => {
    sound.music(active && pausedAt === null);
    return () => sound.music(false);
  }, [active, pausedAt]);

  const circuitId = day.blocks[blockIdx];
  const circuit = day.circuits[circuitId];
  const step: Step | undefined = phase === "block" ? circuit[pos.moveIdx] : phase === "warmup" ? warmSteps[listIdx] : phase === "cooldown" ? coolSteps[listIdx] : undefined;
  const curSide: 0 | 1 = phase === "block" ? pos.side : side;
  const switching = switchUntil !== null && now < switchUntil;
  const blockLeft = secondsLeft(blockStartedAt, 0, now, BLOCK_SEC);
  const changeoverLeft = secondsLeft(changeoverAt, 0, now, CHANGEOVER_SEC);
  const stepLeft = step && step.secs > 0 && !switching ? secondsLeft(switchUntil !== null ? switchUntil : stepStartedAt, 0, now, step.secs) : 0;

  function say(text: string) {
    sound.hush();
    sound.speak(text, 250);
  }

  function beginStep(at: number) {
    setStepStartedAt(at);
    setSwitchUntil(null);
  }

  function startBlock(i: number, at: number) {
    lastBlockLeft.current = BLOCK_SEC;
    setPhase("block");
    setBlockIdx(i);
    setPos(BLOCK_START);
    setBlockStartedAt(at);
    beginStep(at);
    sound.beep(2);
    say(blockOpenLine(day, i));
  }

  function startCooldown(at: number) {
    setPhase("cooldown");
    setListIdx(0);
    setSide(0);
    beginStep(at);
    say("Cool down. " + coolSteps[0].label);
  }

  function endBlock(at: number) {
    const done = [...results, { rounds: pos.rounds, extraReps: pos.partialReps }];
    setResults(done);
    sound.beep(1, true);
    if (blockIdx < day.blocks.length - 1) {
      setPhase("changeover");
      setChangeoverAt(at);
      say("Time. Nice work. Put the bell down. Thirty seconds.");
    } else {
      startCooldown(at);
    }
  }

  function openLog(done: BlockResult[]) {
    const kg = suggestedKg(day, props.logs);
    setRows(done.map((r, i) => ({ circuit: day.blocks[i], rounds: r.rounds, extraReps: r.extraReps, kg, form: null })));
    setEffort(null);
    setPhase("log");
    sound.release();
  }

  function startSwitch(label: string, at: number) {
    setSwitchUntil(at + SWITCH_SEC * 1000);
    sound.beep(1);
    say(label);
  }

  // Done on the current move, or the timer for a timed move ran out.
  function completeCurrent(at: number) {
    if (!step || switching) return;
    ticks.current += 1;
    sound.tick(ticks.current);
    if (phase === "block") {
      const adv = completeStep(circuit, pos);
      setPos(adv.pos);
      if (adv.switchSides) {
        startSwitch(step.switchLabel, at);
        return;
      }
      beginStep(at);
      const next = circuit[adv.pos.moveIdx];
      say(adv.roundDone ? roundDoneLine(adv.pos.rounds) + ". " + next.label : next.label);
      return;
    }
    const list = phase === "warmup" ? warmSteps : coolSteps;
    if (step.sides === 2 && side === 0) {
      setSide(1);
      startSwitch(step.switchLabel, at);
      return;
    }
    const nextIdx = listIdx + 1;
    if (nextIdx < list.length) {
      setListIdx(nextIdx);
      setSide(0);
      beginStep(at);
      say(list[nextIdx].label);
      return;
    }
    if (phase === "warmup") startBlock(0, at);
    else {
      say("Session complete. Log your blocks.");
      openLog(results);
    }
  }

  // Clock-driven transitions: block end, changeover end, timed moves, side switches.
  useEffect(() => {
    if (!active || pausedAt !== null) return;
    if (phase === "block" && blockLeft <= 0) {
      endBlock(now);
      return;
    }
    if (phase === "block") {
      const cue = clockCue(lastBlockLeft.current, blockLeft);
      lastBlockLeft.current = blockLeft;
      if (cue) say(cue);
    }
    if (phase === "changeover" && changeoverLeft <= 0) {
      startBlock(blockIdx + 1, now);
      return;
    }
    if (switchUntil !== null && now >= switchUntil && step && step.secs === 0) {
      setSwitchUntil(null);
      return;
    }
    if (step && step.secs > 0 && !switching && stepLeft <= 0) completeCurrent(now);
  }, [now]);

  function start() {
    sound.unlock();
    rewindMusic();
    const at = Date.now();
    setNow(at);
    setResults([]);
    setPausedAt(null);
    setConfirmEnd(false);
    setPhase("warmup");
    setListIdx(0);
    setSide(0);
    beginStep(at);
    sound.beep(2);
    say("Warm up. " + warmSteps[0].label);
  }

  function togglePause() {
    const at = Date.now();
    if (pausedAt === null) {
      setPausedAt(at);
      sound.hush();
      return;
    }
    const shift = at - pausedAt;
    setBlockStartedAt((t) => t + shift);
    setStepStartedAt((t) => t + shift);
    setChangeoverAt((t) => t + shift);
    setSwitchUntil((t) => (t === null ? null : t + shift));
    setPausedAt(null);
    setNow(at);
  }

  // Ending early keeps the blocks already finished; with none finished it just stops.
  function endSession() {
    if (!confirmEnd) {
      setConfirmEnd(true);
      return;
    }
    sound.hush();
    setPausedAt(null);
    setConfirmEnd(false);
    if (results.length > 0) openLog(results);
    else {
      sound.release();
      setPhase("idle");
    }
  }

  function save() {
    const log: AmrapLog = { date: localDate(), dayId: day.id, blocks: rows, effort };
    props.onSave(log);
    setPhase("done");
  }

  const card: CSSProperties = { background: pal.subtle, borderRadius: 24, padding: 20, boxShadow: pal.shadow, display: "flex", flexDirection: "column", gap: 12 };
  const primary: CSSProperties = { width: "100%", minHeight: 56, borderRadius: 18, border: "none", background: AQUA, color: ON_AQUA, fontSize: 18, fontWeight: 800, cursor: "pointer" };
  const quiet: CSSProperties = { height: 40, padding: "0 16px", borderRadius: 12, border: "none", background: pal.fill, color: pal.text, fontSize: 14, fontWeight: 700, cursor: "pointer" };
  const lastLog = props.logs.find((e) => e.dayId === day.id);

  if (phase === "idle" || phase === "done") {
    return (
      <div className="kb-amrap" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div className="kb-amrap-side" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {props.header}
        </div>
        <div className="kb-amrap-title" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ fontSize: 32, lineHeight: "38px", fontWeight: 800, letterSpacing: "-0.02em", color: pal.text }}>{day.title}</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: pal.sub }}>{"20 min AMRAP · 4 × 5 min · " + String(suggestedKg(day, props.logs)) + " kg"}</div>
        </div>
        <div className="kb-amrap-body" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {phase === "done" && lastLog ? (
          <div style={{ ...card, alignItems: "center", textAlign: "center" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: AQUA }}>Saved</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{totalLine(lastLog.blocks)}</div>
            <div style={{ fontSize: 15, color: pal.sub }}>{"Target " + String(day.targetRounds * day.blocks.length) + " rounds"}</div>
          </div>
        ) : null}
        <div className="kb-amrap-plan" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {(["A", "B"] as const).map((id) => (
            <div key={id} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{"Circuit " + id}</div>
                <div style={{ fontSize: 14, color: pal.sub }}>{id === "A" ? "Blocks 1 & 3" : "Blocks 2 & 4"}</div>
              </div>
              <ol style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 6, fontSize: 17, lineHeight: "24px" }}>
                {day.circuits[id].map((s, i) => (
                  <li key={String(i)}>{s.label}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 15, lineHeight: "22px", color: pal.sub, textAlign: "center" }}>
          {"Target " + String(day.targetRounds) + " rounds per block. Form comes first: if form slips, put the bell down and rest. The clock keeps running."}
        </div>
        {lastLog && phase === "idle" ? <div style={{ fontSize: 14, color: pal.sub, textAlign: "center" }}>{"Last time: " + totalLine(lastLog.blocks) + " · " + lastLog.date}</div> : null}
        <button type="button" style={primary} onClick={start}>
          Start workout
        </button>
        </div>
      </div>
    );
  }

  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    zIndex: 50,
    background: pal.base,
    color: pal.text,
    overflowY: "auto",
    overscrollBehavior: "contain",
    boxSizing: "border-box",
    padding: "calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left))",
  };

  if (phase === "log") {
    return (
      <div style={overlay}>
        <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>Log your blocks</div>
            <div style={{ fontSize: 15, color: pal.sub }}>Full rounds plus extra reps. Sloppy reps do not count.</div>
          </div>
          {rows.map((r, i) => {
            const set = (patch: Partial<AmrapBlockLog>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={String(i)} style={card}>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{"Block " + String(i + 1) + " · Circuit " + r.circuit}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ fontSize: 13, color: pal.sub }}>Rounds</div>
                    <Stepper label={"rounds, block " + String(i + 1)} value={r.rounds} min={0} max={20} onChange={(n) => set({ rounds: n })} palette={pal} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ fontSize: 13, color: pal.sub }}>Extra reps</div>
                    <Stepper label={"extra reps, block " + String(i + 1)} value={r.extraReps} min={0} max={60} onChange={(n) => set({ extraReps: n })} palette={pal} />
                  </div>
                </div>
                <div style={{ fontSize: 13, color: pal.sub }}>Bell</div>
                <Chips label={"Bell, block " + String(i + 1)} options={KG_CHOICES.map((kg) => ({ id: kg, text: String(kg) + " kg" }))} value={r.kg} onChange={(kg) => set({ kg })} palette={pal} />
                <div style={{ fontSize: 13, color: pal.sub }}>Form score</div>
                <Chips label={"Form score, block " + String(i + 1)} options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ id: n, text: String(n) }))} value={r.form} onChange={(form) => set({ form })} palette={pal} />
              </div>
            );
          })}
          <div style={card}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>How did it feel?</div>
            <Chips
              label="Effort"
              options={[
                { id: "easy" as Effort, text: "Easy" },
                { id: "right" as Effort, text: "Right" },
                { id: "hard" as Effort, text: "Hard" },
              ]}
              value={effort}
              onChange={setEffort}
              palette={pal}
            />
          </div>
          <button type="button" style={primary} onClick={save}>
            Save workout
          </button>
        </div>
      </div>
    );
  }

  const phaseLabel =
    phase === "warmup"
      ? "Warm up · " + String(listIdx + 1) + " of " + String(warmSteps.length)
      : phase === "cooldown"
        ? "Cool down · " + String(listIdx + 1) + " of " + String(coolSteps.length)
        : phase === "changeover"
          ? "Changeover"
          : "Block " + String(blockIdx + 1) + " of 4 · Circuit " + circuitId;
  const nextUp = phase === "block" ? circuit[(pos.moveIdx + 1) % circuit.length] : undefined;
  // Sideways, the trainer's clip fills the screen and a tap anywhere is the Done button.
  const fullScreen = !!step && phase !== "changeover" && !!coachDemo(props.coach, step.name);
  const canTapDone = !!step && step.secs === 0 && !switching && pausedAt === null;

  return (
    <div style={overlay}>
      <div className="kb-amrap-run" style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="kb-amrap-top" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: AQUA }}>{phaseLabel}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={quiet} onClick={togglePause}>
              {pausedAt === null ? "Pause" : "Resume"}
            </button>
            <button type="button" style={{ ...quiet, color: confirmEnd ? "#FCA5A5" : pal.text }} onClick={endSession}>
              {confirmEnd ? "Tap to end" : "End"}
            </button>
          </div>
        </div>

        {phase === "changeover" ? (
          <div className="kb-amrap-clock" style={{ ...card, alignItems: "center", textAlign: "center", padding: 32 }}>
            <div style={{ fontSize: 88, lineHeight: "92px", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{clock(changeoverLeft)}</div>
            <div style={{ fontSize: 18, fontWeight: 600 }}>Put the bell down. Shake out. Drink.</div>
            <div style={{ fontSize: 15, color: pal.sub }}>{"Block " + String(results.length) + ": " + totalLine([results[results.length - 1]])}</div>
            <div style={{ fontSize: 15, color: pal.sub }}>{"Next: Block " + String(blockIdx + 2) + " · Circuit " + day.blocks[blockIdx + 1] + " · " + day.circuits[day.blocks[blockIdx + 1]][0].label}</div>
          </div>
        ) : null}

        {phase === "block" ? (
          <div className="kb-amrap-clock" style={{ ...card, alignItems: "center", textAlign: "center" }}>
            <div style={{ fontSize: 88, lineHeight: "92px", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{clock(blockLeft)}</div>
            <div style={{ fontSize: 17, color: pal.sub }}>
              {"Round " + String(pos.rounds + 1) + " · " + String(pos.rounds) + " done · target " + String(day.targetRounds)}
            </div>
          </div>
        ) : null}

        {step && phase !== "changeover" ? (
          <div className={"kb-amrap-move" + (fullScreen ? " kb-full-on" : "")} style={{ ...card, gap: 16 }}>
            <SessionDemo name={step.name} muscleSrc={props.muscleSrc(step.name)} coach={props.coach} playing={pausedAt === null} />
            {fullScreen ? (
              <button type="button" className="kb-full-hud" onClick={() => (canTapDone ? completeCurrent(Date.now()) : undefined)} aria-label={canTapDone ? "Done, " + step.label : step.label}>
                <span className="kb-full-tag kb-full-name">{step.label}</span>
                <span className="kb-full-tag kb-full-time">{phase === "block" ? clock(blockLeft) : phaseLabel}</span>
                <span className="kb-full-tag kb-full-reps">{switching ? step.switchLabel : step.secs > 0 ? clock(stepLeft) : "Tap when done"}</span>
                {pausedAt !== null ? <span className="kb-full-tag kb-full-paused">Paused · Turn upright to resume</span> : null}
              </button>
            ) : null}
            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 800, letterSpacing: "-0.01em" }}>{step.label}</div>
              {step.sides === 2 ? <div style={{ fontSize: 17, fontWeight: 700, color: AQUA }}>{switching ? step.switchLabel : curSide === 0 ? "First side" : "Second side"}</div> : null}
              {switching ? (
                <div style={{ fontSize: 48, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{String(Math.ceil(((switchUntil as number) - now) / 1000))}</div>
              ) : step.secs > 0 ? (
                <div style={{ fontSize: 48, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{clock(stepLeft)}</div>
              ) : null}
            </div>
            {step.secs === 0 && !switching ? (
              <button type="button" style={primary} onClick={() => completeCurrent(Date.now())} disabled={pausedAt !== null}>
                Done
              </button>
            ) : null}
            {nextUp && !switching ? <div style={{ fontSize: 14, color: pal.sub, textAlign: "center" }}>{"Up next: " + nextUp.label}</div> : null}
          </div>
        ) : null}
        {pausedAt !== null ? <div className="kb-amrap-note" style={{ fontSize: 15, color: pal.sub, textAlign: "center" }}>Paused. The clock is stopped.</div> : null}
      </div>
    </div>
  );
}

function localDate(): string {
  const d = new Date();
  return String(d.getFullYear()) + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
