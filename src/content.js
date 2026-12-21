'use strict';

// Trickstep Tower — versioned content: tutorials, journey stages, daily seeds,
// themes, challenges, and offline validators.

import { makeRng, hashString, parseMap, TILE, simulate } from './rules.js';

export const CONTENT_VERSION = 1;

// ---------------------------------------------------------------- themes

export const THEMES = [
  { id: 'brass', name: 'Brassworks', sky: 0x1a2233, fog: 0x1a2233, key: 0xffd9a0, fill: 0x40508a, solid: 0x8a6a3a, brass: 0xc9973f, accent: 0xffc861, hazard: 0xff5a4e, ui: '#ffc861' },
  { id: 'verdigris', name: 'Verdigris', sky: 0x0f2422, fog: 0x0f2422, key: 0xc8ffe8, fill: 0x2a4a55, solid: 0x3f7a6a, brass: 0x62b392, accent: 0x9affd0, hazard: 0xff6a5e, ui: '#9affd0' },
  { id: 'midnight', name: 'Midnight Oil', sky: 0x101018, fog: 0x101018, key: 0x9ab8ff, fill: 0x28304a, solid: 0x3a4266, brass: 0x6a78b0, accent: 0x8fb0ff, hazard: 0xff4a6a, ui: '#8fb0ff' },
  { id: 'ember', name: 'Emberforge', sky: 0x241410, fog: 0x241410, key: 0xffb070, fill: 0x552f22, solid: 0x7a4530, brass: 0xd07a3f, accent: 0xffa050, hazard: 0xffe04e, ui: '#ffa050' },
  { id: 'frost', name: 'Frostgear', sky: 0x14202e, fog: 0x14202e, key: 0xd0ecff, fill: 0x33485e, solid: 0x5a7a94, brass: 0x9ec8dd, accent: 0xbfe8ff, hazard: 0xff5a8a, ui: '#bfe8ff' },
];

// ---------------------------------------------------------------- level DSL helpers

function rowsToAscii(rows) { return rows.join('\n'); }

function emptyGrid(w, h) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  return g;
}
function gridAscii(g) { return g.map(r => r.join('')).join('\n'); }

// ---------------------------------------------------------------- floor rules

// Platform runs (rows of '#' at least `min` wide) of a grid, top to bottom.
function runsOf(g, min) {
  const runs = [];
  for (let y = 1; y < g.length - 2; y++) {
    for (let x = 0; x < g[y].length;) {
      if (!'#=~'.includes(g[y][x])) { x++; continue; }
      let e = x;
      while (e < g[y].length && '#=~'.includes(g[y][e])) e++;
      if (e - x >= min) runs.push({ y, x0: x, x1: e - 1 });
      x = e;
    }
  }
  return runs;
}
const emptyBox = (g, x0, y0, x1, y1) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!g[y] || g[y][x] !== '.') return false;
  return true;
};

