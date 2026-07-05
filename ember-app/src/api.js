// Thin API client. In dev, Vite proxies /api to the local backend
// (backend/local/server.js) and auth is a dev-only x-user header. In cloud
// mode (VITE_API_URL set at build time) the same routes sit behind API
// Gateway with a Cognito JWT authorizer, and calls carry a Bearer token.
// If no backend responds (e.g. opening the prebuilt dist/index.html with no
// session), the app falls back to seed data and mutations stay local.

import { cloudAuth, currentIdToken } from './auth';

// The real current day (local), as YYYY-MM-DD. Tasks are stamped with this on
// creation and the Today view shows only tasks for this date.
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const TODAY = localToday();

const BASE = import.meta.env.VITE_API_URL || '';

let offline = false;
export const isOffline = () => offline;

const user = () => localStorage.getItem('ember-user') || 'demo';
export const setUser = (email) => localStorage.setItem('ember-user', email || 'demo');

async function call(method, path, body) {
  if (offline) return null;
  try {
    const headers = { 'content-type': 'application/json' };
    if (cloudAuth) {
      const token = await currentIdToken();
      if (!token) return null; // signed out — skip, but don't latch offline
      headers.authorization = `Bearer ${token}`;
    } else {
      headers['x-user'] = user();
    }
    const res = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`);
    return res.status === 204 ? null : await res.json();
  } catch (err) {
    if (err instanceof TypeError) {
      // network-level failure: no backend available, go offline quietly
      offline = true;
      return null;
    }
    console.error(err);
    return null;
  }
}

export const bootstrap = () => call('GET', `/api/bootstrap/${TODAY}`);
export const createTask = (task) => call('POST', '/api/tasks', { ...task, date: TODAY });
export const patchTask = (id, patch) => call('PATCH', `/api/tasks/${id}`, patch);
export const putProject = (project) => call('PUT', `/api/projects/${project.id}`, project);
export const putReminder = (reminder) => call('PUT', '/api/reminder', reminder);
export const putNote = (date, text) => call('PUT', `/api/note/${date}`, { text });

// ── Photos ──────────────────────────────────────────────────────
// Fresh signed view URL for an existing photo key (they expire, so fetch
// on demand rather than storing the URL).
export const photoViewUrl = async (key) => (await call('POST', '/api/photos/view', { key }))?.viewUrl || '';
export const deletePhoto = (key) => call('POST', '/api/photos/delete', { key });

// Upload a File and return its stored key (or null on failure). The PUT goes
// straight to the presigned URL (S3 in the cloud), not through the API.
export async function uploadPhoto(file) {
  const type = file.type || 'image/jpeg';
  const res = await call('POST', '/api/photos', { contentType: type });
  if (!res?.uploadUrl) return null;
  try {
    const put = await fetch(res.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': type } });
    return put.ok ? res.key : null;
  } catch {
    return null;
  }
}

// First sign-in on a fresh cloud account: materialize the design's seed
// day page so the app opens looking like the handoff.
export async function seedRemote(tasks, projects) {
  const created = [];
  for (const t of tasks) {
    const remote = await createTask(t);
    created.push(remote ?? { ...t, id: 'local' + created.length });
  }
  for (const p of projects) await putProject(p);
  return created;
}
