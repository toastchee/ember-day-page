import { useEffect, useRef, useState } from 'react';
import SignIn from './components/SignIn';
import Today from './components/Today';
import TaskDetailSheet from './components/TaskDetailSheet';
import RemindersSheet from './components/RemindersSheet';
import { initialTasks } from './data';
import * as api from './api';
import { cloudAuth, currentIdToken } from './auth';

export default function App() {
  // In cloud mode a session is required — 'null' while we check for one, then
  // true once signed in. The app opens straight on the list when authed.
  const [authed, setAuthed] = useState(cloudAuth ? null : true);
  useEffect(() => {
    if (cloudAuth) currentIdToken().then((t) => setAuthed(Boolean(t)));
  }, []);
  const [loaded, setLoaded] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [reminder, setReminder] = useState({
    on: true,
    time: '9:00 pm',
    dayFlags: [true, true, true, true, true, false, false],
  });
  const [detailIndex, setDetailIndex] = useState(-1);
  const [remindersOpen, setRemindersOpen] = useState(false);

  useEffect(() => {
    if (!authed) return; // wait for (cloud) sign-in
    let cancelled = false;
    (async () => {
      const data = await api.bootstrap();
      if (cancelled) return;
      // Existing account (has any tasks/projects from before) → load today's
      // tasks; fresh account → seed the starter tasks.
      if (data && (data.tasks.length || data.projects.length)) {
        setTasks(data.tasks.filter((t) => !t.date || t.date === api.TODAY));
        setReminder(data.reminder);
      } else if (data) {
        const created = await api.seedRemote(initialTasks, []);
        if (cancelled) return;
        setTasks(created);
        setReminder(data.reminder);
      } else {
        // no backend reachable (e.g. standalone dist build) — seed locally
        setTasks(initialTasks.map((t, i) => ({ ...t, id: 'local' + i })));
      }
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [authed]);

  // Persist reminder changes after the initial load has settled.
  const settled = useRef(false);
  useEffect(() => {
    if (!loaded || !settled.current) return;
    api.putReminder(reminder);
  }, [reminder, loaded]);
  useEffect(() => {
    if (loaded) settled.current = true;
  }, [loaded]);

  const patchTask = (i, patch) => {
    const task = tasks[i];
    if (!task) return;
    setTasks((a) => a.map((t, ti) => (ti === i ? { ...t, ...patch } : t)));
    api.patchTask(task.id, patch);
  };

  const addTask = (txt) => {
    // Insert optimistically so the row appears instantly, then reconcile the
    // id once the API returns (or keep the local one if there's no backend).
    const tempId = 'local' + Date.now();
    setTasks((a) => [
      ...a,
      { id: tempId, txt, done: false, pri: 1, due: '', rec: false, proj: '', moved: false, subs: [], photo: '' },
    ]);
    api.createTask({ txt }).then((created) => {
      if (created) setTasks((a) => a.map((t) => (t.id === tempId ? created : t)));
    });
  };

  if (authed === null) return <div className="frame" />; // checking session

  if (!authed) {
    return (
      <div className="frame">
        <SignIn onAuthed={() => setAuthed(true)} />
      </div>
    );
  }

  if (!loaded) return <div className="frame" />;

  return (
    <div className="frame">
      <Today
        tasks={tasks}
        patchTask={patchTask}
        addTask={addTask}
        reminderOn={reminder.on}
        onOpenReminders={() => setRemindersOpen(true)}
        onOpenDetail={setDetailIndex}
      />
      {detailIndex >= 0 && tasks[detailIndex] && (
        <TaskDetailSheet
          key={tasks[detailIndex].id}
          task={tasks[detailIndex]}
          onPatch={(patch) => patchTask(detailIndex, patch)}
          onClose={() => setDetailIndex(-1)}
        />
      )}
      {remindersOpen && (
        <RemindersSheet reminder={reminder} setReminder={setReminder} onClose={() => setRemindersOpen(false)} />
      )}
    </div>
  );
}