// Later floors add rules on top of the generated layout, drawn from their own
// seed so every layout that came before them stays as it was:
// hidden stairs (stage 7+), clockwork figures (stage 10+), belts (stage 25+).
function decorateStage(g, index, mechanics) {
  if (index < 6) return;
  const rng = makeRng(hashString('trickstep-floor-rules-' + index));
  const w = g[0].length;
  if (index >= 6 && index % 3 !== 0) { // a hidden stair: a jump that looks useless lands on a side nook, then drops back
    const runs = runsOf(g, 3);
    for (const r of runs.filter(() => rng() < 0.8)) {
      for (const [side, gap] of (rng() < 0.5 ? [[1, 2], [-1, 2], [1, 3], [-1, 3], [1, 4], [-1, 4]] : [[-1, 2], [1, 2], [-1, 3], [1, 3], [-1, 4], [1, 4]])) {
        const nx = side > 0 ? r.x1 + 1 + gap : r.x0 - gap - 2; // a gap, then a two-tile ledge one step up
        if (nx < 1 || nx + 1 >= w - 1) continue;
        const gx0 = side > 0 ? r.x1 + 1 : r.x0 - gap, gx1 = side > 0 ? r.x1 + gap : r.x0 - 1;
        if (!emptyBox(g, nx, r.y - 4, nx + 1, r.y + 2) || !emptyBox(g, gx0, r.y - 3, gx1, r.y)) continue;
        g[r.y - 1][nx] = '#'; g[r.y - 1][nx + 1] = '#';
        g[r.y - 2][nx + (rng() < 0.5 ? 0 : 1)] = '$';
        mechanics.push('stair');
        return decorateRest(g, index, mechanics, rng, w);
      }
    }
    return decorateRest(g, index, mechanics, rng, w);
  }
  return decorateRest(g, index, mechanics, rng, w);
}
function decorateRest(g, index, mechanics, rng, w) {
  if (index >= 9) { // clockwork figures: one on a real step, one on a trick step
    const free = (r) => { const xs = []; for (let x = r.x0 + 1; x < r.x1; x++) if (g[r.y - 1][x] === '.') xs.push(x); return xs; };
    const runs = runsOf(g, 4).filter((r) => free(r).length);
    const pickX = (r) => { const xs = free(r); return xs[Math.floor(rng() * xs.length)]; };
    const real = runs[Math.floor(rng() * runs.length)];
    if (real) { g[real.y - 1][pickX(real)] = 'f'; mechanics.push('figure'); }
    const rest = runs.filter((r) => r !== real && free(r).length);
    if (rest.length && index >= 13) {
      const other = rest[Math.floor(rng() * rest.length)];
      const fx = pickX(other);
      g[other.y][fx] = '~'; g[other.y - 1][fx] = 'f';
    }
  }
  if (index >= 25) { // belts: the floor slides the climber while they still only walk and jump
    const runs = runsOf(g, 3);
    let n = 0;
    for (const r of runs) {
      if (rng() > 0.6 || n >= 3) continue;
      rng(); const dir = (r.y + n) % 2 ? '>' : '<';
      for (let x = r.x0 + 1; x < r.x1; x++) if (g[r.y][x] === '#' && g[r.y - 1][x] !== '^' && g[r.y - 1][x] !== 'f') g[r.y][x] = dir;
      n++;
    }
    if (n) mechanics.push('belt');
  }
}

// ---------------------------------------------------------------- journey generator

// 40 deterministic journey stages. Difficulty curve introduces one mechanic at
// a time, combines it with a known one, then tests mastery (every 8th stage).
export const MECHANIC_ORDER = ['move', 'jump', 'gears', 'vanish', 'fake', 'spring', 'movers', 'spikes'];

