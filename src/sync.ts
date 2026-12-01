// Optional cloud copy of workout progress for signed-in users.
// Local storage stays the source the app reads from; this module mirrors selected
// keys to the kb_progress row (one row per user, protected by RLS).
// One browser shows one account at a time: when a different account signs in, its
// cloud copy replaces what is here, and unsaved changes of the previous account are
// parked until that account signs in again. Progress photos are not mirrored.
import { supabase } from "./supabase";
import { DELETED_KEY, KEYS, decode, encode, hasData, idOf, merge, noteRemovals, parseDeleted } from "./sync-merge";
import type { Blob } from "./sync-merge";

const META_KEY = "kettlebell-sync-meta-v1";
const PARKED_KEY = "kettlebell-sync-parked-v1";
const STORED_KEYS = [...KEYS, DELETED_KEY];

interface Meta {
  uid: string;
  lastSync: string;
  dirty: boolean;
}

const rawSet = Storage.prototype.setItem;
let currentUid = "";
let timer: number | undefined;
let applying = false;

function readMeta(): Meta | null {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const m = JSON.parse(raw);
    if (m && typeof m.uid === "string") return { uid: m.uid, lastSync: String(m.lastSync || ""), dirty: !!m.dirty };
  } catch {
    // ignore
  }
  return null;
}

function writeMeta(m: Meta) {
  try {
    rawSet.call(localStorage, META_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
}

function readLocal(): Blob {
  const out: Blob = {};
  STORED_KEYS.forEach((k) => {
    try {
      const raw = localStorage.getItem(k);
      if (raw === null) return;
      const value = decode(k, raw);
      if (value !== undefined) out[k] = value;
    } catch {
      // skip unreadable key
    }
  });
  return out;
}

// Writes values to local storage; returns true when anything changed.
function applyLocal(b: Blob): boolean {
  let changed = false;
  applying = true;
  try {
    STORED_KEYS.forEach((k) => {
      if (b[k] === undefined) return;
      const raw = localStorage.getItem(k);
      if (raw !== null && idOf(decode(k, raw)) === idOf(b[k])) return;
      rawSet.call(localStorage, k, encode(k, b[k]));
      changed = true;
    });
  } finally {
    applying = false;
  }
  return changed;
}

// Removes the mirrored keys; returns true when anything was there.
function clearLocal(): boolean {
  let changed = false;
  STORED_KEYS.forEach((k) => {
    if (localStorage.getItem(k) === null) return;
    localStorage.removeItem(k);
    changed = true;
  });
  return changed;
}

function readParked(): Record<string, Blob> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PARKED_KEY) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, Blob>;
  } catch {
    // ignore
  }
  return {};
}

function writeParked(all: Record<string, Blob>): boolean {
  try {
    rawSet.call(localStorage, PARKED_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// Makes room for a different account. Returns false when the previous account's
// unsaved changes could not be kept, in which case nothing is removed.
function handOver(previous: Meta): boolean {
  if (previous.dirty) {
    const local = readLocal();
    if (hasData(local) && !writeParked({ ...readParked(), [previous.uid]: local })) return false;
  }
  return true;
}

function takeParked(uid: string): Blob | null {
  const all = readParked();
  const mine = all[uid];
  if (!mine) return null;
  delete all[uid];
  writeParked(all);
  return mine;
}

async function push(uid: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("kb_progress")
    .upsert({ user_id: uid, data: readLocal(), updated_at: now })
    .select("updated_at")
    .single();
  if (error || !data) return false;
  writeMeta({ uid, lastSync: String(data.updated_at), dirty: false });
  return true;
}

function schedulePush() {
  if (!currentUid) return;
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = undefined;
    if (currentUid) void push(currentUid);
  }, 2000);
}

function recordRemovals(key: string, before: string | null, after: string) {
  if (before === null) return;
  try {
    const deleted = parseDeleted(decode(DELETED_KEY, localStorage.getItem(DELETED_KEY) || "{}"));
    const next = noteRemovals(deleted, key, decode(key, before), decode(key, after));
    if (next !== deleted) rawSet.call(localStorage, DELETED_KEY, JSON.stringify(next));
  } catch {
    // the save itself already succeeded
  }
}

// Watch the app's own saves so changes are mirrored without touching App.tsx.
Storage.prototype.setItem = function (key: string, value: string) {
  const mirrored = this === window.localStorage && !applying && KEYS.indexOf(key) >= 0;
  const before = mirrored ? this.getItem(key) : null;
  rawSet.call(this, key, value);
  if (!mirrored) return;
  recordRemovals(key, before, value);
  const m = readMeta();
  if (m) writeMeta({ ...m, dirty: true });
  schedulePush();
};

window.addEventListener("online", () => {
  const m = readMeta();
  if (currentUid && m && m.uid === currentUid && m.dirty) schedulePush();
});

// Called when a session appears. Returns true if local data changed and the app should reload.
export async function startSync(uid: string): Promise<boolean> {
  let meta = readMeta();
  let changed = false;
  if (meta && meta.uid !== uid) {
    // A different account used this browser. Its data must not end up in this one.
    if (!handOver(meta)) return false;
    changed = clearLocal();
    meta = { uid, lastSync: "", dirty: false };
    writeMeta(meta);
  }
  currentUid = uid;
  const parked = takeParked(uid);
  if (parked) {
    changed = applyLocal(merge(readLocal(), parked)) || changed;
    meta = { uid, lastSync: meta ? meta.lastSync : "", dirty: true };
    writeMeta(meta);
  }
  const { data, error } = await supabase.from("kb_progress").select("data, updated_at").eq("user_id", uid).maybeSingle();
  if (error) return changed; // offline or blocked: keep working locally
  if (!data) {
    await push(uid);
    return changed;
  }
  const local = readLocal();
  const remote = (data.data || {}) as Blob;
  const remoteAt = String(data.updated_at);
  if (meta && !meta.dirty && meta.lastSync) {
    if (meta.lastSync === remoteAt) return changed;
    // Nothing new here since the last sync: take the newer cloud copy.
    changed = applyLocal(remote) || changed;
    writeMeta({ uid, lastSync: remoteAt, dirty: false });
    return changed;
  }
  // First sync on this browser, or both sides changed: merge, keeping entries from both.
  const merged = hasData(local) ? merge(local, remote) : remote;
  changed = applyLocal(merged) || changed;
  writeMeta({ uid, lastSync: remoteAt, dirty: true });
  await push(uid);
  return changed;
}

// Sends any unsaved changes now. Used before signing out.
export async function flushSync(): Promise<void> {
  if (!currentUid) return;
  const m = readMeta();
  if (!timer && !(m && m.uid === currentUid && m.dirty)) return;
  if (timer) window.clearTimeout(timer);
  timer = undefined;
  try {
    await push(currentUid);
  } catch {
    // stays marked unsaved and is parked or retried later
  }
}

export function stopSync() {
  currentUid = "";
  if (timer) window.clearTimeout(timer);
  timer = undefined;
}
