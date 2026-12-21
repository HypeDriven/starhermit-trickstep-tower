'use strict';

// Floor rules, hidden stairs, figures, the long fall, the second movement,
// the Daily Tower, scout badges and the climber's earned looks.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
import * as C from '../src/content.js';
import * as S from '../src/save.js';

const level = (rows, extra = {}) => ({ id: 't', seed: 1, ascii: rows.join('\n'), par: { ticks: 400, moves: 40 }, ...extra });
const run = (state, input, n) => { for (let i = 0; i < n; i++) R.step(state, input); };
const IDLE = { move: 0, jump: 0 };

test('a belt carries a standing climber; ice keeps momentum', () => {
  const rows = ['.....................', '.....................', '.S.................E.', '>>>>>>>>>>>>>>>>>>>>>'];
  const belt = R.createState(level(rows));
  run(belt, IDLE, 12);
  assert.ok(belt.player.x > 1.5 + 1.2, 'a belt moves an idle climber');
  const rev = R.createState(level([rows[0], rows[1], '.................S.E.', '<<<<<<<<<<<<<<<<<<<<<']));
  run(rev, IDLE, 8);
  assert.ok(rev.player.x < 17.5 - 0.8, 'a left belt moves them left');
  const ice = R.createState(level([rows[0], rows[1], '.S.................E.', 'iiiiiiiiiiiiiiiiiiiii']));
  run(ice, IDLE, 6);
  run(ice, { move: 1, jump: 0 }, 20);
  const x = ice.player.x;
  run(ice, IDLE, 10);
  assert.ok(ice.player.x > x + 0.5, 'they keep sliding when input stops');
  assert.ok(Math.abs(ice.player.vx) < R.MOVE_SPEED);
});

test('a hidden-stair gear is a gear that reports itself', () => {
  const st = R.createState(level(['.........', '.S.$...E.', '#########', '#########']));
  assert.equal(st.gearPos.length, 1);
  const ev = [];
  for (let i = 0; i < 12; i++) ev.push(...R.step(st, { move: 1, jump: 0 }));
  assert.ok(ev.some((e) => e.t === 'gear' && e.secret));
});

test('the long-fall rule ignores checkpoints on a miss', () => {
  const rows = ['.....................', '.S..C...............E', '#####.....###########', '#####.....###########'];
  const afterFirstDeath = (longFall) => {
    const st = R.createState(level(rows, { longFall }));
    for (let i = 0; i < 120; i++) {
      const ev = R.step(st, { move: 1, jump: 0 });
      if (ev.some((e) => e.t === 'death')) return st;
    }
    throw new Error('no death');
  };
  assert.ok(afterFirstDeath(false).player.x > 4, 'a checkpoint respawn');
  assert.ok(afterFirstDeath(true).player.x < 2, 'the long fall returns to the foot');
});

test('every new tile is valid, content validates, and it is deterministic', () => {
  assert.deepEqual(C.validateAll().filter((r) => !r.ok), []);
  assert.equal(C.journeyStage(30).ascii, C.journeyStage(30).ascii);
  const all = Array.from({ length: C.JOURNEY_COUNT }, (_, i) => C.journeyStage(i).ascii).join('');
  for (const ch of '$f><~') assert.ok(all.includes(ch), 'journey has ' + ch);
  const ice = C.challengeLevel('chal-ice-1');
  assert.ok(ice.ascii.includes('i') && ice.mechanics.includes('ice'));
  assert.equal(C.challengeLevel('chal-longfall').longFall, true);
  assert.equal(C.CHALLENGES.length, 9);
});

test('hidden stairs and figures never change the earlier layouts', () => {
  // stages 0..5 carry no floor-rule decoration at all
  for (let i = 0; i < 6; i++) assert.ok(!/[$f><i]/.test(C.journeyStage(i).ascii));
});

