// The board: where every location sits and which ones connect. A new one is generated for each game.
// Pure logic (no drawing), so it can be tested in Node.
import { LOCS, LOC, ADJ, EDGES } from './data.js';

// Small seeded generator: the same seed always gives the same board and missions.
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (rng, a) => a[Math.floor(rng() * a.length)];
export function shuffled(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const COL = 4.6, ROW_Z = [-5.4, -0.8, 3.6];                 // tile spacing that leaves room for paths and labels
const SHAPES = [[4, 5, 4], [5, 4, 4], [4, 4, 5], [5, 5, 3], [3, 5, 5], [5, 3, 5]];   // tiles per row, always 13
const MAX_DEGREE = 5, MAX_DIAGONAL = 5.6;

function makeSlots(rng) {
  const slots = [];
  pick(rng, SHAPES).forEach((n, row) => {
    const centred = rng() < 0.5;
    const cols = centred ? Array.from({ length: n }, (_, i) => i - (n - 1) / 2)
                         : shuffled(rng, [-2, -1, 0, 1, 2]).slice(0, n).sort((a, b) => a - b);
    for (const c of cols) slots.push({ row, x: c * COL + (rng() - 0.5) * 0.7, z: ROW_Z[row] + (rng() - 0.5) * 0.6 });
  });
  return slots;
}

// Paths join neighbours in a row, or tiles in touching rows, and never cross each other.
function makePaths(rng, slots) {
  const candidates = [];
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
    const a = slots[i], b = slots[j];
    if (a.row === b.row ? j === i + 1 : b.row - a.row === 1 && Math.abs(a.x - b.x) <= MAX_DIAGONAL) candidates.push([i, j]);
  }
  const paths = [], degree = slots.map(() => 0), group = slots.map((_, i) => i);
  const crosses = ([a, b], [c, d]) => slots[a].row === slots[c].row && slots[b].row === slots[d].row && slots[a].row !== slots[b].row
    && (slots[a].x - slots[c].x) * (slots[b].x - slots[d].x) < 0;
  const add = p => {
    if (degree[p[0]] >= MAX_DEGREE || degree[p[1]] >= MAX_DEGREE || paths.some(q => crosses(p, q))) return false;
    paths.push(p); degree[p[0]]++; degree[p[1]]++; return true;
  };
  const rest = [];
  for (const p of shuffled(rng, candidates)) {              // first connect everything...
    const [ga, gb] = [group[p[0]], group[p[1]]];
    if (ga !== gb && add(p)) group.forEach((g, i) => { if (g === gb) group[i] = ga; }); else rest.push(p);
  }
  const target = 17 + Math.floor(rng() * 4);
  for (const p of rest) if (degree[p[0]] < 2 || degree[p[1]] < 2) add(p);   // ...then remove dead ends, then add loops
  for (const p of rest) if (paths.length < target && !paths.includes(p)) add(p);
  return new Set(group).size === 1 && degree.every(d => d >= 2) ? paths : null;
}

export function distances(adj, from) {
  const d = { [from]: 0 }, q = [from];
  while (q.length) { const a = q.shift(); for (const b of adj[a]) if (d[b] === undefined) { d[b] = d[a] + 1; q.push(b); } }
  return d;
}
export function adjacency(edges) {
  const adj = Object.fromEntries(LOCS.map(l => [l.id, []]));
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  return adj;
}

const INDOOR = LOCS.filter(l => !l.out).map(l => l.id);
const NESTS = ['viro', 'storage', 'mess', 'garage'];         // where zombies can stand at the start of a game
// A fair start: you can walk between all indoor rooms without freezing, and the dead are not all next door.
function isFair(adj) {
  const indoorOnly = Object.fromEntries(LOCS.map(l => [l.id, l.out ? [] : adj[l.id].filter(n => !LOC[n].out)]));
  if (INDOOR.some(id => distances(indoorOnly, 'dorm')[id] === undefined)) return false;
  return !adj.dorm.includes('viro') && adj.dorm.filter(n => NESTS.includes(n)).length <= 1;
}

export function generateBoard(rng) {
  for (;;) {
    const slots = makeSlots(rng), paths = makePaths(rng, slots);
    if (!paths) continue;
    for (let tries = 0; tries < 200; tries++) {
      const ids = shuffled(rng, LOCS.map(l => l.id));
      const edges = paths.map(([a, b]) => [ids[a], ids[b]]);
      if (!isFair(adjacency(edges))) continue;
      return { pos: Object.fromEntries(ids.map((id, i) => [id, [+slots[i].x.toFixed(2), +slots[i].z.toFixed(2)]])), edges };
    }
  }
}

// Make a board the current one. LOC, ADJ and EDGES are shared by the rules, the panels and the 3D table.
export function applyBoard(board) {
  for (const l of LOCS) [l.x, l.z] = board.pos[l.id];
  EDGES.splice(0, EDGES.length, ...board.edges);
  const adj = adjacency(board.edges);
  for (const id of Object.keys(ADJ)) ADJ[id] = adj[id];
}
