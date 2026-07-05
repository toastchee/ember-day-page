import { useEffect, useRef, useState } from 'react';
import Sheet from './Sheet';
import PhotoThumb from './PhotoThumb';
import { priColors, sectionLabel } from '../data';
import { uploadPhoto, deletePhoto } from '../api';

const PRIORITIES = [
  [1, 'low'],
  [2, 'medium'],
  [3, 'high'],
];

export default function TaskDetailSheet({ task, onPatch, onClose }) {
  const toggleStep = (i) =>
    onPatch({ subs: task.subs.map((s, si) => (si === i ? { ...s, done: !s.done } : s)) });

  // Editable title. Keep a local draft while typing; commit on blur/Enter.
  const [title, setTitle] = useState(task.txt);
  const [editing, setEditing] = useState(false);
  const titleRef = useRef(null);

  const autosize = () => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(autosize, []);

  const commitTitle = () => {
    setEditing(false);
    const t = title.trim();
    if (t && t !== task.txt) onPatch({ txt: t });
    else if (!t) setTitle(task.txt); // never allow an empty title
  };

  // Photo attachment
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const onPickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be re-picked later
    if (!file) return;
    setUploading(true);
    const key = await uploadPhoto(file);
    setUploading(false);
    if (key) onPatch({ photo: key });
  };
  const removePhoto = () => {
    const old = task.photo;
    onPatch({ photo: '' });
    if (old) deletePhoto(old);
  };

  return (
    <Sheet onClose={onClose}>
      <textarea
        ref={titleRef}
        value={title}
        rows={1}
        aria-label="Task title"
        placeholder="Task title"
        onChange={(e) => { setTitle(e.target.value); autosize(); }}
        onFocus={() => setEditing(true)}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        }}
        style={{
          width: '100%', boxSizing: 'border-box', display: 'block',
          border: 'none', resize: 'none', outline: 'none', overflow: 'hidden',
          font: "500 22px/1.25 Newsreader,serif", color: '#2e2620',
          padding: '4px 8px', margin: '-4px -8px 0',
          borderRadius: 8, background: editing ? '#f1e6d2' : 'transparent',
          transition: 'background 150ms ease',
        }}
      />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0 16px' }}>
        {!!task.proj && (
          <span style={{ font: "600 10.5px Karla,sans-serif", color: '#8a7a6a', background: 'rgba(0,0,0,.05)', padding: '3px 9px', borderRadius: 999 }}>
            {task.proj}
          </span>
        )}
        <span style={{ font: "600 10.5px Karla,sans-serif", color: '#b4573e', background: 'rgba(180,87,62,.1)', padding: '3px 9px', borderRadius: 999 }}>
          {task.due || 'no due time'}
        </span>
        {task.rec && <span style={{ font: "600 10.5px Karla,sans-serif", color: '#8a7a6a' }}>↻ weekly</span>}
      </div>

      <div style={{ ...sectionLabel, marginBottom: 8 }}>Priority</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {PRIORITIES.map(([p, label]) => {
          const active = task.pri === p;
          return (
            <button
              key={p}
              onClick={() => onPatch({ pri: p })}
              style={{
                flex: 1, border: `1px solid ${active ? priColors[p] : '#e8ddc9'}`,
                padding: '8px 0', borderRadius: 10, font: "600 12px Karla,sans-serif",
                background: active ? priColors[p] : '#fff',
                color: active ? '#fff' : '#8a7a6a',
                transition: 'all 180ms ease',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div style={{ ...sectionLabel, marginBottom: 8 }}>Photo</div>
      <div style={{ marginBottom: 16 }}>
        {task.photo ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <PhotoThumb photoKey={task.photo} size={88} radius={12} />
            <button
              onClick={removePhoto}
              style={{ border: 'none', background: 'transparent', color: '#b4573e', font: "600 12px Karla,sans-serif", padding: '4px 0', textDecoration: 'underline' }}
            >
              Remove photo
            </button>
          </div>
        ) : (
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%',
              border: '1.5px dashed #d8c8a8', background: '#fffdf8', color: '#8a7a6a',
              font: "600 13px Karla,sans-serif", padding: '12px 0', borderRadius: 12,
              opacity: uploading ? 0.6 : 1,
            }}
          >
            {uploading ? 'Uploading…' : '＋ Add a photo'}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" onChange={onPickPhoto} style={{ display: 'none' }} />
      </div>

      {task.subs.length > 0 && (
        <>
          <div style={{ ...sectionLabel, marginBottom: 6 }}>Steps</div>
          <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 14 }}>
            {task.subs.map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #f4ecdc' }}>
                <button
                  onClick={() => toggleStep(i)}
                  style={{
                    width: 20, height: 20, flex: 'none', borderRadius: 7,
                    border: `1.5px solid ${s.done ? '#b4573e' : '#d8c8a8'}`,
                    background: s.done ? '#b4573e' : '#fff', color: '#fff',
                    font: "700 11px Karla,sans-serif", display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  {s.done ? '✓' : ''}
                </button>
                <div style={{
                  flex: 1, font: "500 14px/1.4 Karla,sans-serif",
                  color: s.done ? '#b3a184' : '#2e2620',
                  textDecoration: s.done ? 'line-through' : 'none',
                }}>
                  {s.txt}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={() => {
            onPatch({ moved: !task.moved, done: false });
            onClose();
          }}
          style={{
            flex: 1, border: '1px solid #e0d4bd', background: '#fffdf8', color: '#8a7a6a',
            font: "700 13px Karla,sans-serif", padding: '13px 0', borderRadius: 14,
          }}
        >
          {task.moved ? '‹ Bring back to today' : '› Move to tomorrow'}
        </button>
        <button
          onClick={onClose}
          style={{
            flex: 1, border: 'none', background: '#2e2620', color: '#f6efe1',
            font: "700 13px Karla,sans-serif", padding: '13px 0', borderRadius: 14,
          }}
        >
          Done
        </button>
      </div>
    </Sheet>
  );
}
