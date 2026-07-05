// Zero-dependency local dev API. Same routes as the deployed Lambda, backed
// by a JSON file (backend/local/db.json). Auth is faked: the frontend sends
// an `x-user` header (Cognito's JWT `sub` claim fills this role in the cloud).
//
//   node backend/local/server.js   →  http://localhost:8787/api/...

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { route } from '../src/router.js';
import { seedUser } from './seed.js';

const PORT = process.env.PORT || 8787;
const DB_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'db.json');

let db = fs.existsSync(DB_PATH) ? JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) : { users: {} };
let writeTimer = null;
const persist = () => {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)), 100);
};

const userData = (user) => {
  if (!db.users[user]) {
    db.users[user] = seedUser();
    persist();
  }
  return db.users[user];
};

const fileStore = {
  async listTasks(u) { return userData(u).tasks; },
  async getTask(u, id) { return userData(u).tasks.find((t) => t.id === id) ?? null; },
  async putTask(u, task) {
    const tasks = userData(u).tasks;
    const i = tasks.findIndex((t) => t.id === task.id);
    i >= 0 ? (tasks[i] = task) : tasks.push(task);
    persist();
  },
  async deleteTask(u, id) {
    const d = userData(u);
    d.tasks = d.tasks.filter((t) => t.id !== id);
    persist();
  },
  async listProjects(u) { return userData(u).projects; },
  async putProject(u, project) {
    const projects = userData(u).projects;
    const i = projects.findIndex((p) => p.id === project.id);
    i >= 0 ? (projects[i] = project) : projects.push(project);
    persist();
  },
  async getReminder(u) { return userData(u).reminder; },
  async putReminder(u, reminder) {
    userData(u).reminder = reminder;
    persist();
  },
  async getNote(u, date) { return userData(u).notes[date] ?? ''; },
  async putNote(u, date, text) {
    userData(u).notes[date] = text;
    persist();
  },
  // Local photo storage: in-memory blobs served from /photo-put + /photo-get,
  // mirroring the cloud's presigned-S3 upload/view without needing AWS.
  async presignPhotoUpload(u, contentType) {
    const key = `photos/${u}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return { uploadUrl: `http://localhost:${PORT}/photo-put/${encodeURIComponent(key)}`, key, contentType };
  },
  async presignPhotoView(u, key) {
    return `http://localhost:${PORT}/photo-get/${encodeURIComponent(key)}`;
  },
  async deletePhoto(u, key) {
    delete photoBlobs[key];
  },
};

// key → { buf, contentType }
const photoBlobs = {};

const server = http.createServer(async (req, res) => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type,x-user',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  };
  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers);
    return res.end();
  }

  const path = new URL(req.url, 'http://localhost').pathname;
  // Raw photo blob routes (binary bodies) — handled before JSON parsing.
  if (path.startsWith('/photo-put/')) {
    const key = decodeURIComponent(path.slice('/photo-put/'.length));
    const parts = [];
    for await (const c of req) parts.push(c);
    photoBlobs[key] = { buf: Buffer.concat(parts), contentType: req.headers['content-type'] || 'image/jpeg' };
    res.writeHead(200, headers);
    return res.end('{}');
  }
  if (path.startsWith('/photo-get/')) {
    const key = decodeURIComponent(path.slice('/photo-get/'.length));
    const blob = photoBlobs[key];
    if (!blob) { res.writeHead(404, headers); return res.end('{}'); }
    res.writeHead(200, { 'Content-Type': blob.contentType, 'Access-Control-Allow-Origin': '*' });
    return res.end(blob.buf);
  }

  const chunks = [];
  for await (const c of req) chunks.push(c);
  let body = null;
  try {
    body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null;
  } catch {
    res.writeHead(400, headers);
    return res.end(JSON.stringify({ error: 'invalid JSON' }));
  }
  const user = String(req.headers['x-user'] || 'demo').slice(0, 120);
  const url = new URL(req.url, 'http://localhost');
  try {
    const out = await route(fileStore, user, req.method, url.pathname, body);
    res.writeHead(out.status, headers);
    res.end(out.body === null ? '' : JSON.stringify(out.body));
  } catch (err) {
    console.error(err);
    res.writeHead(500, headers);
    res.end(JSON.stringify({ error: 'internal error' }));
  }
});

server.listen(PORT, () => console.log(`ember dev api on http://localhost:${PORT}`));