export function generateStage(index) {
  const seed = hashString('trickstep-journey-v' + CONTENT_VERSION + '-' + index);
  const rng = makeRng(seed);
  const w = 26, h = index >= 5 ? 24 : 18;
  const g = emptyGrid(w, h);

  // The first three stages are authored staircases: guaranteed climbable with
  // walk + jump-when-blocked, teaching the core loop before generation gets
  // spicier. Each step is exactly one tile up so it always blocks and invites
  // a jump.
  if (index < 3) {
    const rows = [
      '........................',
      '........................',
      '........................',
      '........................',
      '....................E...',
      '...................#####',
      '................####....',
      '.............####.......',
      '........*.####..........',
      '.......####.............',
      '.S..####................',
      '########################',
    ];
    // Variants: stage 1 adds a gear near the exit, stage 2 a spring on top.
    const grid = rows.map(r => r.split(''));
    if (index >= 1) grid[4][22] = '*';
    if (index >= 2) grid[4][23] = 'o';
    return {
      id: 'journey-' + index,
      index,
      version: CONTENT_VERSION,
      seed,
      name: 'Stage ' + (index + 1) + ' — ' + stageName(index, rng),
      ascii: gridAscii(grid),
      mechanics: ['move', 'jump'],
      par: { ticks: 700, moves: 80 },
      mastery: false,
      theme: THEMES[Math.floor(index / 8) % THEMES.length].id,
      tutorial: false,
      moveLimit: null,
      timeLimit: null,
    };
  }

  // Unlocked mechanics by stage index.
  const unlocked = ['move', 'jump'];
  if (index >= 3) unlocked.push('gears');
  if (index >= 5) unlocked.push('vanish');
  if (index >= 9) unlocked.push('fake');
  if (index >= 13) unlocked.push('spring');
  if (index >= 17) unlocked.push('movers');
  if (index >= 21) unlocked.push('spikes');

  const mastery = (index % 8) === 7 && index > 0; // periodic mastery stage
  const density = Math.min(1, 0.25 + index / 45);

  // Tower of platforms rising to the exit: each floor one row above the last
  // (a jump rises 1.96 tiles under the discrete physics, so a step is one tile),
  // set beside it so the climber never bumps a ceiling, alternating sides. tools/solve.mjs proves every stage winnable.
  const floors = 5 + Math.min(7, Math.floor(index / 4));
  let y = h - 3;
  let x0 = 3 + Math.floor(rng() * 4), x1 = x0 + 3;
  g[y][x0 + 1] = 'S';
  for (let x = x0; x <= x1; x++) g[y + 1][x] = '#'; // start ledge under the spawn
  let dir = 1;
  const gearSpots = [];
  let last = { px: x0, len: 4, y: y + 1 };
  const floorsList = [{ x0, x1, row: y + 1 }];
  // a floor at row `row` over columns lo..hi may not cap an earlier floor's jump room (1-3 rows over it)
  const roomOk = (row, lo, hi) => floorsList.every((f) => {
    const d = f.row - row;
    return d < 1 || d > 3 || f.x1 < lo - 1 || f.x0 > hi + 1;
  });
  let padFloor = -1;
  for (let f = 1; f < floors; f++) {
    const len = 3 + Math.floor(rng() * 3);
    const want = 1 + Math.floor(rng() * 3);
    let px = -1, rise = 1, padSide = 0;
    for (const d of [dir, -dir]) {
      for (let gap = want; gap <= want + 6 && px < 0; gap++) {
        const cand = d > 0 ? x1 + 1 + gap : x0 - gap - len;
        if (cand < 1 || cand + len > w - 1) continue;
        if (roomOk(y, cand, cand + len - 1)) { px = cand; dir = d; }
      }
      if (px >= 0) break;
    }
    if (px < 0 && index >= 5 && padFloor !== f - 1 && x1 - x0 >= 3) {
      // no room beside: a spring pad on the far end launches the climber to a floor three rows up
      for (const d of [dir, -dir]) {
        for (let gap = 1; gap <= 2 && px < 0; gap++) {
          const cand = d > 0 ? x1 + 1 + gap : x0 - gap - len;
          if (cand < 1 || cand + len > w - 1) continue;
          if (roomOk(y - 2, cand, cand + len - 1)) { px = cand; dir = d; rise = 3; padSide = d; }
        }
        if (px >= 0) break;
      }
    }
    if (px < 0) break; // no room left: the exit goes on the last floor
    if (rise === 3) { g[y][padSide > 0 ? x1 - 1 : x0 + 1] = 'o'; padFloor = f; } // a spring stands on the floor next to its end
    y -= rise;
    x0 = px; x1 = px + len - 1;
    floorsList.push({ x0, x1, row: y + 1 });
    if (rng() < 0.3) dir = -dir;
    for (let x = px; x < px + len; x++) g[y + 1][x] = '#';
    last = { px, len, y };
    // hazards / mechanics on this floor (the floor row is y + 1, the air above it y)
    const roll = rng();
    const mid = px + 1 + Math.floor(rng() * (len - 2)); // never an end tile, so the landing and the take-off stay solid
    if (unlocked.includes('spikes') && roll < 0.18 * density && len >= 4) g[y][mid] = '^';
    else if (unlocked.includes('vanish') && roll < 0.4 * density) g[y + 1][mid] = '=';
    else if (unlocked.includes('fake') && roll < 0.55 * density) g[y + 1][mid] = '~';
    if (unlocked.includes('gears') && rng() < 0.6) gearSpots.push({ x: px + Math.floor(rng() * len), y: y - 1 });
    // a spring standing on the floor (never on its end tiles): walking over it bounces the climber
    if (unlocked.includes('spring') && len >= 4 && rng() < 0.22 && g[y][mid] === '.' && g[y + 1][mid] === '#') g[y][mid] = 'o';
    // a moving platform in the floor's middle (it carries whoever stands on it)
    if (unlocked.includes('movers') && len >= 5 && rng() < 0.3 && g[y + 1][px + 2] === '#' && g[y][px + 2] === '.') g[y + 1][px + 2] = rng() < 0.5 ? '-' : '|';
    if (index >= 2 && rng() < 0.3 && g[y][px + len - 1] === '.') g[y][px + len - 1] = 'C';
  }
  // exit on the top floor
  g[last.y][last.px + Math.floor(last.len / 2)] = 'E';
  for (const sp of gearSpots.slice(0, 3)) if (g[sp.y] && g[sp.y][sp.x] === '.') g[sp.y][sp.x] = '*';

  const mechanics = unlocked.slice();
  decorateStage(g, index, mechanics);
  const par = {
    ticks: Math.round((h * 30 + floors * 120) * (mastery ? 0.9 : 1)),
    moves: Math.round((w + floors * 8) * (mastery ? 0.85 : 1)),
  };
  return {
    id: 'journey-' + index,
    index,
    version: CONTENT_VERSION,
    seed,
    name: (mastery ? 'Mastery: ' : 'Stage ' + (index + 1) + ' — ') + stageName(index, rng),
    ascii: gridAscii(g),
    mechanics,
    par,
    mastery,
    theme: THEMES[Math.floor(index / 8) % THEMES.length].id,
    tutorial: false,
    moveLimit: null,
    timeLimit: null,
  };
}

