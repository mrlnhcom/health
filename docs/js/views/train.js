// T-02 Train: this week's plan, next session, weekly volume, strength and history.
import * as db from '../lib/data.js';
import { html, raw, icon, bindActions, toast, openSheet, constructionLines, pct, $ } from '../lib/ui.js';
import { BY_ID, EQUIPMENT, MUSCLES } from '../lib/exercises.js';
import { buildProgram, blockWeek, nextDayIndex, estimateMinutes, setsThisWeek, setsPerMuscle, personalRecords, historyByExercise, suggest, readHevy, DEFAULT_EQUIPMENT } from '../lib/training.js';
import { loadActive, startWorkout } from '../lib/session.js';
import { localDate, addDays, parseDate, fmtDay, fmtTime, fmt } from '../lib/calc.js';

const VOLUME_TARGET = [10, 16];
const SHOWN_MUSCLES = ['chest', 'back', 'side_delts', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves'];

/** Monday of the week containing a date. */
const weekStart = (day) => { const d = parseDate(day); return addDays(day, -((d.getDay() + 6) % 7)); };
const minutes = (w) => (w.ended_at ? Math.round((new Date(w.ended_at) - new Date(w.started_at)) / 60000) : null);

function programSheet(program, onSave) {
  const eq = program?.equipment || DEFAULT_EQUIPMENT;
  const mins = program?.session_minutes || 60;
  const s = openSheet(String(html`<h2>${program ? 'Program settings' : 'Build your program'}</h2>
    <p class="note">Three full-body sessions a week. Each one trains legs, a push, a pull and two smaller muscles, in 6-week blocks that get harder, then a lighter week.</p>
    <form id="pf">
      <div class="label" style="margin-top:12px">Session length</div>
      <div class="hstack">${[45, 60].map((m) => html`<label class="chip"><input type="radio" name="mins" value="${m}" ${m === mins ? raw('checked') : ''}> ${m} min</label>`)}</div>
      <div class="label" style="margin-top:14px">Your gym has</div>
      <div class="hstack wrap">${Object.entries(EQUIPMENT).map(([k, v]) => html`<label class="chip"><input type="checkbox" name="eq" value="${k}" ${eq.includes(k) ? raw('checked') : ''}> ${v}</label>`)}</div>
      ${program ? html`<p class="note" style="margin-top:12px">Saving builds a new program and restarts the block at week 1. Your history stays.</p>` : ''}
      <button class="btn primary block" style="margin-top:16px">${program ? 'Rebuild program' : 'Build program'}</button>
    </form>`));
  $('#pf', s.el).onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const equipment = f.getAll('eq');
    const p = buildProgram({ equipment, session_minutes: Number(f.get('mins')) });
    if (p.days.some((d) => d.exercises.length < 4)) { toast('Not enough equipment for a full program. Tick more items.'); return; }
    await db.createProgram({ ...p, started_on: localDate() });
    s.close(); toast('Program ready'); onSave();
  };
}

function workoutSheet(w, sets, onChange) {
  const mine = sets.filter((s) => s.workout_id === w.id).sort((a, b) => a.exercise_order - b.exercise_order || a.set_index - b.set_index);
  const groups = [];
  for (const s of mine) {
    let g = groups[groups.length - 1];
    if (!g || g.id !== s.exercise_id || g.order !== s.exercise_order) groups.push(g = { id: s.exercise_id, order: s.exercise_order, name: s.exercise_name, sets: [] });
    g.sets.push(s);
  }
  const s = openSheet(String(html`<h2>${w.name}</h2>
    <p class="sub">${fmtDay(localDate(new Date(w.started_at)), { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })} · ${fmtTime(w.started_at)}${minutes(w) ? ` · ${minutes(w)} min` : ''}${w.source === 'hevy' ? ' · from Hevy' : ''}</p>
    ${groups.map((g) => html`<div class="row"><div><div class="name">${g.name}</div>
      <div class="sub">${g.sets.map((x) => `${x.is_warmup ? 'w ' : ''}${x.weight_lb > 0 ? `${Number(x.weight_lb)}×` : ''}${x.reps ?? '–'}${x.rir != null ? ` @${x.rir}` : ''}`).join(' · ')}</div></div></div>`)}
    ${mine.some((x) => x.correction) ? html`<p class="note">Some Hevy weights were converted to full totals (bench logged per side, RDLs logged as both dumbbells).</p>` : ''}
    <button class="btn ghost block" style="color:var(--bad);margin-top:12px" data-del>Delete workout</button>`));
  s.el.querySelector('[data-del]').onclick = async () => {
    if (!confirm('Delete this workout and its sets?')) return;
    await db.deleteWorkout(w.id); s.close(); toast('Workout deleted'); onChange();
  };
}

