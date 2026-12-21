'use strict';

// Trickstep Tower — step notes (pure).
// The first time a trap kills the climber, a one-line note names what the step
// did. The set of trap kinds already noted lives in progress.notesSeen
// ({ spikes: true, fell: true }), so each note shows once per save.

/** Trap kinds a 'death' event can carry (rules.js `why`) → the existing strings key. */
export const NOTE_KEYS = { spikes: 'trapSpikes', fell: 'trapFall' };

/**
 * The note for a death event, if this trap kind has not been noted yet.
 * Marks it in `notesSeen` (mutated) and returns the strings key, else null.
 */
export function takeStepNote(notesSeen, ev) {
  if (!ev || ev.t !== 'death' || !Object.prototype.hasOwnProperty.call(NOTE_KEYS, ev.why)) return null;
  if (!notesSeen || typeof notesSeen !== 'object' || notesSeen[ev.why]) return null;
  notesSeen[ev.why] = true;
  return NOTE_KEYS[ev.why];
}
