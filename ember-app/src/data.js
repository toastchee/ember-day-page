// Seed data + shared style tokens, lifted from the design prototype
// (Journaling App.dc.html, turns 4–5).

export const priColors = ['transparent', '#d9cdb4', '#c8a24e', '#b4573e'];

export const eyebrow = {
  font: "600 11px Karla,sans-serif",
  letterSpacing: '.14em',
  textTransform: 'uppercase',
  color: '#b4573e',
};

export const sectionLabel = {
  font: "600 11px Karla,sans-serif",
  letterSpacing: '.12em',
  textTransform: 'uppercase',
  color: '#a4906f',
};

export const screenTitle = { font: "500 28px/1.15 Newsreader,serif" };

// Starter tasks materialized on a brand-new account.
export const initialTasks = [
  { txt: 'Water the tomatoes', done: true, pri: 2, due: '', rec: true, proj: 'Garden', moved: false, subs: [] },
  {
    txt: 'Fix the deploy pipeline', done: false, pri: 3, due: 'today', rec: false, proj: 'Side project', moved: false,
    subs: [
      { txt: 'Reproduce the failing build', done: true },
      { txt: 'Pin the node version', done: true },
      { txt: 'Fix the S3 sync step', done: false },
      { txt: 'Add a smoke test', done: false },
    ],
  },
  { txt: 'Buy sparklers before the store closes', done: false, pri: 3, due: '6 pm', rec: false, proj: 'Home', moved: false, subs: [] },
  { txt: 'Call about the fence quote', done: false, pri: 1, due: '', rec: false, proj: 'Home', moved: false, subs: [] },
  {
    txt: 'Prep picnic basket', done: true, pri: 2, due: '', rec: false, proj: 'Home', moved: false,
    subs: [
      { txt: 'Sandwiches', done: true },
      { txt: 'Thermos', done: true },
      { txt: 'The old quilt', done: true },
    ],
  },
];

export const reminderTimes = ['8:00 am', '12:30 pm', '6:30 pm', '9:00 pm'];
export const reminderDayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function reminderSummary(reminder) {
  if (!reminder.on) return 'Reminders are off.';
  const n = reminder.dayFlags.filter(Boolean).length;
  return `A gentle nudge at ${reminder.time}${n === 7 ? ', every day.' : `, ${n} days a week.`}`;
}
