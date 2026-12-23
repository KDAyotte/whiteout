// A simple automatic player, used to check that random games can be finished and how hard they are.
import { ADJ, CARDS, LOC, HAND_LIMIT } from '../src/data.js';
import { Game } from '../src/game.js';

const VALUE = { ambush: 0, scrap: 1, ammo: 3, crowbar: 4, warmers: 4, bandage: 4, keys: 1, toolkit: 2, flare: 4, parts: 2, fuel: 1, blanket: 5, extin: 5, axe: 6, pistol: 6, medkit: 6, rifle: 8, bar: 3 };

export function makeBot(rand = Math.random) {
  let game;
  const io = {
    sync() {}, log() {}, pause: async () => {}, show: async () => {}, over() {}, forecast: async t => t,
    roll: async n => Array.from({ length: n }, () => 1 + Math.floor(rand() * 6)),
    choose: async ({ title, cards, pick }) => {
      const keepScore = c => (needed().some(n => game.accepts(n, c.id)) ? 20 : 0) + VALUE[c.id];
      const order = [...cards].sort((a, b) => keepScore(a) - keepScore(b));
      return (/^Keep/.test(title) ? order.reverse() : order).slice(0, pick).map(c => c.uid);
    },
  };
  game = new Game(io);
  let route = null;
  const steps = rt => rt.steps.map(id => game.G.missions.steps[id]).filter(s => !s.doneRound);
  const needed = () => route ? steps(route).flatMap(s => s.needs) : [];
  const missingCards = rt => { const n = steps(rt).flatMap(s => s.needs), c = game.cardsFor(n); return n.filter((_, i) => !c[i]); };
  function estimate(rt) {
    let at = game.G.loc, n = 0;
    for (const s of steps(rt)) { n += game.dist(at)[s.loc] + game.stepCost(s) + (s.arrival ? 4 : 0) + (s.kills ? Math.max(0, s.kills - game.G.kills) * 2 : 0); at = s.loc; }
    return n + missingCards(rt).reduce((a, q) => a + (q.any.includes('fuel') || q.any.includes('parts') ? 4 : 9 / q.any.length), 0);
  }
  const reserved = () => { const c = game.cardsFor(needed()); return new Set(c.filter(Boolean).map(x => x.uid)); };
  function stepToward(to) {
    const G = game.G, d = game.dist(to);
    const cost = n => d[n] * 3 + game.zombiesAt(n) * 2 + (LOC[n].out ? (G.warmth <= 1 ? 5 : 1) : 0);
    return [...ADJ[G.loc]].sort((a, b) => cost(a) - cost(b))[0];
  }
  async function turn() {
    const G = game.G;
    for (let guard = 0; guard < 40 && !G.over; guard++) {
      route = [...G.missions.routes].sort((a, b) => estimate(a) - estimate(b))[0];
      const hold = reserved();
      const use = G.hand.find(c => !hold.has(c.uid) && game.canUse(c.uid) &&
        (({ medkit: G.health <= 3, bandage: G.health <= 4, blanket: G.warmth <= 2, warmers: G.warmth <= 3, ammo: true, bar: G.actions > 0 })[c.id]));
      if (use) { await game.useCard(use.uid); continue; }
      if (G.actions < 1) break;
      const opts = game.options().filter(o => o.enabled), at = k => opts.find(o => o.key.startsWith(k));
      const z = game.zombiesAt(G.loc);
      const go = async to => { const o = at('move:' + stepToward(to)); if (o) await game.run(o); return !!o; };
      if (z) {
        const fights = opts.filter(o => o.group === 'fight' && o.key !== 'fight:fists' && (!o.target || o.target === G.loc));
        if (fights.length && (G.health > 1 || z === 1)) { await game.run(fights.find(f => f.key.includes('rifle')) || fights[0]); continue; }
      }
      const ready = steps(route).find(s => game.stepReady(s) && s.loc === G.loc), o = ready && at('step:' + ready.id);
      if (o) { await game.run(o); continue; }
      if (G.health <= 2 && at('treat')) { await game.run(at('treat')); continue; }
      if (G.warmth <= 1 && (at('rest') || at('stove'))) { await game.run(at('rest') || at('stove')); continue; }
      const next = steps(route)[0], miss = missingCards(route);
      if (next.kills && game.checks(next).filter(c => !c.ok).length === 1 && G.kills < next.kills) {
        const shoot = opts.find(x => x.target && x.group === 'fight');
        if (shoot) { await game.run(shoot); continue; }
        const prey = G.zombies.map(q => q.loc).sort((a, b) => game.dist(G.loc)[a] - game.dist(G.loc)[b])[0];
        if (prey && await go(prey)) continue;
        break;
      }
      if (miss.length && !(game.checks(next).every(c => c.ok))) {
        if (miss.some(n => n.any.includes('fuel')) && G.fuelTaken < 2) { if (at('siphon')) { await game.run(at('siphon')); continue; } if (game.dist(G.loc).fuel <= 3 && !z && await go('fuel')) continue; }
        if (miss.some(n => n.any.includes('parts')) && at('tinker') && G.hand.filter(c => !hold.has(c.uid)).length >= 2) { await game.run(at('tinker')); continue; }
        if (at('search')) { await game.run(at('search')); continue; }
        const d = game.dist(G.loc);
        const spot = Object.keys(d).filter(l => l !== G.loc && G.crates[l]).sort((a, b) => (d[a] - G.crates[a] * 0.4 + game.zombiesAt(a)) - (d[b] - G.crates[b] * 0.4 + game.zombiesAt(b)))[0];
        if (spot && await go(spot)) continue;
      }
      const arrival = next.arrival ? game.arrivalRound(next) : null;
      const early = arrival && G.round < arrival;
      if (early && game.dist(G.loc)[next.loc] <= 2 && !z) {
        if (at('rest')) { await game.run(at('rest')); continue; }
        if (!LOC[G.loc].out) break;
      }
      if (G.loc === next.loc) { const n = ADJ[G.loc].find(a => !LOC[a].out && !game.zombiesAt(a)); if (early && n && await go(n)) continue; break; }
      if (!await go(next.loc)) break;
    }
  }
  return {
    game,
    async play(survivor, difficulty, setup) {
      game.newGame(survivor, difficulty, setup);
      while (!game.G.over) { await turn(); if (!game.G.over) await game.endRound(); }
      return { ...game.G.over, route: route.id };
    },
  };
}
