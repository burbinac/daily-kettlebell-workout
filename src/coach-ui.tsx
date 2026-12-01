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
    const keepInside = () => {
      if (!v.seeking && (v.currentTime >= timing.loopEnd || v.currentTime < timing.loopStart)) toStart();
    };
    if (v.readyState >= 1) toStart();
    v.addEventListener("loadedmetadata", toStart);
    // Backups for when frame callbacks pause (hidden tab, seek): the browser's own time events.
    v.addEventListener("timeupdate", keepInside);
    v.addEventListener("seeked", keepInside);
    const stop = watchFrames(v, keepInside);
    return () => {
      stop();
      v.removeEventListener("loadedmetadata", toStart);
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

function CoachLoop(props: { clip: CoachClip; label: string; strip?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  useLoopWindow(ref, props.clip.timing, props.clip.src);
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
    const pending = v.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(() => setNeedsTap(true));
    }
  }, [props.clip.src]);
  return (
    <div className={"kb-coach-frame" + (props.strip ? " kb-coach-strip" : "")}>
      <video
        key={props.clip.src}
        ref={ref}
        src={props.clip.src}
        poster={props.clip.poster}
        autoPlay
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
export function SessionDemo(props: { name: string; muscleSrc: string; coach: CoachId; strip?: boolean }) {
  const clip = coachDemo(props.coach, props.name);
  if (!clip) {
    if (props.strip) return null;
    return <FormDemo name={props.name} src={props.muscleSrc} />;
  }
  return <CoachLoop clip={clip} strip={props.strip} label={props.name + " demonstrated by the " + coachLabel(props.coach).toLowerCase() + " coach"} />;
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

export function CoachIntro(props: { coach: CoachId }) {
  const clip = coachIntro(props.coach);
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  useEffect(() => {
    setPlaying(false);
    setSound(false);
    const v = ref.current;
    if (v) {
      v.pause();
      v.muted = true;
      try {
        v.currentTime = 0;
      } catch {
        // not loaded yet
      }
    }
  }, [props.coach]);
  if (!clip) return null;
  function playMutedOrNot(withSound: boolean) {
    const v = ref.current;
    if (!v) return;
    v.muted = !withSound;
    const pending = v.play();
    if (pending && typeof pending.then === "function") {
      pending.then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }
  return (
    <div className="kb-coach-intro">
      <div className="kb-coach-frame">
        <video
          ref={ref}
          src={clip.src}
          poster={clip.poster}
          playsInline
          preload="metadata"
          muted={!sound}
          aria-label="Female coach introduction"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      </div>
      <div className="kb-coach-intro-bar">
        <button
          type="button"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            if (v.paused) playMutedOrNot(sound);
            else v.pause();
          }}
        >
          {playing ? "Pause intro" : "Play intro"}
        </button>
        <button
          type="button"
          aria-pressed={sound}
          onClick={() => {
            const next = !sound;
            setSound(next);
            const v = ref.current;
            if (!v) return;
            v.muted = !next;
            if (next && v.paused) playMutedOrNot(true);
          }}
        >
          {sound ? "Mute" : "Unmute"}
        </button>
      </div>
    </div>
  );
}
