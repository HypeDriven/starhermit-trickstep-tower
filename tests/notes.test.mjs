// Step notes: the first death to each trap kind yields one note, driven by
// real rules deaths; the seen set survives normalize / mergeSaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, step } from '../src/rules.js';
import { takeStepNote } from '../src/notes.js';
import * as S from '../src/save.js';

const SPIKES = {
  id: 'notes-spikes', seed: 1, par: { ticks: 200, moves: 30 },
  ascii: ['..........', '..........', '..........', '.S..^...E.', '##########'].join('\n'),
};
const PIT = {
  id: 'notes-pit', seed: 1, par: { ticks: 200, moves: 30 },
  ascii: ['..........', '..........', '.S........', '###.....E.'].join('\n'),
};

function deaths(level, n) {
  const s = createState(level), evs = [];
  while (evs.length < n && s.tick < 2000) for (const e of step(s, { move: 1, jump: 0 })) if (e.t === 'death') evs.push(e);
  return evs;
}

test('first spike death notes once; the second does not', () => {
  const seen = {};
  const [a, b] = deaths(SPIKES, 2);
  assert.equal(a.why, 'spikes');
  assert.equal(takeStepNote(seen, a), 'trapSpikes');
  assert.equal(takeStepNote(seen, b), null);
  assert.deepEqual(seen, { spikes: true });
});

test('a fall is its own note, independent of spikes', () => {
  const seen = { spikes: true };
  const [f] = deaths(PIT, 1);
  assert.equal(f.why, 'fell');
  assert.equal(takeStepNote(seen, f), 'trapFall');
  assert.equal(takeStepNote(seen, f), null);
});

test('non-death and unknown events give no note', () => {
  const seen = {};
  assert.equal(takeStepNote(seen, { t: 'gear' }), null);
  assert.equal(takeStepNote(seen, { t: 'death', why: 'toString' }), null);
  assert.equal(takeStepNote(null, { t: 'death', why: 'spikes' }), null);
  assert.deepEqual(seen, {});
});

test('notesSeen is saved, merged as a union, and old saves still load', () => {
  assert.deepEqual(S.normalize({ progress: { clears: 2 } }).progress.notesSeen, {});
  const m = S.mergeSaves({ progress: { notesSeen: { spikes: true } } }, { progress: { notesSeen: { fell: true, junk: 1 } } });
  assert.deepEqual(m.progress.notesSeen, { spikes: true, fell: true });
  assert.equal(S.normalize({ progress: { notesSeen: 'x' } }).progress.notesSeen && Object.keys(S.normalize({ progress: { notesSeen: 'x' } }).progress.notesSeen).length, 0);
});
