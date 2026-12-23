import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCS, ADJ } from '../src/data.js';
import { seededRng, generateBoard, adjacency, distances } from '../src/board.js';
import { generateMissions, buildRoute, tileText, ROUTE_IDS } from '../src/missions.js';
import { makeBot } from './bot.js';

const setupFor = (seed, avoid) => { const r = seededRng(seed), board = generateBoard(r); return { board, missions: generateMissions(r, board, avoid) }; };
const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);

test('every board is connected, has no dead ends, no overlapping tiles and no crossing paths', () => {
  for (const seed of SEEDS) {
    const { pos, edges } = generateBoard(seededRng(seed)), adj = adjacency(edges);
    assert.equal(Object.keys(pos).length, LOCS.length);
    assert.equal(Object.keys(distances(adj, 'dorm')).length, LOCS.length, `seed ${seed} connected`);
    for (const l of LOCS) assert.ok(adj[l.id].length >= 2 && new Set(adj[l.id]).size === adj[l.id].length, `seed ${seed} ${l.id}`);
    const ids = Object.keys(pos);
    for (const a of ids) {
      assert.ok(Math.abs(pos[a][0]) <= 9.85 && pos[a][1] >= -6 && pos[a][1] <= 4.2, `seed ${seed} ${a} on the mat`);
      for (const b of ids) if (a < b) assert.ok(Math.abs(pos[a][0] - pos[b][0]) > 3.4 || Math.abs(pos[a][1] - pos[b][1]) > 2.4, `seed ${seed} ${a}/${b} overlap`);
    }
    const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    for (const [a, b] of edges) for (const [c, d] of edges) {
      if (new Set([a, b, c, d]).size < 4) continue;
      const [A, B, C, D] = [a, b, c, d].map(k => pos[k]);
      assert.ok(!(side(A, B, C) !== side(A, B, D) && side(C, D, A) !== side(C, D, B)), `seed ${seed}: ${a}-${b} crosses ${c}-${d}`);
    }
  }
});

test('boards and location positions differ from game to game', () => {
  assert.equal(new Set(SEEDS.map(s => JSON.stringify(generateBoard(seededRng(s))))).size, SEEDS.length);
  const neighbours = new Set(SEEDS.map(s => adjacency(generateBoard(seededRng(s)).edges).dorm.sort().join()));
  assert.ok(neighbours.size > 100);
});

test('each game offers two different routes, and never one from the previous game', () => {
  const seen = new Set(); let last = [];
  for (const seed of SEEDS) {
    const { missions: m } = setupFor(seed, last), ids = m.routes.map(r => r.id);
    assert.equal(new Set(ids).size, 2);
    assert.ok(ids.every(id => !last.includes(id)));
    ids.forEach(id => seen.add(id)); last = ids;
    for (const r of m.routes) {
      const steps = r.steps.map(id => m.steps[id]);
      assert.deepEqual(steps.map(s => !!s.final), steps.map((_, i) => i === steps.length - 1));
      if (steps.some(s => s.power)) assert.equal(r.steps[0], 'power');
      if (steps.some(s => s.arrival)) assert.equal(steps.filter(s => s.wait).length, 1);
    }
  }
  assert.equal(seen.size, ROUTE_IDS.length);
});

test('each kind of route varies between games', () => {
  for (const id of ROUTE_IDS) assert.ok(new Set(SEEDS.map(s => JSON.stringify(buildRoute(id, seededRng(s)).steps))).size >= 3, id);
});

test('every route can be played to a win', async () => {
  const io = { sync() {}, log() {}, over() {} };
  const { Game } = await import('../src/game.js');
  for (const id of ROUTE_IDS) for (const survivor of ['mara', 'jonas']) for (let seed = 1; seed <= 40; seed++) {
    let s; for (let k = 0; !s?.missions.routes.some(r => r.id === id); k++) s = setupFor(seed * 1000 + k);
    const g = new Game(io); g.newGame(survivor, 'normal', s);
    const G = g.G, route = G.missions.routes.find(r => r.id === id);
    for (const sid of route.steps) {
      const step = G.missions.steps[sid];
      G.zombies = []; G.hand = []; G.loc = step.loc; G.actions = 4; G.kills = Math.max(G.kills, step.kills || 0);
      assert.equal(g.stepReady(step), step.needs.length === 0 && !step.arrival, `${id}/${sid} is blocked until its needs are met`);
      G.hand = step.needs.map((n, i) => ({ uid: 9000 + i, id: n.any[n.any.length - 1] }));
      if (step.arrival) { G.round = g.arrivalRound(step) - 1; assert.ok(!g.stepReady(step)); G.round++; }
      const o = g.options().find(x => x.key === 'step:' + sid);
      assert.ok(o.enabled, `${id}/${sid}: ${o.reason}`);
      await g.run(o);
      assert.equal(G.hand.length, step.needs.filter(n => !n.spend).length);
    }
    assert.ok(G.over?.won, id);
  }
});

test('the automatic player finishes whole random games', async () => {
  const bot = makeBot(seededRng(7)); let wins = 0;
  for (let i = 0; i < 300; i++) { const o = await bot.play(['mara', 'jonas', 'priya', 'tuck'][i % 4], 'easy', setupFor(i + 1)); wins += o.won; }
  assert.ok(wins > 30, `${wins} wins`);
});

test('a loaded save restores its own board, neighbours and tile text', async () => {
  const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  const { Game } = await import('../src/game.js'), io = { sync() {}, log() {}, over() {} };
  const a = new Game(io); a.newGame('mara', 'normal');
  const saved = structuredClone(a.G.board), adj = structuredClone(ADJ), missions = structuredClone(a.G.missions);
  const kept = store['whiteout-save-v2'];
  a.newGame('tuck', 'hard'); store['whiteout-save-v2'] = kept;
  const b = new Game(io); assert.ok(b.load());
  assert.deepEqual(b.G.board, saved); assert.deepEqual(ADJ, adj);
  for (const l of LOCS) assert.equal(l.text, tileText(l.id, missions));
  delete globalThis.localStorage;
});
