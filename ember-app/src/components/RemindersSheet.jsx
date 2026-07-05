import Sheet from './Sheet';
import ReminderControls from './ReminderControls';
import { reminderSummary } from '../data';

export default function RemindersSheet({ reminder, setReminder, onClose }) {
  return (
    <Sheet onClose={onClose} padBottom={26}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <div style={{ font: "500 22px Newsreader,serif" }}>Daily check-in</div>
        <button
          onClick={() => setReminder((r) => ({ ...r, on: !r.on }))}
          style={{
            width: 46, height: 27, borderRadius: 999, border: 'none',
            background: reminder.on ? '#b4573e' : '#ddd2bc',
            position: 'relative', transition: 'background 200ms ease',
          }}
        >
          <span style={{
            position: 'absolute', top: 3, left: reminder.on ? 22 : 3,
            width: 21, height: 21, borderRadius: '50%', background: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,.25)', transition: 'left 200ms ease',
          }} />
        </button>
      </div>
      <div style={{ font: "400 13px/1.5 Karla,sans-serif", color: '#8a7a6a', marginBottom: 18 }}>
        {reminderSummary(reminder)}
      </div>
      <ReminderControls reminder={reminder} setReminder={setReminder} />
      <button
        onClick={onClose}
        style={{
          width: '100%', border: 'none', background: '#2e2620', color: '#f6efe1',
          font: "700 14px Karla,sans-serif", padding: '14px 0', borderRadius: 14, marginTop: 20,
        }}
      >
        Done
      </button>
    </Sheet>
  );
}