const NAMES = ['Cogwheel Rise', 'Pendulum Hall', 'Tickstep Landing', 'The Winding Key', 'Gantry of Gears', 'Escapement Row', 'Mainspring Walk', 'The Bellfoundry', 'Ratchet Alley', 'Balance Bridge'];
function stageName(index, rng) {
  return NAMES[Math.floor(rng() * NAMES.length)];
}

export function journeyStage(index) {
  if (index < 0 || index >= 40) throw new Error('stage out of range');
  return generateStage(index);
}
export const JOURNEY_COUNT = 40;

// ---------------------------------------------------------------- tutorials (Learn mode)

const T = rowsToAscii;
export const TUTORIALS = [
  {
    id: 'learn-move', version: CONTENT_VERSION, seed: hashString('learn-move'),
    name: 'Lesson 1 — Walking the Decks',
    lesson: 'Use Left/Right (or A/D, or the touch arrows) to walk. Reach the glowing exit door.',
    requires: 'move', // action the player must perform
    ascii: T([
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '.S...............E..',
      '####################',
    ]),
    mechanics: ['move'], par: { ticks: 400, moves: 40 }, theme: 'brass', tutorial: true,
  },
  {
    id: 'learn-jump', version: CONTENT_VERSION, seed: hashString('learn-jump'),
    name: 'Lesson 2 — The Leap',
    lesson: 'Press Jump (Space / W / Up, or the JUMP touch button) while on the ground to leap gaps.',
    requires: 'jump',
    ascii: T([
      '......................',
      '......................',
      '......................',
      '..................E...',
      '...............######.',
      '............######....',
      '.........######.......',
      '......######..........',
      '.S..#####.............',
      '######################',
    ]),
    mechanics: ['move', 'jump'], par: { ticks: 600, moves: 60 }, theme: 'brass', tutorial: true,
  },
  {
    id: 'learn-gears', version: CONTENT_VERSION, seed: hashString('learn-gears'),
    name: 'Lesson 3 — Loose Gears',
    lesson: 'Collect brass gears for score, then reach the exit. Gears are optional mastery.',
    requires: 'gear',
    ascii: T([
      '......................',
      '......................',
      '..................*...',
      '..................E...',
      '............*..######.',
      '............######....',
      '........*..######.....',
      '......######..........',
      '.S..#####.............',
      '######################',
    ]),
    mechanics: ['move', 'jump', 'gears'], par: { ticks: 800, moves: 80 }, theme: 'brass', tutorial: true,
  },
  {
    id: 'learn-vanish', version: CONTENT_VERSION, seed: hashString('learn-vanish'),
    name: 'Lesson 4 — Vanishing Steps',
    lesson: 'Paler platforms fade in and out on a fixed rhythm. Watch the cycle, then cross while solid.',
    requires: 'move',
    ascii: T([
      '......................',
      '......................',
      '......................',
      '.S.................E..',
      '######==#==#==########',
    ]),
    mechanics: ['move', 'jump', 'vanish'], par: { ticks: 1000, moves: 90 }, theme: 'brass', tutorial: true,
  },
  {
    id: 'learn-fake', version: CONTENT_VERSION, seed: hashString('learn-fake'),
    name: 'Lesson 5 — Trick Steps',
    lesson: 'Some floor tiles are decoys that shimmer when touched — you fall straight through. Learn them; they never change.',
    requires: 'move',
    ascii: T([
      '........................',
      '........................',
      '........................',
      '.S...................E..',
      '######~~###~~###~~######',
    ]),
    mechanics: ['move', 'jump', 'fake'], par: { ticks: 1000, moves: 90 }, theme: 'brass', tutorial: true,
  },
];

