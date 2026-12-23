// The original fixed board and missions, kept as a yardstick for how hard random games should be.
export const CLASSIC = () => structuredClone({
  board: {
    pos: { dorm:[0,3], mess:[-4.6,3], med:[4.6,3], viro:[-4.6,-0.6], command:[0,-0.6], storage:[4.6,-0.6], workshop:[9.2,-0.6], gen:[-9.2,-0.6],
           fuel:[-9.2,3.8], garage:[9.2,3.8], radio:[-2.3,-5.4], weather:[-8.2,-5.4], heli:[4.6,-5.4] },
    edges: [['dorm','mess'],['dorm','med'],['dorm','command'],['mess','viro'],['viro','command'],['command','storage'],['med','storage'],['storage','workshop'],
            ['mess','fuel'],['viro','gen'],['gen','fuel'],['med','garage'],['workshop','garage'],['command','radio'],['radio','heli'],['workshop','heli'],['gen','weather'],['weather','radio']],
  },
  missions: {
    routes: [{ id: 'heli', title: 'Helicopter evac', win: 'w', steps: ['power', 'h1', 'h2', 'h3'] }, { id: 'snowcat', title: 'Snowcat', win: 'w', steps: ['s1'] }],
    steps: Object.fromEntries([
      { id: 'power', title: 'Restore Power', loc: 'gen', cost: 1, needs: [{ any: ['fuel'], spend: true }, { any: ['parts'], spend: true }] },
      { id: 'h1', route: 'heli', title: 'Repair the Antenna', loc: 'radio', cost: 2, power: true, needs: [{ any: ['toolkit'] }] },
      { id: 'h2', route: 'heli', title: 'Call Evac', loc: 'command', cost: 1, after: 'h1', wait: 3, arrives: 'The helicopter', needs: [] },
      { id: 'h3', route: 'heli', title: 'Board', loc: 'heli', cost: 1, after: 'h2', arrival: true, final: true, needs: [] },
      { id: 's1', route: 'snowcat', title: 'Snowcat', loc: 'garage', cost: 2, final: true, needs: [{ any: ['keys'] }, { any: ['fuel'], spend: true }, { any: ['parts'], spend: true }] },
    ].map(s => [s.id, s])),
  },
});
