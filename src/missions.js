// Missions: the escape routes on offer. Each game deals two of the eight routes, and each route's
// places, items and waiting times are drawn at random too. Pure logic, so it can be tested in Node.
import { CARDS, LOC } from './data.js';
import { pick, shuffled, distances, adjacency } from './board.js';

const keep = (...any) => ({ any, spend: false });
const spend = (...any) => ({ any, spend: true });
const others = (list, ...not) => list.filter(x => !not.includes(x));

// Each builder returns { steps, ... }. Steps are done in order. Fields:
//   needs: cards to have or spend · cost: Actions · power: needs the Power ON · kills: zombies destroyed so far
//   wait: rounds until help arrives · arrival: this step has to wait for that help
const ROUTES = {
  heli: {
    title: 'Helicopter evac', icon: '🚁', vehicle: 'helicopter', win: 'You boarded the helicopter and lifted off into the storm.',
    build: r => [
      'power',
      { loc: 'radio', icon: '📡', cost: 2, power: true, ...pick(r, [
        { title: 'Repair the Antenna', needs: [keep('toolkit')] },
        { title: 'Rewire the Antenna', needs: [spend('parts')] },
        { title: 'Chip the ice off the Antenna', needs: [keep('axe', 'crowbar')] }]) },
      { title: 'Call Evac', loc: 'command', icon: '📞', wait: pick(r, [2, 3, 3, 4]), arrives: 'The helicopter' },
      { title: 'Board the helicopter', loc: 'heli', icon: '🚁', arrival: true },
    ],
  },
  snowcat: {
    title: 'Snowcat', icon: '🚜', vehicle: 'snowcat', parked: true, win: 'The Snowcat roars to life and you plow down the mountain.',
    build: r => pick(r, [
      [{ title: 'Repair and drive the Snowcat', loc: 'garage', icon: '🚜', cost: 2, needs: [keep('keys'), spend('fuel'), spend('parts')] }],
      [{ title: 'Hot-wire the Snowcat', loc: 'garage', icon: '🚜', cost: 2, needs: [keep('toolkit'), spend('fuel'), spend('parts')] }],
      [{ title: 'Dig out the garage doors', loc: 'garage', icon: '⛏️', cost: 2, needs: [keep('axe', 'crowbar')] },
       { title: 'Drive the Snowcat', loc: 'garage', icon: '🚜', cost: 1, needs: [keep('keys'), spend('fuel')] }],
    ]),
  },
  ski: {
    title: 'The old ski trail', icon: '🎿', win: 'You ski down the old trail and the station vanishes behind you.',
    build: r => {
      const map = pick(r, ['weather', 'command', 'radio']);
      return [
        { title: 'Map the trail', loc: map, icon: '🗺️', cost: 2 },
        { title: 'Pack for the cold', loc: pick(r, ['dorm', 'storage', 'med']), icon: '🎒', needs: [spend('blanket', 'warmers')] },
        { title: 'Ski out', loc: pick(r, others(['fuel', 'weather', 'heli', 'radio'], map)), icon: '🎿', cost: 2, needs: [pick(r, [keep('axe', 'crowbar'), spend('bar', 'medkit', 'bandage')])] },
      ];
    },
  },
  convoy: {
    title: 'Rescue convoy', icon: '🚚', vehicle: 'snowcat', win: 'The convoy crew hauls you aboard and turns for the valley.',
    build: r => {
      const stop = pick(r, ['fuel', 'garage', 'weather']);
      return [
        'power',
        { title: 'Radio the convoy', loc: pick(r, ['command', 'radio']), icon: '📻', power: true, wait: pick(r, [3, 4]), arrives: 'The convoy' },
        { title: 'Light up the road', loc: stop, icon: '🔥', needs: [pick(r, [spend('fuel'), keep('flare', 'toolkit'), spend('scrap', 'parts')])] },
        { title: 'Climb aboard', loc: stop, icon: '🚚', arrival: true },
      ];
    },
  },
  signal: {
    title: 'Signal the search helicopter', icon: '🔥', vehicle: 'helicopter', win: 'The search crew spots your fire and pulls you out of the snow.',
    build: r => {
      const fire = pick(r, ['heli', 'weather', 'radio', 'fuel']);
      return [
        { title: 'Build a signal fire', loc: fire, icon: '🪵', cost: 2, needs: [spend('scrap', 'parts', 'blanket')] },
        { title: 'Light the signal fire', loc: fire, icon: '🔥', needs: [spend('fuel')], wait: pick(r, [3, 4]), arrives: 'The search helicopter' },
        { title: 'Reach the pickup point', loc: pick(r, others(['heli', 'weather', 'radio'], fire)), icon: '🚁', arrival: true },
      ];
    },
  },
  cure: {
    title: 'Carry out the cure', icon: '🧪', vehicle: 'helicopter', win: 'The quarantine team lifts you out, with the cure in your hands.',
    build: r => [
      { title: 'Take a virus sample', loc: 'viro', icon: '🧫', needs: [pick(r, [spend('medkit', 'bandage'), keep('toolkit', 'crowbar')])] },
      { title: 'Culture the serum', loc: 'med', icon: '🧪', cost: 2 },
      { title: 'Send the results', loc: pick(r, ['command', 'radio']), icon: '📡', wait: pick(r, [2, 3]), arrives: 'The quarantine team' },
      { title: 'Meet the quarantine team', loc: pick(r, ['heli', 'garage']), icon: '🚁', arrival: true },
    ],
  },
  retake: {
    title: 'Retake the station', icon: '🔒', win: 'The last door locks. The station is yours, and you can wait out the storm.',
    build: r => {
      const lock = pick(r, ['command', 'workshop']);
      return [
        { title: 'Seal the lab', loc: 'viro', icon: '☣️', cost: 2, needs: [pick(r, [spend('parts', 'scrap'), keep('toolkit')])] },
        { title: 'Lock down the station', loc: lock, icon: '🔒', cost: 2, kills: pick(r, [5, 6, 7]) },
      ];
    },
  },
  tunnel: {
    title: 'The service tunnel', icon: '🕳️', win: 'You crawl out of the tunnel far below the ridge, alive.',
    build: r => {
      const plans = pick(r, ['command', 'dorm', 'weather', 'radio']), hatch = pick(r, ['storage', 'workshop', 'mess', 'gen']);
      return [
        { title: 'Find the tunnel plans', loc: plans, icon: '📐' },
        { title: 'Force the hatch open', loc: hatch, icon: '🔨', cost: 2, needs: [keep('crowbar', 'axe', 'toolkit')] },
        { title: 'Crawl to safety', loc: hatch, icon: '🕳️', cost: 2, needs: [spend('blanket', 'warmers'), pick(r, [spend('fuel'), spend('bar'), spend('medkit', 'bandage')])] },
      ];
    },
  },
};
export const ROUTE_IDS = Object.keys(ROUTES);