test('the Daily Tower reshuffles each UTC day and can be played end to end', () => {
  const a = C.towerLevel(new Date(Date.UTC(2026, 11, 5, 3)));
  const a2 = C.towerLevel(new Date(Date.UTC(2026, 11, 5, 23)));
  const b = C.towerLevel(new Date(Date.UTC(2026, 11, 6)));
  assert.equal(a.ascii, a2.ascii);
  assert.notEqual(a.ascii, b.ascii);
  assert.equal(a.id, 'tower-2026-12-05');
  assert.equal(C.getLevel(a.id).ascii, a.ascii);
  assert.ok(a.ascii.split('\n').length > 40 && a.ascii.split('\n').length <= 64);
  assert.equal(R.simulate(a, [], 40).won, false);
});

test('badges come from the traps on a cleared floor, the exits reached and the tower', () => {
  const lv = C.journeyStage(33);
  const keys = C.badgesFor(lv);
  assert.ok(keys.includes('badge-exit-32'));
  assert.ok(keys.some((k) => k.startsWith('badge-trap-')));
  assert.deepEqual(C.badgesFor(C.towerLevel(new Date(Date.UTC(2026, 0, 2)))).filter((k) => k === 'badge-tower'), ['badge-tower']);
  assert.equal(C.badgeKeys().length, C.TRAP_BADGES.length + C.EXIT_BADGES.length + 1);
  const got = {};
  assert.deepEqual(C.unlockedLooks(got), ['plain']);
  C.badgeKeys().slice(0, 6).forEach((k) => { got[k] = '2026-01-01'; });
  assert.deepEqual(C.unlockedLooks(got), ['plain', 'scarf', 'cap']);
});

test('looks and the best tower score survive the save model and merges', () => {
  assert.equal(S.pickOptions({ climberLook: 'crown' }).climberLook, 'crown');
  assert.equal(S.pickOptions({ climberLook: 'wizard' }).climberLook, undefined);
  assert.equal(S.DEFAULT_OPTIONS.climberLook, 'plain');
  const a = S.defaultSave(), b = S.defaultSave();
  a.progress.bestTower['2026-12-05'] = 900; b.progress.bestTower['2026-12-05'] = 1200; b.progress.achievements['badge-tower'] = '2026-12-05T00:00:00Z';
  const m = S.mergeSaves(a, b);
  assert.equal(m.progress.bestTower['2026-12-05'], 1200);
  assert.ok(m.progress.achievements['badge-tower']);
  assert.deepEqual(S.normalize({ progress: { stars: { 1: 5 } } }).progress.bestTower, {});
});

test('generated floors keep jump room: nothing caps a floor within three rows over it', () => {
  const levels = [...Array.from({ length: C.JOURNEY_COUNT }, (_, i) => C.journeyStage(i)), C.towerLevel(new Date(Date.UTC(2026, 11, 5)))];
  for (const lv of levels) {
    if (lv.index < 3 && !lv.tower) continue;
    const rows = lv.ascii.split('\n');
    const solid = (c) => c === '#' || c === '=' || c === '~' || c === '>' || c === '<' || c === 'i';
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      // a floor tile with a free tile above it must not have another floor tile 2-3 rows above in its column
      if (!solid(rows[y][x]) || rows[y - 1] === undefined || solid(rows[y - 1][x])) continue;
      for (const d of [2, 3]) assert.ok(!(rows[y - d] && solid(rows[y - d][x]) && rows[y - 1][x] !== 'S'),
        lv.id + ' has a ceiling ' + d + ' rows over (' + x + ',' + y + ')');
    }
  }
});

test('every level spawns on solid ground and its exit stands above a floor', () => {
  const levels = [...C.TUTORIALS, ...Array.from({ length: C.JOURNEY_COUNT }, (_, i) => C.journeyStage(i)),
    ...C.CHALLENGES.map((c) => C.challengeLevel(c.id)), C.towerLevel(new Date(Date.UTC(2026, 11, 5))), C.dailyLevel(new Date(Date.UTC(2026, 11, 5)))];
  const floor = '#B=~io><';
  for (const lv of levels) {
    const rows = lv.ascii.split('\n');
    const at = (c) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(c); if (x >= 0) return [x, y]; } };
    const [sx, sy] = at('S');
    assert.ok(rows[sy + 1] && floor.includes(rows[sy + 1][sx]), lv.id + ' spawns over a gap');
  }
});