function importSheet(onDone) {
  const s = openSheet(String(html`<h2>Import from Hevy</h2>
    <p class="note">In Hevy: Settings, Export & Import Data, Export Workouts. Then pick the workout_data.csv file here. Bench logged as plates per side and RDLs logged as both dumbbells are converted to real totals. Workouts already imported are skipped.</p>
    <input id="hf" type="file" accept=".csv,text/csv">
    <div id="hstatus" class="note"></div>`));
  $('#hf', s.el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const status = $('#hstatus', s.el);
    try {
      const parsed = readHevy(await file.text());
      status.textContent = `Found ${parsed.workouts.length} workouts and ${parsed.sets} sets. Importing…`;
      const r = await db.importWorkouts(parsed.workouts, (n, t) => { status.textContent = `Importing sets ${n} of ${t}…`; });
      status.textContent = `Imported ${r.workouts} workouts (${r.sets} sets)${r.skipped ? `, skipped ${r.skipped} already here` : ''}.`;
      toast('Hevy history imported'); onDone();
    } catch (err) { console.error(err); status.textContent = `Couldn't import: ${err.message}`; }
  };
}

export async function render(root, ctx, alive) {
  const [program, data] = await Promise.all([db.activeProgram(), db.trainingData()]);
  if (!alive()) return;
  const active = loadActive();
  const today = localDate();
  const history = historyByExercise(data.workouts, data.sets);
  const wk = program ? blockWeek(program) : null;
  const nextIdx = program ? nextDayIndex(program, data.workouts) : 0;

  // This calendar week (Mon-Sun).
  const monday = weekStart(today);
  const weekWorkouts = data.workouts.filter((w) => localDate(new Date(w.started_at)) >= monday);
  const weekIds = new Set(weekWorkouts.map((w) => w.id));
  const vol = setsPerMuscle(data.sets.filter((s) => weekIds.has(s.workout_id)));
  const prs = personalRecords(history).filter((p) => BY_ID[p.id]).slice(0, 8);
  const recent = data.workouts.slice(0, 12);

  const dayCard = (day, i, isNext) => {
    const items = day.exercises.map((slot) => {
      const sg = suggest(slot, history.get(slot.id) || [], wk);
      return html`<div class="plan-line"><span>${BY_ID[slot.id]?.name || slot.id}</span>
        <span class="m">${setsThisWeek(slot, wk)}×${slot.rep_min}–${slot.rep_max}${sg.weight ? ` · ${sg.weight} lb` : ''}</span></div>`;
    });
    return isNext
      ? html`<div class="card">
          <div class="row" style="border:0;padding:0 0 6px"><div><div class="label">Next up · day ${i + 1} of ${program.days.length}</div>
            <div class="stat" style="margin-top:4px">${day.name}</div><div class="sub">${day.exercises.length} exercises · about ${estimateMinutes(day)} min</div></div></div>
          ${items}
          <button class="btn primary block" style="margin-top:12px" data-action="start" data-day="${i}">Start workout</button></div>`
      : html`<details class="day-more"><summary><span class="name">${day.name}</span><span class="sub"> · day ${i + 1}</span></summary>${items}
          <button class="btn small" style="margin-top:8px" data-action="start" data-day="${i}">Start this one instead</button></details>`;
  };

  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-02 · Train</span>
      ${program ? html`<button class="icon-btn" data-action="settings" aria-label="Program settings">${icon('gear')}</button>` : ''}</div>
    <h1 class="title">${program
      ? html`Week ${wk.week} <span class="accent">of ${wk.weeks}.</span>`
      : html`Your <span class="accent">program.</span>`}</h1>
    ${program ? html`<p class="sub" style="margin-top:-6px">${wk.deload ? 'Lighter week: fewer sets, 10% less weight, stop 4 reps short.' : `Block ${wk.block} · stop each set with about ${wk.rir} reps in reserve.`}</p>` : ''}

    ${active ? html`<div class="card-dark" style="margin-top:12px">${constructionLines()}
        <div class="label">In progress</div>
        <div class="stat" style="color:#fff;margin:4px 0">${active.name}</div>
        <div class="note" style="color:#C9CCD0">Started ${fmtTime(active.started_at)} · ${active.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)} sets logged</div>
        <button class="btn primary block" style="margin-top:10px" data-action="resume">Resume workout</button></div>` : ''}

    ${!program ? html`<div class="card-plan" style="margin-top:12px">
        <div class="label">Not set up yet</div>
        <div style="font-weight:700;margin:4px 0">3 full-body sessions a week, 45–60 min</div>
        <div class="note">The coach picks exercises for your gym, sets your rep ranges, and suggests every weight from your history.</div>
        <button class="btn primary block" style="margin-top:12px" data-action="build">Build my program</button></div>`
      : html`<div class="section">${dayCard(program.days[nextIdx], nextIdx, true)}
          <div style="margin-top:10px">${program.days.map((d, i) => (i === nextIdx ? '' : dayCard(d, i, false)))}</div></div>`}

    <div class="section">
      <span class="label">This week · ${weekWorkouts.length} of 3 sessions</span>
      ${SHOWN_MUSCLES.map((m) => html`<div class="vol-row"><span>${MUSCLES[m]}</span>
        <div class="bar ${vol[m] >= VOLUME_TARGET[0] ? 'accent' : ''}"><i style="width:${pct(vol[m] || 0, VOLUME_TARGET[1])}%"></i></div>
        <span class="m">${fmt(vol[m] || 0, (vol[m] || 0) % 1 ? 1 : 0)}</span></div>`)}
      <p class="note">Hard sets per muscle. Aim for ${VOLUME_TARGET[0]}–${VOLUME_TARGET[1]} a week; supporting muscles count half.</p>
    </div>

    <div class="section">
      <span class="label">Strength · best estimated 1-rep max</span>
      ${prs.length ? prs.map((p) => html`<div class="row"><div><div class="name">${p.name}</div>
          <div class="sub">${p.weight}×${p.reps} on ${fmtDay(p.date, { month: 'short', day: 'numeric', year: 'numeric' })} · ${p.sessions} sessions</div></div>
          <div class="stat">${fmt(p.e1rm)}<small> lb</small></div></div>`)
        : html`<p class="note">Records show up after your first workouts.</p>`}
    </div>

    <div class="section">
      <span class="label">History</span>
      ${recent.length ? recent.map((w) => html`<button class="row row-btn" data-action="workout" data-id="${w.id}"><div>
          <div class="name">${w.name}</div><div class="sub">${fmtDay(localDate(new Date(w.started_at)))}${minutes(w) ? ` · ${minutes(w)} min` : ''} · ${data.sets.filter((s) => s.workout_id === w.id && !s.is_warmup).length} sets${w.source === 'hevy' ? ' · Hevy' : ''}</div></div>${icon('right', 18)}</button>`)
        : html`<p class="note">No workouts yet.</p>`}
      ${data.workouts.length > recent.length ? html`<p class="note">${data.workouts.length - recent.length} older workouts are kept for suggestions and records.</p>` : ''}
      <div class="hstack" style="margin-top:10px">
        <button class="btn small" data-action="empty">${icon('plus', 16)} Empty workout</button>
        <button class="btn small" data-action="import">Import from Hevy</button>
      </div>
    </div>`);

  const refresh = () => ctx.rerender();
  const go = (fn) => { if (active && !confirm('A workout is already in progress. Replace it?')) return; fn(); ctx.go('workout'); };
  bindActions(root, {
    build: () => programSheet(null, refresh),
    settings: () => programSheet(program, refresh),
    start: (el) => go(() => startWorkout(program, Number(el.dataset.day), data)),
    empty: () => go(() => startWorkout(null, 0, data)),
    resume: () => ctx.go('workout'),
    workout: (el) => workoutSheet(data.workouts.find((w) => w.id === el.dataset.id), data.sets, refresh),
    import: () => importSheet(refresh),
  });
}
