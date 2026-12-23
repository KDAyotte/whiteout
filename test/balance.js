// Plays many games with the bot and prints win rates: node test/balance.js [games]
import { makeBot } from './bot.js';
import { CLASSIC } from './classic.js';
import { ROUTE_IDS } from '../src/missions.js';
import { SURVIVORS, DIFFICULTY } from '../src/data.js';

const N = +process.argv[2] || 2000, bot = makeBot(), survivors = Object.keys(SURVIVORS);
const pct = (a, b) => (100 * a / b).toFixed(1).padStart(5) + '%';
async function rate(difficulty, setup) {
  let wins = 0, rounds = 0;
  for (let i = 0; i < N; i++) { const o = await bot.play(survivors[i % 4], difficulty, setup(i)); wins += o.won; rounds += o.round; }
  return `${pct(wins, N)}  avg ${(rounds / N).toFixed(1)} rounds`;
}
for (const d of Object.keys(DIFFICULTY)) console.log(d.padEnd(8), 'original', await rate(d, CLASSIC), '| random', await rate(d, () => bot.game.randomSetup()));
console.log('\nEach route as the only way out (Normal):');
const only = id => () => { for (;;) { const s = bot.game.randomSetup(); const r = s.missions.routes.find(x => x.id === id); if (r) { s.missions.routes = [r]; return s; } } };
for (const id of ROUTE_IDS) console.log(id.padEnd(8), await rate('normal', only(id)));
for (const id of ['heli', 'snowcat']) console.log(('original ' + id).padEnd(18), await rate('normal', () => { const s = CLASSIC(); s.missions.routes = s.missions.routes.filter(r => r.id === id); return s; }));
