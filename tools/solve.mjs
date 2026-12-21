// Offline winnability check: best-first search over the deterministic rules
// (node only, no engine). usage: node tools/solve.mjs [stageIndex|tower|levelId ...]
import * as R from '../src/rules.js';
import * as C from '../src/content.js';
const INPUTS = [{ move: 1, jump: 0 }, { move: -1, jump: 0 }, { move: 1, jump: 1 }, { move: -1, jump: 1 }, { move: 0, jump: 0 }, { move: 0, jump: 1 }];
export function solve(level, maxTicks = 2400, cap = 250000) {
  const start = R.createState(level);
  const ex = level.ascii.split('\n').map((r, y) => [r.indexOf('E'), y]).find(([x]) => x >= 0);
  const h = (s) => Math.abs(s.player.x - ex[0] - 0.5) * 0.5 + Math.abs(s.player.y - ex[1]) * 1.5 + s.tick * 0.002;
  const key = (s) => `${s.tick >> 3}|${Math.round(s.player.x * 10)}|${Math.round(s.player.y * 10)}|${Math.round(s.player.vx)}|${Math.round(s.player.vy / 1.5)}|${s.checkpoint ? 1 : 0}`;
  const heap = [[h(start), start]];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const seen = new Set([key(start)]);
  let n = 0, best = { y: 99, x: 0 };
  while (heap.length) {
    const [, s] = pop();
    for (const inp of INPUTS) {
      const t = structuredClone(s);
      R.step(t, inp);
      if (t.won) return { ok: true, ticks: t.tick };
      if (t.over || t.tick > maxTicks) continue;
      const k = key(t);
      if (seen.has(k)) continue;
      seen.add(k);
      if (t.player.y < best.y) best = { y: +t.player.y.toFixed(1), x: +t.player.x.toFixed(1) };
      push([h(t), t]);
      if (++n > cap) return { ok: null, why: 'cap', best };
    }
  }
  return { ok: false, best };
}
if (process.argv[1] && process.argv[1].endsWith('solve.mjs')) for (const a of process.argv.slice(2)) {
  const lv = a === 'tower' ? C.towerLevel(new Date()) : /^\d+$/.test(a) ? C.journeyStage(+a) : C.getLevel(a);
  console.log(a, JSON.stringify(solve(lv)));
}
