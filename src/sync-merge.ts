// Merge rules for cloud sync. Data only, no storage or network.
// Decides which keys are mirrored, how two copies combine, and how removals are
// remembered so an entry deleted on one device does not return from another.

export const DELETED_KEY = "kettlebell-sync-deleted-v1";

const JSON_KEYS = [
  "kettlebell-weight-log-v1",
  "kettlebell-trained-days-v1",
  "kettlebell-session-times-v1",
  "kettlebell-settings-v1",
  "kettlebell-swaps-v1",
  "kettlebell-session-log-v1",
  "kettlebell-amrap-log-v1",
];

// The app stores these as plain text, not JSON.
const TEXT_KEYS = ["kettlebell-track-v1", "kettlebell-bell-kg-v1", "kettlebell-weight-unit-v1"];

export const KEYS = [...JSON_KEYS, ...TEXT_KEYS];

export type Blob = Record<string, unknown>;

// Per key, the ids of list entries the user removed.
export type Deleted = Record<string, string[]>;

const MAX_DELETED = 500;

export function decode(key: string, raw: string): unknown {
  if (TEXT_KEYS.indexOf(key) >= 0) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function encode(key: string, value: unknown): string {
  return TEXT_KEYS.indexOf(key) >= 0 ? String(value) : JSON.stringify(value);
}

// Identity of a value that ignores property order. The cloud copy can come back
// with its properties reordered, and the same entry must still count as the same.
export function idOf(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(idOf).join(",") + "]";
  if (value && typeof value === "object") {
    const rec = value as Record<string, unknown>;
    const parts = Object.keys(rec)
      .filter((k) => rec[k] !== undefined)
      .sort()
      .map((k) => JSON.stringify(k) + ":" + idOf(rec[k]));
    return "{" + parts.join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

export function parseDeleted(raw: unknown): Deleted {
  const out: Deleted = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const rec = raw as Record<string, unknown>;
  Object.keys(rec).forEach((k) => {
    const ids = rec[k];
    if (Array.isArray(ids)) out[k] = ids.filter((id): id is string => typeof id === "string");
  });
  return out;
}

function unique(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

// Call when a list is saved. Entries that left the list are remembered as removed;
// entries that are back in the list are forgotten.
export function noteRemovals(deleted: Deleted, key: string, before: unknown, after: unknown): Deleted {
  if (!Array.isArray(before) || !Array.isArray(after)) return deleted;
  const kept = new Set(after.map(idOf));
  const removed = before.map(idOf).filter((id) => !kept.has(id));
  const prior = deleted[key] || [];
  const stillGone = prior.filter((id) => !kept.has(id));
  if (removed.length === 0 && stillGone.length === prior.length) return deleted;
  return { ...deleted, [key]: unique([...stillGone, ...removed]).slice(-MAX_DELETED) };
}

function mergeDeleted(local: Deleted, remote: Deleted): Deleted {
  const out: Deleted = {};
  unique([...Object.keys(local), ...Object.keys(remote)]).forEach((k) => {
    out[k] = unique([...(remote[k] || []), ...(local[k] || [])]).slice(-MAX_DELETED);
  });
  return out;
}

function mergeList(key: string, local: unknown[], remote: unknown[], gone: Set<string>): unknown[] {
  const seen = new Set<string>();
  const out: unknown[] = [];
  [...local, ...remote].forEach((x) => {
    const id = idOf(x);
    if (seen.has(id) || gone.has(id)) return;
    seen.add(id);
    out.push(x);
  });
  if (key === "kettlebell-trained-days-v1") (out as string[]).sort();
  return out;
}

function mergeValue(key: string, local: unknown, remote: unknown, gone: Set<string>): unknown {
  if (local === undefined) return Array.isArray(remote) ? mergeList(key, [], remote, gone) : remote;
  if (remote === undefined) return Array.isArray(local) ? mergeList(key, local, [], gone) : local;
  if (Array.isArray(local) && Array.isArray(remote)) return mergeList(key, local, remote, gone);
  if (local && remote && typeof local === "object" && typeof remote === "object") {
    const l = local as Record<string, unknown>;
    const r = remote as Record<string, unknown>;
    const out: Record<string, unknown> = { ...r, ...l };
    if (key === "kettlebell-session-times-v1") {
      Object.keys(r).forEach((k) => {
        out[k] = Math.max(Number(l[k] || 0), Number(r[k] || 0));
      });
    }
    return out;
  }
  return local;
}

// Combines this browser's copy with the cloud copy. Nothing is dropped unless the
// user removed it on one of the two sides.
export function merge(local: Blob, remote: Blob): Blob {
  const deleted = mergeDeleted(parseDeleted(local[DELETED_KEY]), parseDeleted(remote[DELETED_KEY]));
  const out: Blob = {};
  KEYS.forEach((k) => {
    const v = mergeValue(k, local[k], remote[k], new Set(deleted[k] || []));
    if (v !== undefined) out[k] = v;
  });
  if (Object.keys(deleted).length > 0) out[DELETED_KEY] = deleted;
  return out;
}

export function hasData(b: Blob): boolean {
  return KEYS.some((k) => {
    const v = b[k];
    if (Array.isArray(v)) return v.length > 0;
    if (v && typeof v === "object") return Object.keys(v as object).length > 0;
    return v !== undefined && v !== null;
  });
}
