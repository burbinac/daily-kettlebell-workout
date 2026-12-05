// Coach portraits, the looping swing demo, and the optional intro.
// Moves without a clip keep the two-pose muscle crossfade from FormDemo.
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { FormDemo } from "./beginner";
import { COACHES, coachDemo, coachIntro, coachLabel, loadTiming } from "./coach";
import type { ClipTiming, CoachClip, CoachId, TimingManifest } from "./coach";

// Loads coaches/timing.json once and re-renders the caller when it arrives, so new clips appear.
export function useCoachTiming(): TimingManifest | null {
  const [timing, setTiming] = useState<TimingManifest | null>(null);
  useEffect(() => {
    let live = true;
    loadTiming().then((t) => {
      if (live) setTiming(t);
    });
    return () => {
      live = false;
    };
  }, []);
  return timing;
}

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

// Runs onFrame on every decoded video frame, or every screen frame where Safari lacks
// requestVideoFrameCallback. Returns a stop function.
function watchFrames(video: FrameVideo, onFrame: () => void): () => void {
  let id = 0;
  let stopped = false;
  const useVideoFrames = typeof video.requestVideoFrameCallback === "function";
  const next = () => {
    if (stopped) return;
    onFrame();
    id = useVideoFrames && video.requestVideoFrameCallback ? video.requestVideoFrameCallback(next) : requestAnimationFrame(next);
  };
  next();
  return () => {
    stopped = true;
    if (useVideoFrames && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(id);
    else cancelAnimationFrame(id);
  };
}

// Holds playback inside [loopStart, loopEnd] so the coach and any rep count stay frame-locked.
function useLoopWindow(ref: { current: HTMLVideoElement | null }, timing: ClipTiming | undefined, src: string) {
  useEffect(() => {
    const v = ref.current as FrameVideo | null;
    if (!v || !timing) return;
    const toStart = () => {
      try {
        v.currentTime = timing.loopStart;
      } catch {
        // metadata not loaded yet
      }
    };
    // Seeks only when playback is outside the window. A seek on a clip that has not played yet makes
    // iPhone Safari drop the poster and show black, so a clip already at its loop start is left alone.
    // A window that spans the whole clip is left to the video's own loop: a second seek at the wrap,
    // right as the rep beeps, makes iPhone Safari flash black.
    const wholeClip = () => timing.loopStart <= 0.05 && v.duration > 0 && timing.loopEnd >= v.duration - 0.05;
    const keepInside = () => {
      if (wholeClip()) return;
      if (!v.seeking && (v.currentTime >= timing.loopEnd || v.currentTime < timing.loopStart)) toStart();
    };
    if (v.readyState >= 1) keepInside();
    v.addEventListener("loadedmetadata", keepInside);
    // Backups for when frame callbacks pause (hidden tab, seek): the browser's own time events.
    v.addEventListener("timeupdate", keepInside);
    v.addEventListener("seeked", keepInside);
    const stop = watchFrames(v, keepInside);
    return () => {
      stop();
      v.removeEventListener("loadedmetadata", keepInside);
      v.removeEventListener("timeupdate", keepInside);
      v.removeEventListener("seeked", keepInside);
    };
  }, [src, timing]);
}

export function CoachPicker(props: { coach: CoachId; onChange: (id: CoachId) => void; compact?: boolean }) {
  return (
    <div className={"kb-coach-pick" + (props.compact ? " kb-coach-pick-compact" : "")}>
      {props.compact ? null : <div className="kb-coach-kicker">AI coach</div>}
      <div className="kb-coach-options" role="group" aria-label="AI coach">
        {COACHES.map((opt) => {
          const on = props.coach === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={"kb-coach-opt" + (on ? " kb-on" : "")}
              aria-pressed={on}
              onClick={() => props.onChange(opt.id)}
            >
              <img src={opt.portrait} alt="" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// How many rep peaks the video passed going from time `from` to time `to`, across a loop restart if there was one.
function peaksPassed(peaks: number[], from: number, to: number): number {
  if (to >= from) return peaks.filter((p) => p > from && p <= to).length;
  return peaks.filter((p) => p > from || p <= to).length;
}

// In a session the clip is the clock for the rep count: `playing` pauses it with the session,
// `leadSec` holds the first frame while the coach names the move, `rate` speeds up a slowly filmed clip,
// and `onRep` fires as each rep lands.
function CoachLoop(props: { clip: CoachClip; label: string; strip?: boolean; playing?: boolean; leadSec?: number; rate?: number; onRep?: () => void }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  const [leadOver, setLeadOver] = useState(!props.leadSec);
  const onRep = useRef(props.onRep);
  onRep.current = props.onRep;
  useLoopWindow(ref, props.clip.timing, props.clip.src);
  useEffect(() => {
    if (!props.leadSec) return;
    const id = setTimeout(() => setLeadOver(true), props.leadSec * 1000);
    return () => clearTimeout(id);
  }, [props.clip.src]);
  const peaks = props.clip.timing ? props.clip.timing.repPeaks : undefined;
  useEffect(() => {
    const v = ref.current;
    if (!v || !peaks || peaks.length === 0 || !props.onRep) return;
    let last = v.currentTime;
    return watchFrames(v, () => {
      const now = v.currentTime;
      if (now === last || v.seeking) return;
      const n = peaksPassed(peaks, last, now);
      last = now;
      for (let i = 0; i < n; i++) if (onRep.current) onRep.current();
    });
  }, [props.clip.src, peaks]);
  const hold = props.playing === false || !leadOver;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.defaultPlaybackRate = props.rate || 1;
    v.playbackRate = props.rate || 1;
  }, [props.clip.src, props.rate]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setNeedsTap(true);
      return;
    }
    setNeedsTap(false);
    if (hold) {
      v.pause();
      return;
    }
    const pending = v.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(() => setNeedsTap(true));
    }
  }, [props.clip.src, hold]);
  return (
    <div className={"kb-coach-frame" + (props.strip ? " kb-coach-strip" : "")}>
      <img className="kb-coach-poster" src={props.clip.poster} alt="" aria-hidden="true" decoding="sync" />
      <video
        key={props.clip.src}
        ref={ref}
        src={props.clip.src}
        poster={props.clip.poster}
        autoPlay={!hold}
        loop
        muted
        playsInline
        preload="auto"
        aria-label={props.label}
      />
      {needsTap ? (
        <button
          type="button"
          className="kb-coach-play"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            v.muted = true;
            const pending = v.play();
            if (pending && typeof pending.then === "function") pending.then(() => setNeedsTap(false)).catch(() => undefined);
          }}
        >
          Play demo
        </button>
      ) : null}
    </div>
  );
}