// ---------------------------------------------------------------- daily

// One shared seed and ruleset per UTC day, synchronized to platform time.
export function dailyLevel(dateUtc) {
  const d = dateUtc || new Date();
  const key = d.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  const seed = hashString('trickstep-daily-v' + CONTENT_VERSION + '-' + key);
  const index = 10 + (seed % 25); // mid-to-late difficulty band
  const base = generateStage(index);
  return {
    ...base,
    id: 'daily-' + key,
    index,
    seed,
    name: 'Daily Challenge — ' + key,
    dailyKey: key,
    theme: THEMES[seed % THEMES.length].id,
    tutorial: false,
  };
}

// ---------------------------------------------------------------- daily tower

export const TOWER_FLOORS = 26;
// One tall tower per UTC day: the day's seed reshuffles its traps (all of them,
// checkpoints every fifth floor); the day's best clear is the score.
export function towerLevel(dateUtc) {
  const d = dateUtc || new Date();
  const key = d.toISOString().slice(0, 10);
  const seed = hashString('trickstep-tower-v' + CONTENT_VERSION + '-' + key);
  const rng = makeRng(seed);
  const w = 26, h = TOWER_FLOORS * 2 + 8;
  const g = emptyGrid(w, h);
  let y = h - 3;
  let px = 3 + Math.floor(rng() * 4);
  g[y][px] = 'S';
  for (let x = px - 2; x <= px + 2; x++) g[y + 1][x] = '#'; // the start ledge under the spawn
  let x0 = px - 2, x1 = px + 2, dir = rng() < 0.5 ? 1 : -1;
  const floorsList = [{ x0, x1, row: y + 1 }];
  const roomOk = (row, lo, hi) => floorsList.every((fl) => {
    const d = fl.row - row;
    return d < 1 || d > 3 || fl.x1 < lo - 1 || fl.x0 > hi + 1;
  });
  let padFloor = -1, built = 1;
  for (let f = 1; f < TOWER_FLOORS; f++) {
    const len = 4 + Math.floor(rng() * 3);
    const want = 1 + Math.floor(rng() * 3);
    let cand = -1, rise = 1, padSide = 0;
    for (const d of [dir, -dir]) {
      for (let gap = want; gap <= want + 6 && cand < 0; gap++) {
        const c = d > 0 ? x1 + 1 + gap : x0 - gap - len;
        if (c < 1 || c + len > w - 1) continue;
        if (roomOk(y, c, c + len - 1)) { cand = c; dir = d; }
      }
      if (cand >= 0) break;
    }
    if (cand < 0 && padFloor !== f - 1 && x1 - x0 >= 3) {
      for (const d of [dir, -dir]) {
        for (let gap = 1; gap <= 2 && cand < 0; gap++) {
          const c = d > 0 ? x1 + 1 + gap : x0 - gap - len;
          if (c < 1 || c + len > w - 1) continue;
          if (roomOk(y - 2, c, c + len - 1)) { cand = c; dir = d; rise = 3; padSide = d; }
        }
        if (cand >= 0) break;
      }
    }
    if (cand < 0 || y - rise < 3) break;
    if (rise === 3) { g[y][padSide > 0 ? x1 - 1 : x0 + 1] = 'o'; padFloor = f; }
    y -= rise;
    px = cand; x0 = px; x1 = px + len - 1;
    floorsList.push({ x0, x1, row: y + 1 });
    built++;
    if (rng() < 0.3) dir = -dir;
    for (let x = px; x < px + len; x++) g[y + 1][x] = '#';
    const roll = rng();
    const mid = px + 1 + Math.floor(rng() * (len - 2));
    if (f > 2 && roll < 0.14) g[y][mid] = '^';
    else if (roll < 0.36) g[y + 1][mid] = '=';
    else if (roll < 0.5) g[y + 1][mid] = '~';
    else if (roll < 0.62) for (let x = px + 1; x < px + len - 1; x++) g[y + 1][x] = rng() < 0.5 ? '>' : '<';
    else if (roll < 0.7) for (let x = px + 1; x < px + len - 1; x++) g[y + 1][x] = 'i';
    if (rng() < 0.5 && g[y][px + len - 1] === '.') g[y][px + len - 1] = '*';
    if (f % 5 === 0 && g[y][px] === '.') g[y][px] = 'C';
  }
  g[y][px + 1] = 'E';
  const ascii = gridAscii(g);
  return {
    id: 'tower-' + key, index: 20 + (seed % 15), version: CONTENT_VERSION, seed,
    name: 'Daily Tower — ' + key, ascii, mechanics: ['move', 'jump', 'gears', 'vanish', 'fake', 'spring', 'spikes', 'belt', 'ice'],
    par: { ticks: TOWER_FLOORS * 130, moves: TOWER_FLOORS * 14 }, mastery: false,
    theme: THEMES[seed % THEMES.length].id, tutorial: false, moveLimit: null, timeLimit: null,
    dailyKey: key, tower: true,
  };
}

