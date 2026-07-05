import { reminderTimes, reminderDayNames, sectionLabel } from '../data';

// Time + day pickers, shared between the reminders sheet and onboarding step 3.
export default function ReminderControls({ reminder, setReminder, showLabels = true }) {
  const dim = reminder.on ? 1 : 0.45;
  return (
    <>
      {showLabels && <div style={{ ...sectionLabel, marginBottom: 8 }}>Time</div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: showLabels ? 18 : 14 }}>
        {reminderTimes.map((t) => {
          const active = reminder.time === t;
          return (
            <button
              key={t}
              onClick={() => setReminder((r) => ({ ...r, time: t }))}
              style={{
                flex: 1, border: `1px solid ${active ? '#b4573e' : '#e8ddc9'}`,
                padding: '9px 0', borderRadius: 10, font: "600 12px Karla,sans-serif",
                background: active ? '#fdf3ec' : '#fff',
                color: active ? '#b4573e' : '#8a7a6a',
                opacity: dim, transition: 'all 180ms ease',
              }}
            >
              {t}
            </button>
          );
        })}
      </div>
      {showLabels && <div style={{ ...sectionLabel, marginBottom: 8 }}>Days</div>}
      <div style={{ display: 'flex', gap: 6 }}>
        {reminderDayNames.map((n, i) => (
          <button
            key={i}
            onClick={() =>
              setReminder((r) => ({ ...r, dayFlags: r.dayFlags.map((f, fi) => (fi === i ? !f : f)) }))
            }
            style={{
              flex: 1, border: 'none', padding: '9px 0', borderRadius: 10,
              font: "600 12px Karla,sans-serif",
              background: reminder.dayFlags[i] ? '#b4573e' : 'rgba(0,0,0,.05)',
              color: reminder.dayFlags[i] ? '#fff' : '#a4906f',
              opacity: dim, transition: 'all 180ms ease',
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </>
  );
}
