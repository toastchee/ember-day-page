import { useRef, useState } from 'react';
import { eyebrow, screenTitle, priColors } from '../data';
import { TODAY } from '../api';
import PhotoThumb from './PhotoThumb';

// "2026-07-05" → "Saturday · July 5"
const dateLabel = new Date(`${TODAY}T00:00:00`)
  .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  .replace(', ', ' · ');

const SWIPE_CLAMP = 110;
const SWIPE_COMMIT = 70;
// Movement under this (px) at release counts as a tap, not a drag, so the
// checkbox/row click still fires. Above it we treat the gesture as a swipe
// and suppress the click.
const TAP_SLOP = 10;

export default function Today({
  tasks,
  patchTask,
  addTask,
  reminderOn,
  onOpenReminders,
  onOpenDetail,
}) {
  const [draft, setDraft] = useState('');
  const [swipe, setSwipe] = useState({ i: -1, dx: 0 });
  const gesture = useRef(null);
  const swiped = useRef(false);
  const inputRef = useRef(null);

  const doneCount = tasks.filter((t) => t.done).length;

  const onPointerDown = (e, i) => {
    // Note: do NOT capture the pointer here. Capturing on a plain click
    // retargets the resulting `click` to this row (which has no handler)
    // instead of the checkbox/text child — that's what breaks clicking on a
    // desktop mouse. We only capture once a real drag begins (see below).
    gesture.current = { i, x: e.clientX, on: true, captured: false, pointerId: e.pointerId, el: e.currentTarget };
    swiped.current = false;
  };

  const onPointerMove = (e, i) => {
    const g = gesture.current;
    if (!g || !g.on || g.i !== i) return;
    const dx = Math.max(-SWIPE_CLAMP, Math.min(SWIPE_CLAMP, e.clientX - g.x));
    g.dx = dx;
    if (Math.abs(dx) > TAP_SLOP) {
      // A real drag has started — capture the pointer now so the swipe keeps
      // tracking even if the cursor leaves the row, and show the drag.
      if (!g.captured) {
        try {
          g.el.setPointerCapture(g.pointerId);
        } catch {
          // pointer may already be inactive (e.g. synthetic events)
        }
        g.captured = true;
      }
      setSwipe({ i, dx });
    } else if (swipe.i === i) {
      setSwipe({ i: -1, dx: 0 });
    }
  };

  const onPointerUp = (i) => {
    const g = gesture.current;
    if (!g || g.i !== i) return;
    g.on = false;
    const dx = g.dx || 0;
    let committed = false;
    if (dx > SWIPE_COMMIT) {
      patchTask(i, { done: !tasks[i].done, moved: false });
      committed = true;
    } else if (dx < -SWIPE_COMMIT) {
      patchTask(i, { moved: !tasks[i].moved, done: false });
      committed = true;
    }
    // Suppress the click that follows only after a committed swipe, so it
    // doesn't double-fire. Any tap — even a slightly draggy one — still
    // toggles the checkbox / opens the detail via its normal click.
    swiped.current = committed;
    gesture.current = null;
    setSwipe({ i: -1, dx: 0 });
  };

  const commitDraft = () => {
    const txt = draft.trim();
    if (!txt) return;
    addTask(txt);
    setDraft('');
    // Keep the input visible and focused so several todos can be added in a
    // row — otherwise a growing list pushes it out of view.
    requestAnimationFrame(() => {
      inputRef.current?.scrollIntoView({ block: 'nearest' });
      inputRef.current?.focus();
    });
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '14px 22px 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={eyebrow}>{dateLabel}</div>
          <div style={screenTitle}>The day's plan</div>
        </div>
        <button
          onClick={onOpenReminders}
          style={{
            width: 40, height: 40, borderRadius: 12, border: '1px solid #e8ddc9',
            background: '#fffdf8', fontSize: 16, display: 'flex', alignItems: 'center',
            justifyContent: 'center', position: 'relative', marginTop: 4,
          }}
        >
          🔔
          {reminderOn && (
            <span style={{
              position: 'absolute', top: 5, right: 6, width: 7, height: 7,
              borderRadius: '50%', background: '#b4573e', border: '1.5px solid #fbf7ee',
            }} />
          )}
        </button>
      </div>

      <div style={{ margin: '12px 22px 0', font: "400 12px Karla,sans-serif", color: '#a4906f' }}>
        {doneCount} of {tasks.length} done — the rest can wait
      </div>

      <div className="scroll-y" style={{ margin: '8px 22px 0', flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {tasks.map((k, i) => {
          const faded = k.done || k.moved;
          const subDone = k.subs.filter((x) => x.done).length;
          const swiping = swipe.i === i;
          return (
            <div key={i} style={{ position: 'relative', flex: 'none' }}>
              <div style={{
                position: 'absolute', inset: 0, borderRadius: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px',
                background: swiping ? (swipe.dx > 0 ? '#7a8c4e' : '#b4573e') : 'transparent',
                opacity: swiping ? Math.min(1, Math.abs(swipe.dx) / SWIPE_COMMIT) : 0,
              }}>
                <span style={{ font: "700 12px Karla,sans-serif", color: '#fff' }}>✓ done</span>
                <span style={{ font: "700 12px Karla,sans-serif", color: '#fff' }}>tomorrow ›</span>
              </div>
              <div
                onPointerDown={(e) => onPointerDown(e, i)}
                onPointerMove={(e) => onPointerMove(e, i)}
                onPointerUp={() => onPointerUp(i)}
                onPointerCancel={() => onPointerUp(i)}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 14px',
                  background: faded ? 'rgba(255,253,248,.5)' : '#fffdf8',
                  border: `1px solid ${faded ? '#f0e7d6' : '#e8ddc9'}`,
                  borderRadius: 14, position: 'relative', touchAction: 'pan-y',
                  transform: `translateX(${swiping ? swipe.dx : 0}px)`,
                  transition: swiping ? 'background 200ms ease' : 'all 200ms ease',
                }}
              >
                <button
                  onClick={() => {
                    if (swiped.current) return;
                    patchTask(i, { done: !k.done, moved: false });
                  }}
                  style={{
                    width: 24, height: 24, flex: 'none', borderRadius: 8,
                    border: `1.5px solid ${k.done ? '#b4573e' : k.moved ? '#c9b795' : '#d8c8a8'}`,
                    background: k.done ? '#b4573e' : '#fff', color: k.done ? '#fff' : '#b4573e',
                    font: "700 13px Karla,sans-serif", display: 'flex', alignItems: 'center',
                    justifyContent: 'center', transition: 'all 180ms ease',
                  }}
                >
                  {k.done ? '✓' : k.moved ? '›' : ''}
                </button>
                <div
                  style={{ flex: 1, minWidth: 0 }}
                  onClick={() => {
                    if (swiped.current) return;
                    onOpenDetail(i);
                  }}
                >
                  <div style={{
                    font: "500 15px/1.35 Karla,sans-serif",
                    color: faded ? '#b3a184' : '#2e2620',
                    textDecoration: k.done ? 'line-through' : 'none',
                    cursor: 'pointer',
                  }}>
                    {k.txt}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 3, alignItems: 'center' }}>
                    {k.moved && (
                      <span style={{ font: "600 10px Karla,sans-serif", color: '#8a7a6a', background: 'rgba(0,0,0,.05)', padding: '2px 7px', borderRadius: 999 }}>
                        › tomorrow
                      </span>
                    )}
                    {!!k.due && !k.done && !k.moved && (
                      <span style={{ font: "600 10px Karla,sans-serif", color: '#b4573e', background: 'rgba(180,87,62,.1)', padding: '2px 7px', borderRadius: 999 }}>
                        {k.due}
                      </span>
                    )}
                    {k.rec && <span style={{ font: "600 10px Karla,sans-serif", color: '#8a7a6a' }}>↻ weekly</span>}
                    {k.subs.length > 0 && (
                      <span style={{ font: "600 10px Karla,sans-serif", color: '#a4906f' }}>
                        {subDone} of {k.subs.length} steps
                      </span>
                    )}
                  </div>
                </div>
                {k.photo && (
                  <PhotoThumb
                    photoKey={k.photo}
                    size={34}
                    radius={8}
                    style={{ marginTop: 1 }}
                    onClick={() => { if (!swiped.current) onOpenDetail(i); }}
                  />
                )}
                <div style={{
                  width: 6, height: 6, borderRadius: '50%', marginTop: 8, flex: 'none',
                  background: faded ? 'transparent' : priColors[k.pri],
                }} />
              </div>
            </div>
          );
        })}

        {/* A real form so the phone keyboard's return/Go key submits reliably —
            onKeyDown + e.key==='Enter' is unreliable on mobile IME keyboards. */}
        <form
          onSubmit={(e) => { e.preventDefault(); commitDraft(); }}
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', border: '1.5px dashed #d8c8a8', borderRadius: 14, flex: 'none', margin: 0 }}
        >
          <button
            type="submit"
            aria-label="Add task"
            style={{ border: 'none', background: 'transparent', padding: 0, color: '#b4573e', font: "600 15px Karla,sans-serif", lineHeight: 1 }}
          >
            +
          </button>
          <input
            ref={inputRef}
            placeholder="Add to today…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            enterKeyHint="done"
            autoCapitalize="sentences"
            style={{ flex: 1, border: 'none', background: 'transparent', font: "400 14px Karla,sans-serif", color: '#2e2620' }}
          />
        </form>
      </div>
    </div>
  );
}