// Guided session: the coach clip when this move has one, otherwise the muscle crossfade.
export function SessionDemo(props: { name: string; muscleSrc: string; coach: CoachId; strip?: boolean; playing?: boolean; leadSec?: number; rate?: number; onRep?: () => void }) {
  const clip = coachDemo(props.coach, props.name);
  if (!clip) {
    if (props.strip) return null;
    return <FormDemo name={props.name} src={props.muscleSrc} />;
  }
  return <CoachLoop clip={clip} strip={props.strip} playing={props.playing} leadSec={props.leadSec} rate={props.rate} onRep={props.onRep} label={props.name + " demonstrated by the " + coachLabel(props.coach).toLowerCase() + " coach"} />;
}

// Library and workout step: Coach video or the muscle illustration.
export function ChoicePreview(props: {
  name: string;
  muscleSrc: string;
  coach: CoachId;
  photo?: ReactNode;
  forceVideo?: boolean;
}) {
  const clip = coachDemo(props.coach, props.name);
  const [mode, setMode] = useState<"video" | "muscle" | "photo">("video");
  useEffect(() => {
    setMode("video");
  }, [props.coach, props.name]);
  if (!clip) return null;
  const view = props.forceVideo ? "video" : mode;
  const btn = (id: "video" | "muscle" | "photo", label: string) => (
    <button key={id} type="button" className={view === id ? "kb-on" : ""} aria-pressed={view === id} onClick={() => setMode(id)}>
      {label}
    </button>
  );
  return (
    <div className="kb-choice">
      {props.forceVideo ? null : (
        <div className="kb-media-toggle" role="group" aria-label={props.name + " preview"}>
          {btn("video", "Coach video")}
          {btn("muscle", "Muscle illustration")}
          {props.photo ? btn("photo", "Photo") : null}
        </div>
      )}
      {view === "photo" && props.photo ? props.photo : view === "muscle" ? <FormDemo name={props.name} src={props.muscleSrc} /> : <CoachLoop clip={clip} label={props.name + " demonstrated by the " + coachLabel(props.coach).toLowerCase() + " coach"} />}
    </div>
  );
}

const COACH_NAME: Record<CoachId, string> = { female: "Lía", male: "Leo" };

// Home hero: the trainer fills the top of the screen, with today's workout over the picture.
// Tapping Play intro plays the intro with sound in place; the small portraits switch trainer.
export function TrainerHero(props: { coach: CoachId; onCoach: (id: CoachId) => void; today: string }) {
  const clip = coachIntro(props.coach);
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setPlaying(false);
    const v = ref.current;
    if (v) v.pause();
  }, [props.coach]);
  function togglePlay() {
    const v = ref.current;
    if (!v) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    v.muted = false;
    const pending = v.play();
    if (pending && typeof pending.catch === "function") pending.catch(() => setPlaying(false));
  }
  return (
    <div className="kb-hero">
      <video
        key={clip.src}
        ref={ref}
        src={clip.src}
        poster={clip.poster}
        playsInline
        preload="metadata"
        aria-label={COACH_NAME[props.coach] + " introduction"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="kb-hero-switch" role="group" aria-label="Trainer">
        {COACHES.map((opt) => (
          <button key={opt.id} type="button" className={props.coach === opt.id ? "kb-on" : ""} aria-pressed={props.coach === opt.id} aria-label={COACH_NAME[opt.id]} onClick={() => props.onCoach(opt.id)}>
            <img src={opt.portrait} alt="" />
          </button>
        ))}
      </div>
      <button type="button" className="kb-hero-play" onClick={togglePlay}>
        {playing ? "Pause" : "Meet " + COACH_NAME[props.coach]}
      </button>
      <div className="kb-hero-text">
        <div className="kb-hero-name">{COACH_NAME[props.coach]}</div>
        <div className="kb-hero-today">{props.today}</div>
      </div>
    </div>
  );
}