// The generator is on every board, because the Power also stops Lights Flicker. Its price varies.
const POWER_COSTS = [[spend('fuel'), spend('parts')], [spend('fuel'), keep('toolkit')], [spend('fuel'), spend('scrap', 'parts')]];

export function buildRoute(id, rng) {
  const { build, ...info } = ROUTES[id];
  const defs = build(rng), steps = [];
  defs.forEach((d, i) => {
    if (d === 'power') return;
    const prev = defs[i - 1];
    steps.push({ needs: [], cost: 1, ...d, id: `${id}${steps.length + 1}`, route: id,
                 after: prev && prev !== 'power' ? steps[steps.length - 1].id : null, final: i === defs.length - 1 });
  });
  return { route: { id, ...info, steps: [...(defs.includes('power') ? ['power'] : []), ...steps.map(s => s.id)] }, steps };
}

// Moves needed to walk a route from the Dormitory, in order.
function walk(adj, steps) {
  let at = 'dorm', n = 0;
  for (const s of steps) { n += distances(adj, at)[s.loc]; at = s.loc; }
  return n;
}
const MIN_WALK = 2, MAX_WALK = 9;

// Two routes for this board. Routes from the previous game are left out, so the choice is always new.
export function generateMissions(rng, board, avoid = []) {
  const adj = adjacency(board.edges);
  const power = { id: 'power', title: 'Restore Power', loc: 'gen', icon: '⚡', cost: 1, after: null, needs: pick(rng, POWER_COSTS) };
  const pool = ROUTE_IDS.filter(id => !avoid.includes(id));
  for (;;) {
    const built = shuffled(rng, pool).slice(0, 2).map(id => buildRoute(id, rng));
    const steps = Object.fromEntries([power, ...built.flatMap(b => b.steps)].map(s => [s.id, s]));
    const routes = built.map(b => b.route);
    const walks = routes.map(rt => walk(adj, rt.steps.map(id => steps[id])));
    if (walks.some(n => n < MIN_WALK || n > MAX_WALK)) continue;
    const [a, b] = routes.map(rt => steps[rt.steps[rt.steps.length - 1]].loc);
    if (a === b) continue;                                   // two exits in two different places
    return { routes, steps };
  }
}

// ------------------------------------------------------------ describing steps
export const needText = (n, short) => n.any.map(id => CARDS[id].title).join(' or ') + (short ? '' : n.spend ? ' (spent)' : ' (you keep it)');
export function stepRequirements(s) {                         // short list for tiles and buttons
  return [s.power && 'Power ON', s.kills && `${s.kills} kills`, ...s.needs.map(n => needText(n, true))].filter(Boolean).join(' + ');
}
export const stepsAt = (missions, loc) => Object.values(missions.steps).filter(s => s.loc === loc);
export function tileText(loc, missions) {
  const steps = missions ? stepsAt(missions, loc) : [];
  const lines = steps.map(s => { const q = stepRequirements(s); return `🎯 ${s.title}${q ? `: ${q}` : ''}`; });
  return [LOC[loc].ability, ...lines].filter(Boolean).join('\n') || 'No mission here this game. Extra supplies were left behind.';
}
