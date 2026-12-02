// The app's own beat, played quietly under a running session.
// music/gym-beat.mp3 is 64 seconds of music followed by its first second again, so repeating
// the stretch between LOOP_START and LOOP_END is exactly one pass with no gap or click.
const MUSIC_KEY = "kettlebell-music-v1";
const MUSIC_URL = "music/gym-beat.mp3";
const LOOP_START = 0.5;
const LOOP_END = 64.5;
const VOLUME = 0.25;

let beat: AudioBuffer | null = null;
let loading: Promise<AudioBuffer | null> | null = null;
let source: AudioBufferSourceNode | null = null;
let wanted = false;
let startedAt = 0;
let resumeFrom = LOOP_START;

export function loadMusic(): boolean {
  try {
    return localStorage.getItem(MUSIC_KEY) !== "0";
  } catch {
    return true;
  }
}

export function saveMusic(on: boolean) {
  try {
    localStorage.setItem(MUSIC_KEY, on ? "1" : "0");
  } catch {
    // not saved, still applies for this visit
  }
}

function loadBeat(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (beat) return Promise.resolve(beat);
  if (!loading) {
    loading = fetch(MUSIC_URL)
      .then((res) => {
        if (!res.ok) throw new Error("music file missing");
        return res.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buf) => {
        beat = buf;
        return buf;
      })
      .catch(() => {
        // No music is better than a broken session: let the next start try again.
        loading = null;
        return null;
      });
  }
  return loading;
}

// Where in the loop the music is right now, so a pause picks up where it left off.
function loopPosition(ctx: AudioContext): number {
  const played = resumeFrom - LOOP_START + (ctx.currentTime - startedAt);
  return LOOP_START + (played % (LOOP_END - LOOP_START));
}

export function startMusic(ctx: AudioContext | null) {
  wanted = true;
  if (!ctx || source) return;
  loadBeat(ctx).then((buf) => {
    if (!buf || !wanted || source) return;
    const gain = ctx.createGain();
    gain.gain.value = VOLUME;
    gain.connect(ctx.destination);
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.loop = true;
    node.loopStart = LOOP_START;
    node.loopEnd = LOOP_END;
    node.connect(gain);
    node.start(0, resumeFrom);
    startedAt = ctx.currentTime;
    source = node;
  });
}

export function stopMusic(ctx: AudioContext | null) {
  wanted = false;
  if (!source) return;
  if (ctx) resumeFrom = loopPosition(ctx);
  try {
    source.stop();
  } catch {
    // already stopped
  }
  source.disconnect();
  source = null;
}

// A new session starts the beat from the top instead of from the last pause.
export function rewindMusic() {
  resumeFrom = LOOP_START;
}