// ---------------------------------------------------------------- scout badges

// Trap types survived (clear a floor that has one) and exits reached.
export const TRAP_BADGES = ['vanish', 'fake', 'spring', 'movers', 'spikes', 'belt', 'ice', 'stair', 'figure'];
export const EXIT_BADGES = [8, 16, 24, 32, 40]; // Journey stage numbers
// Badge milestones: how many badges earn each look for the climber.
export const LOOKS = [{ id: 'plain', at: 0 }, { id: 'scarf', at: 3 }, { id: 'cap', at: 6 }, { id: 'crown', at: 10 }, { id: 'halo', at: 14 }];
export function badgeKeys() {
  return [...TRAP_BADGES.map((k) => 'badge-trap-' + k), ...EXIT_BADGES.map((n) => 'badge-exit-' + n), 'badge-tower'];
}
/** Badge keys earned by clearing `level`. */
export function badgesFor(level) {
  const out = [];
  const glyph = { vanish: '=', fake: '~', spring: 'o', movers: '-|', spikes: '^', belt: '><', ice: 'i', stair: '$', figure: 'f' };
  for (const k of TRAP_BADGES) if ([...glyph[k]].some((c) => level.ascii.includes(c))) out.push('badge-trap-' + k);
  if (level.id && /^journey-\d+$/.test(level.id)) {
    const n = level.index + 1;
    for (const e of EXIT_BADGES) if (n >= e) out.push('badge-exit-' + e);
  }
  if (level.tower) out.push('badge-tower');
  return out;
}
export function badgeCount(achievements) {
  return badgeKeys().filter((k) => achievements && achievements[k]).length;
}
export function unlockedLooks(achievements) {
  const n = badgeCount(achievements);
  return LOOKS.filter((l) => n >= l.at).map((l) => l.id);
}

