// Seed content for the local dev store — the same day-page data the design
// prototype ships with (Friday · July 4).

export const TODAY = '2026-07-04';

export function seedUser() {
  let ord = 1;
  const task = (t) => ({ moved: false, subs: [], due: '', rec: false, date: TODAY, ...t, ord: ord++ });
  return {
    tasks: [
      task({ id: 't1', txt: 'Water the tomatoes', done: true, pri: 2, rec: true, proj: 'Garden' }),
      task({
        id: 't2', txt: 'Fix the deploy pipeline', done: false, pri: 3, due: 'today', proj: 'Side project',
        subs: [
          { txt: 'Reproduce the failing build', done: true },
          { txt: 'Pin the node version', done: true },
          { txt: 'Fix the S3 sync step', done: false },
          { txt: 'Add a smoke test', done: false },
        ],
      }),
      task({ id: 't3', txt: 'Buy sparklers before the store closes', done: false, pri: 3, due: '6 pm', proj: 'Home' }),
      task({ id: 't4', txt: 'Call about the fence quote', done: false, pri: 1, proj: 'Home' }),
      task({
        id: 't5', txt: 'Prep picnic basket', done: true, pri: 2, proj: 'Home',
        subs: [
          { txt: 'Sandwiches', done: true },
          { txt: 'Thermos', done: true },
          { txt: 'The old quilt', done: true },
        ],
      }),
    ],
    projects: [
      {
        id: 'p1', name: 'Garden', color: '#7a8c4e', ord: 1,
        tasks: [
          { txt: 'Water the tomatoes', done: true, due: '' },
          { txt: 'Re-stake the back row', done: false, due: 'today' },
          { txt: 'Order fall seeds', done: false, due: 'Jul 12' },
          { txt: 'Compost turn', done: false, due: '' },
        ],
      },
      {
        id: 'p2', name: 'Home', color: '#c8a24e', ord: 2,
        tasks: [
          { txt: 'Call about the fence quote', done: false, due: 'today' },
          { txt: 'Fix the porch light', done: false, due: '' },
          { txt: 'Deep-clean the pantry', done: true, due: '' },
        ],
      },
      {
        id: 'p3', name: 'Side project', color: '#b4573e', ord: 3,
        tasks: [
          { txt: 'Fix the deploy pipeline', done: false, due: 'today' },
          { txt: 'Write the README', done: false, due: 'Jul 8' },
          { txt: 'Ship reminders feature', done: true, due: '' },
        ],
      },
    ],
    reminder: { on: true, time: '9:00 pm', dayFlags: [true, true, true, true, true, false, false] },
    notes: {},
  };
}
