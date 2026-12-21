import { SCHEMA_VERSION, hashString } from './rules.js';

// A frame is two signed, fixed-point coordinates and one facing/ground flag.
// The trace is visual only, and can be indexed directly by simulation tick.
const FRAME_CHARS = 9;
const UNITS = 64;
const ORIGIN = 0x8000;
const MAX_TICKS = 200000;
const MAX_SAVE_CHARS = 2_400_000;

export function routeKey(level, mode) {
  const rules = JSON.stringify([SCHEMA_VERSION, level.seed, level.ascii, level.moveLimit || null, level.timeLimit || null]);
  return `${mode}/${level.id}/${hashString(rules).toString(16).padStart(8, '0')}`;
}

export function encodePose(player) {
  const coord = (value) => (Math.round(value * UNITS) + ORIGIN).toString(16).padStart(4, '0');
  const flags = (player.face < 0 ? 1 : 0) | (player.onGround ? 2 : 0);
  return coord(player.x) + coord(player.y) + flags;
}

export function traceLength(frames) { return frames.length / FRAME_CHARS; }

export function appendPose(frames, player) {
  return traceLength(frames) <= MAX_TICKS ? frames + encodePose(player) : frames;
}

export function sliceTrace(frames, length) { return frames.slice(0, Math.max(0, length) * FRAME_CHARS); }

export function validTrace(frames) {
  return typeof frames === 'string' && frames.length >= FRAME_CHARS &&
    frames.length % FRAME_CHARS === 0 && traceLength(frames) <= MAX_TICKS + 1 && /^[0-9a-f]+$/.test(frames);
}

export function poseAt(record, tick) {
  if (!record || tick < record.start) return null;
  const at = (tick - record.start) * FRAME_CHARS;
  const { frames } = record;
  if (at + FRAME_CHARS > frames.length) return null;
  const flags = Number(frames[at + 8]);
  return {
    x: (parseInt(frames.slice(at, at + 4), 16) - ORIGIN) / UNITS,
    y: (parseInt(frames.slice(at + 4, at + 8), 16) - ORIGIN) / UNITS,
    face: flags & 1 ? -1 : 1,
    onGround: Boolean(flags & 2),
  };
}

export function mergeGhosts(a, b) {
  const tracks = new Map();
  for (const doc of [a, b]) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) continue;
    for (const [key, record] of Object.entries(doc)) {
      if (!/^[a-z-]+\/[a-z0-9-]+\/[a-f0-9]{8}$/.test(key) || !record ||
        !Number.isSafeInteger(record.start) || record.start < 0 ||
        !Number.isFinite(record.at) || record.at < 0 || !validTrace(record.frames)) continue;
      const prev = tracks.get(key);
      if (!prev || record.at > prev.at ||
        (record.at === prev.at && (record.start < prev.start || (record.start === prev.start && record.frames > prev.frames)))) {
        tracks.set(key, { start: record.start, frames: record.frames, at: record.at });
      }
    }
  }
  let remaining = MAX_SAVE_CHARS;
  const kept = [];
  for (const entry of [...tracks].sort(([ak, a], [bk, b]) => b.at - a.at || ak.localeCompare(bk))) {
    if (entry[1].frames.length > remaining) continue;
    remaining -= entry[1].frames.length;
    kept.push(entry);
  }
  return Object.fromEntries(kept);
}