// ---------------------------------------------------------------- challenges

export const CHALLENGES = [
  { id: 'chal-steps', name: 'Few Careful Steps', desc: 'Clear stage 9 with a strict move limit.', base: 8, moveLimit: 60, timeLimit: null },
  { id: 'chal-clock', name: 'Against the Clock', desc: 'Clear stage 12 before the tower bell tolls.', base: 11, moveLimit: null, timeLimit: 900 },
  { id: 'chal-ghost', name: 'Vanish Mastery', desc: 'Clear stage 22 with a tight move limit.', base: 21, moveLimit: 90, timeLimit: null },
  { id: 'chal-toll', name: 'The Long Toll', desc: 'Clear stage 30 under a hard time limit.', base: 29, moveLimit: null, timeLimit: 1400 },
  // The long-fall rule: a miss drops you to the foot of the tower; Journey checkpoints stay as they are.
  { id: 'chal-longfall', name: 'The Long Fall', desc: 'Clear stage 20 — a miss returns you to the foot of the tower.', base: 19, moveLimit: null, timeLimit: null, longFall: true },
  // The second movement: ice, a trap rule of its own. Walk and jump as before; the exits stay.
  { id: 'chal-ice-1', name: 'Second Movement I', desc: 'Ice keeps your momentum: stage 12 on ice.', base: 11, moveLimit: null, timeLimit: null, ice: true },
  { id: 'chal-ice-2', name: 'Second Movement II', desc: 'Ice keeps your momentum: stage 18 on ice.', base: 17, moveLimit: null, timeLimit: null, ice: true },
  { id: 'chal-ice-3', name: 'Second Movement III', desc: 'Ice keeps your momentum: stage 26 on ice.', base: 25, moveLimit: null, timeLimit: null, ice: true },
  { id: 'chal-ice-4', name: 'Second Movement IV', desc: 'Ice keeps your momentum: stage 34 on ice.', base: 33, moveLimit: null, timeLimit: null, ice: true },
];

// A stage with its platforms (all but their end tiles) turned to ice.
function iceStage(base) {
  const g = base.ascii.split('\n').map((r) => r.split(''));
  for (const r of runsOf(g, 3)) for (let x = r.x0 + 1; x < r.x1; x++) if (g[r.y - 1][x] !== '^') g[r.y][x] = 'i';
  return { ...base, ascii: gridAscii(g), mechanics: [...base.mechanics, 'ice'] };
}

export function challengeLevel(id) {
  const c = CHALLENGES.find(c => c.id === id);
  if (!c) throw new Error('unknown challenge: ' + id);
  let base = generateStage(c.base);
  if (c.ice) base = iceStage(base);
  return {
    ...base,
    id: c.id,
    name: 'Challenge: ' + c.name,
    moveLimit: c.moveLimit,
    timeLimit: c.timeLimit,
    challenge: true,
    ...(c.longFall ? { longFall: true } : {}),
  };
}

