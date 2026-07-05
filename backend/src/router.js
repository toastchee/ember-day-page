// Route logic shared by the Lambda handler (DynamoDB store) and the local
// dev server (file store). A store implements:
//   listTasks(user) / getTask(user, id) / putTask(user, task) / deleteTask(user, id)
//   listProjects(user) / putProject(user, project)
//   getReminder(user) / putReminder(user, reminder)
//   getNote(user, date) / putNote(user, date, note)
//   presignPhoto(user, contentType) -> { uploadUrl, viewUrl, key }
// All methods are async. `onReminderSaved(user, reminder)` is an optional
// hook used in the cloud to (re)write the user's EventBridge schedule.

const json = (status, body) => ({ status, body });

export function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export const DEFAULT_REMINDER = {
  on: true,
  time: '9:00 pm',
  dayFlags: [true, true, true, true, true, false, false],
};

export function normalizeTask(input, existing = {}) {
  return {
    id: existing.id ?? input.id ?? newId('t'),
    txt: String(input.txt ?? existing.txt ?? '').slice(0, 500),
    done: Boolean(input.done ?? existing.done ?? false),
    moved: Boolean(input.moved ?? existing.moved ?? false),
    pri: [1, 2, 3].includes(input.pri) ? input.pri : existing.pri ?? 1,
    due: String(input.due ?? existing.due ?? '').slice(0, 40),
    rec: Boolean(input.rec ?? existing.rec ?? false),
    proj: String(input.proj ?? existing.proj ?? '').slice(0, 100),
    subs: Array.isArray(input.subs ?? existing.subs)
      ? (input.subs ?? existing.subs).map((s) => ({
          txt: String(s.txt ?? '').slice(0, 200),
          done: Boolean(s.done),
        }))
      : [],
    date: String(input.date ?? existing.date ?? ''),
    // S3 key of an attached photo ('' = none). Passing '' explicitly clears it.
    photo: String(input.photo ?? existing.photo ?? '').slice(0, 300),
    ord: existing.ord ?? input.ord ?? Date.now(),
  };
}

export async function route(store, user, method, path, body, hooks = {}) {
  const parts = path.replace(/^\/api/, '').split('/').filter(Boolean);
  const [head, sub] = parts;

  if (method === 'GET' && head === 'bootstrap') {
    const today = parts[1] || '';
    const [tasks, projects, reminder, note] = await Promise.all([
      store.listTasks(user),
      store.listProjects(user),
      store.getReminder(user),
      store.getNote(user, today),
    ]);
    return json(200, {
      tasks: tasks.sort((a, b) => a.ord - b.ord),
      projects: projects.sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)),
      reminder: reminder ?? DEFAULT_REMINDER,
      note: note ?? '',
    });
  }

  if (head === 'tasks') {
    if (method === 'GET' && !sub) {
      const tasks = await store.listTasks(user);
      return json(200, tasks.sort((a, b) => a.ord - b.ord));
    }
    if (method === 'POST' && !sub) {
      if (!body || !String(body.txt ?? '').trim()) return json(400, { error: 'txt required' });
      const task = normalizeTask(body);
      await store.putTask(user, task);
      return json(201, task);
    }
    if (sub) {
      const existing = await store.getTask(user, sub);
      if (!existing) return json(404, { error: 'task not found' });
      if (method === 'PATCH' || method === 'PUT') {
        const task = normalizeTask(body ?? {}, existing);
        await store.putTask(user, task);
        return json(200, task);
      }
      if (method === 'DELETE') {
        // Clean up the attached photo so deleted tasks don't orphan S3 objects.
        if (existing.photo) await store.deletePhoto(user, existing.photo).catch(() => {});
        await store.deleteTask(user, sub);
        return json(204, null);
      }
    }
  }

  if (head === 'projects') {
    if (method === 'GET' && !sub) {
      const projects = await store.listProjects(user);
      return json(200, projects.sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)));
    }
    if ((method === 'PUT' || method === 'PATCH') && sub) {
      if (!body || typeof body !== 'object') return json(400, { error: 'body required' });
      const project = {
        id: sub,
        name: String(body.name ?? '').slice(0, 100),
        color: String(body.color ?? '#b4573e').slice(0, 20),
        ord: Number(body.ord ?? 0),
        tasks: Array.isArray(body.tasks)
          ? body.tasks.map((t) => ({
              txt: String(t.txt ?? '').slice(0, 500),
              done: Boolean(t.done),
              due: String(t.due ?? '').slice(0, 40),
            }))
          : [],
      };
      await store.putProject(user, project);
      return json(200, project);
    }
  }

  if (head === 'reminder') {
    if (method === 'GET') {
      return json(200, (await store.getReminder(user)) ?? DEFAULT_REMINDER);
    }
    if (method === 'PUT') {
      const reminder = {
        on: Boolean(body?.on),
        time: String(body?.time ?? DEFAULT_REMINDER.time).slice(0, 20),
        dayFlags:
          Array.isArray(body?.dayFlags) && body.dayFlags.length === 7
            ? body.dayFlags.map(Boolean)
            : DEFAULT_REMINDER.dayFlags,
      };
      await store.putReminder(user, reminder);
      if (hooks.onReminderSaved) await hooks.onReminderSaved(user, reminder);
      return json(200, reminder);
    }
  }

  if (head === 'note' && sub) {
    if (method === 'GET') return json(200, { date: sub, text: (await store.getNote(user, sub)) ?? '' });
    if (method === 'PUT') {
      const text = String(body?.text ?? '').slice(0, 20000);
      await store.putNote(user, sub, text);
      return json(200, { date: sub, text });
    }
  }

  if (head === 'photos' && method === 'POST') {
    // POST /api/photos           → { uploadUrl, key } for a new image
    // POST /api/photos/view {key} → { viewUrl } (fresh signed GET, keys expire)
    // POST /api/photos/delete {key} → 204
    if (!sub) {
      const contentType = String(body?.contentType ?? 'image/jpeg');
      if (!/^image\//.test(contentType)) return json(400, { error: 'images only' });
      return json(200, await store.presignPhotoUpload(user, contentType));
    }
    const key = String(body?.key ?? '');
    // Ownership: keys are namespaced photos/<user>/… — never sign another user's.
    if (!key.startsWith(`photos/${user}/`)) return json(403, { error: 'not your photo' });
    if (sub === 'view') return json(200, { viewUrl: await store.presignPhotoView(user, key) });
    if (sub === 'delete') { await store.deletePhoto(user, key); return json(204, null); }
  }

  return json(404, { error: 'no such route: ' + method + ' ' + path });
}