// ---------------------------------------------------------------- validators

// Offline validation: legality, bounded shape, reachable exit, no soft lock.
export function validateLevel(def) {
  const errors = [];
  if (!def.id || !def.ascii) errors.push('missing id/ascii');
  let map;
  try { map = parseMap(def.ascii); } catch (e) { return { ok: false, errors: ['parse: ' + e.message] }; }
  if (!map.spawn) errors.push('no spawn');
  if (!map.exit) errors.push('no exit');
  if (map.w < 8 || map.h < 4) errors.push('too small');
  if (map.w > 64 || map.h > 64) errors.push('too large');
  if (!errors.length) {
    // Reachability: flood fill over "potentially solid" tiles (treat vanish as
    // solid — it is sometimes solid — and fake as not solid). A cell is
    // standable if the tile below may be solid and the cell + headroom is open.
    const solidish = (t) => t === TILE.SOLID || t === TILE.BRASS || t === TILE.VANISH ||
      t === TILE.MOVER_H || t === TILE.MOVER_V || t === TILE.SPRING ||
      t === TILE.BELT_R || t === TILE.BELT_L || t === TILE.ICE;
    const open = (t) => t !== TILE.SOLID && t !== TILE.BRASS && t !== TILE.FAKE;
    const idx = (x, y) => y * map.w + x;
    const seen = new Set();
    const q = [[map.spawn.x, map.spawn.y]];
    seen.add(idx(map.spawn.x, map.spawn.y));
    let exitReach = false;
    while (q.length) {
      const [x, y] = q.pop();
      if (map.tiles[idx(x, y)] === TILE.EXIT) { exitReach = true; break; }
      const cand = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
        cand.push([x + dx, y + dy]);
      }
      // jump arcs: up to 2 up / across gaps of 3
      for (let jx = -3; jx <= 3; jx++) { for (let jy = -3; jy <= 1; jy++) cand.push([x + jx, y + jy]); }
      for (const [nx, ny] of cand) {
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
        const k = idx(nx, ny);
        if (seen.has(k)) continue;
        const t = map.tiles[k];
        // Nothing supports a cell on the bottom row: below the map is open air.
        const below = ny + 1 < map.h ? map.tiles[idx(nx, ny + 1)] : TILE.EMPTY;
        if (open(t) && (solidish(below) || t === TILE.EXIT)) { seen.add(k); q.push([nx, ny]); }
      }
    }
    if (!exitReach) errors.push('exit unreachable');
  }
  return { ok: errors.length === 0, errors };
}

export function validateAll() {
  const report = [];
  for (const t of TUTORIALS) report.push({ id: t.id, ...validateLevel(t) });
  for (let i = 0; i < JOURNEY_COUNT; i++) report.push({ id: 'journey-' + i, ...validateLevel(journeyStage(i)) });
  for (const c of CHALLENGES) report.push({ id: c.id, ...validateLevel(challengeLevel(c.id)) });
  report.push({ id: 'tower-sample', ...validateLevel(towerLevel(new Date(Date.UTC(2026, 0, 1)))) });
  report.push({ id: 'daily-sample', ...validateLevel(dailyLevel(new Date(Date.UTC(2026, 0, 1)))) });
  return report;
}

export function getLevel(ref) {
  if (ref.startsWith('journey-')) return journeyStage(parseInt(ref.slice(8), 10));
  if (ref.startsWith('learn-')) {
    const t = TUTORIALS.find(t => t.id === ref);
    if (!t) throw new Error('unknown tutorial: ' + ref);
    return t;
  }
  if (ref.startsWith('daily-')) return dailyLevel(new Date(ref.slice(6) + 'T00:00:00Z'));
  if (ref.startsWith('chal-')) return challengeLevel(ref);
  if (ref.startsWith('tower-')) return towerLevel(new Date(ref.slice(6) + 'T00:00:00Z'));
  throw new Error('unknown level ref: ' + ref);
}
