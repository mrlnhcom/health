// T-02.1 Workout: the live logger. State lives on the phone until Finish.
import * as db from '../lib/data.js';
import { html, raw, icon, bindActions, toast, openSheet, $ } from '../lib/ui.js';
import { BY_ID, EXERCISES, MUSCLES, swapsFor, demoUrl } from '../lib/exercises.js';
import { nextSetWeight, platesPerSide, e1rm } from '../lib/training.js';
import { loadActive, saveActive, clearActive, addExercise, swapExercise } from '../lib/session.js';
import { DEFAULT_EQUIPMENT } from '../lib/training.js';

const RIR_OPTIONS = [0, 1, 2, 3, 4, 5];
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const elapsed = (iso) => Math.max(0, Math.round((Date.now() - new Date(iso)) / 1000));
let ticker = null;

function setRow(ex, i, j) {
  const s = ex.sets[j];
  const bw = BY_ID[ex.id]?.bodyweight;
  return html`<div class="set-row ${s.done ? 'done' : ''}">
    <span class="set-n m">${j + 1}</span>
    ${bw ? html`<span class="set-bw m">BW</span>` : html`<input class="set-in" inputmode="decimal" type="number" step="2.5" min="0" placeholder="lb" aria-label="Weight lb" data-i="${i}" data-j="${j}" data-f="weight" value="${s.weight ?? ''}">`}
    <input class="set-in" inputmode="numeric" type="number" min="0" placeholder="reps" aria-label="Reps" data-i="${i}" data-j="${j}" data-f="reps" value="${s.reps ?? ''}">
    <select class="set-rir" aria-label="Reps in reserve" data-i="${i}" data-j="${j}" data-f="rir">
      ${RIR_OPTIONS.map((r) => html`<option value="${r}" ${s.rir === r ? raw('selected') : ''}>${r === 5 ? '5+' : r} RIR</option>`)}
    </select>
    <button class="set-check" data-action="toggle-set" data-i="${i}" data-j="${j}" aria-label="${s.done ? 'Undo set' : 'Log set'}" aria-pressed="${s.done}">${icon('check', 20)}</button>
  </div>`;
}

function exerciseCard(ex, i) {
  const lib = BY_ID[ex.id];
  const p = ex.plan;
  const plates = lib?.barbell && p.weight > 45 ? platesPerSide(p.weight) : [];
  return html`<div class="ex-card" id="ex-${i}">
    <div class="ex-head">
      <button class="ex-name" data-action="info" data-i="${i}">${ex.name}</button>
      <button class="icon-btn" data-action="ex-menu" data-i="${i}" aria-label="Exercise options">${raw('<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>')}</button>
    </div>
    <div class="ex-plan">
      <span class="m">Today</span> ${p.weight ? html`<b>${p.weight} lb</b> × ` : ''}<b>${p.reps}</b>${p.weight || !lib?.bodyweight ? '' : ' reps'} @ ${p.rir} RIR · ${ex.slot.rep_min}–${ex.slot.rep_max} reps
      ${p.note ? html`<div class="sub">${p.note}</div>` : ''}
      ${ex.last ? html`<div class="sub"><span class="m">Last</span> ${ex.last}</div>` : ''}
      ${ex.warmups.length ? html`<div class="sub"><span class="m">Warm-up</span> ${ex.warmups.map((w) => `${w.weight}×${w.reps}`).join(' · ')}</div>` : ''}
      ${plates.length ? html`<div class="sub"><span class="m">Plates / side</span> ${plates.join(' + ')}</div>` : ''}
    </div>
    <div class="set-head m"><span>Set</span><span>${lib?.bodyweight ? '' : 'lb'}</span><span>Reps</span><span>Effort</span><span></span></div>
    ${ex.sets.map((_, j) => setRow(ex, i, j))}
    <button class="btn ghost small" data-action="add-set" data-i="${i}">${icon('plus', 16)} Add set</button>
  </div>`;
}

export async function render(root, ctx, alive) {
  const w = loadActive();
  if (!w) { ctx.go('train'); return; }
  const data = await db.trainingData();
  if (!alive()) return;
  const equipment = (await db.activeProgram().catch(() => null))?.equipment || DEFAULT_EQUIPMENT;
  if (!alive()) return;

  const doneSets = () => w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const save = () => saveActive(w);

  const draw = () => {
    root.innerHTML = String(html`
      <div class="sheet-head"><span class="label">T-02.1 · ${w.wk.week ? `Week ${w.wk.week}${w.wk.deload ? ' · lighter week' : ''}` : 'Workout'}</span>
        <span class="m" id="clock">${mmss(elapsed(w.started_at))}</span></div>
      <h1 class="title">${w.name}<span class="accent">.</span></h1>
      <p class="note">Log each set with the check. Effort is reps in reserve: how many more reps you could have done.</p>
      ${w.exercises.map((ex, i) => exerciseCard(ex, i))}
      <div class="hstack" style="margin:18px 0 8px">
        <button class="btn" data-action="add-ex">${icon('plus', 18)} Add exercise</button>
      </div>
      <button class="btn primary block" data-action="finish">Finish workout · <span id="done-count">${doneSets()}</span> sets</button>
      <button class="btn ghost block" style="margin-top:8px;color:var(--bad)" data-action="discard">Discard workout</button>
      <div class="rest-bar" id="rest" hidden></div>`);
    drawRest();
  };

  // Rest timer: stored as an end time so it survives the screen locking.
  const drawRest = () => {
    const el = $('#rest', root);
    if (!el) return;
    const left = w.rest ? Math.round((w.rest.until - Date.now()) / 1000) : null;
    if (left == null || left < -30) { el.hidden = true; return; }
    el.hidden = false;
    el.className = `rest-bar ${left <= 0 ? 'over' : ''}`;
    el.innerHTML = left > 0
      ? `<span class="m">Rest</span><b>${mmss(left)}</b><button class="chip" data-action="rest-add">+30s</button><button class="chip" data-action="rest-skip">Skip</button>`
      : `<b>Rest done: next set</b><button class="chip" data-action="rest-skip">OK</button>`;
  };
  clearInterval(ticker);
  ticker = setInterval(() => {
    if (!document.body.contains(root) || location.hash !== '#/workout') { clearInterval(ticker); return; }
    const c = $('#clock', root); if (c) c.textContent = mmss(elapsed(w.started_at));
    const before = w.rest && w.rest.until > Date.now();
    drawRest();
    if (before && w.rest.until <= Date.now() && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }, 1000);

  // Typing updates the saved state without redrawing (keeps the keyboard up).
  root.oninput = root.onchange = (e) => {
    const t = e.target;
    if (!t.dataset || t.dataset.f == null) return;
    const s = w.exercises[t.dataset.i].sets[t.dataset.j];
    const v = t.value === '' ? null : Number(t.value);
    s[t.dataset.f] = v;
    save();
  };

  const startRest = (ex) => { w.rest = { until: Date.now() + ex.slot.rest_s * 1000 }; save(); drawRest(); };

  bindActions(root, {
    'toggle-set': (el) => {
      const i = Number(el.dataset.i), j = Number(el.dataset.j);
      const ex = w.exercises[i], s = ex.sets[j];
      const bw = BY_ID[ex.id]?.bodyweight;
      if (!s.done && (!s.reps || (!bw && s.weight == null))) { toast('Enter weight and reps first'); return; }
      s.done = !s.done;
      if (s.done) {
        // Carry what was lifted into the remaining sets, adjusted if this set was far off plan.
        const next = nextSetWeight(s, ex.plan, BY_ID[ex.id]);
        if (next !== s.weight) toast(`Set ${j + 1} was ${s.rir > ex.plan.rir ? 'easier' : 'harder'} than planned: next set ${next} lb`, 3000);
        for (const r of ex.sets.slice(j + 1)) if (!r.done) { r.weight = next; if (r.reps == null) r.reps = s.reps; }
        startRest(ex);
      }
      save(); draw();
    },
    'add-set': (el) => {
      const ex = w.exercises[el.dataset.i];
      const prev = ex.sets[ex.sets.length - 1] || { weight: ex.plan.weight, reps: ex.plan.reps, rir: ex.plan.rir };
      ex.sets.push({ weight: prev.weight, reps: prev.reps, rir: prev.rir, done: false });
      save(); draw();
    },
    'rest-add': () => { if (w.rest) { w.rest.until = Math.max(w.rest.until, Date.now()) + 30000; save(); drawRest(); } },
    'rest-skip': () => { w.rest = null; save(); drawRest(); },
    info: (el) => {
      const ex = BY_ID[w.exercises[el.dataset.i].id];
      if (!ex) { toast('No notes for this exercise'); return; }
      openSheet(String(html`<h2>${ex.name}</h2>
        <p class="sub">${ex.primary.map((m) => MUSCLES[m]).join(', ')}${ex.secondary.length ? ` · also ${ex.secondary.map((m) => MUSCLES[m]).join(', ')}` : ''}</p>
        <ol class="cues">${ex.cues.map((c) => html`<li>${c}</li>`)}</ol>
        <a class="btn block" href="${demoUrl(ex)}" target="_blank" rel="noopener">Watch form demos on YouTube</a>`));
    },
    'ex-menu': (el) => {
      const i = Number(el.dataset.i);
      const ex = w.exercises[i];
      const swaps = swapsFor(ex.id, equipment);
      const s = openSheet(String(html`<h2>${ex.name}</h2>
        ${swaps.length ? html`<div class="label" style="margin-top:8px">Swap for</div>${swaps.map((x) => html`<button class="row-btn" data-swap="${x.id}">${x.name}</button>`)}` : html`<p class="note">No swaps for this one with your equipment.</p>`}
        <div class="hstack" style="margin-top:14px">
          <button class="btn" data-move="-1" ${i === 0 ? raw('disabled') : ''}>Move up</button>
          <button class="btn" data-move="1" ${i === w.exercises.length - 1 ? raw('disabled') : ''}>Move down</button>
          <button class="btn danger" data-remove>Skip exercise</button>
        </div>`));
      s.el.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.swap) { swapExercise(w, i, b.dataset.swap, data); toast(`Swapped to ${BY_ID[b.dataset.swap].name}`); }
        else if (b.dataset.move) { const k = i + Number(b.dataset.move); [w.exercises[i], w.exercises[k]] = [w.exercises[k], w.exercises[i]]; save(); }
        else if ('remove' in b.dataset) { if (ex.sets.some((x) => x.done) && !confirm('This exercise has logged sets. Remove them?')) return; w.exercises.splice(i, 1); save(); }
        else return;
        s.close(); draw();
      };
    },
    'add-ex': () => {
      const list = (q) => EXERCISES.filter((e) => !q || e.name.toLowerCase().includes(q.toLowerCase()));
      const s = openSheet(String(html`<h2>Add exercise</h2>
        <input id="exq" type="search" placeholder="Search exercises" autocomplete="off">
        <div id="exlist" class="ex-list"></div>`));
      const fill = () => { $('#exlist', s.el).innerHTML = String(html`${list($('#exq', s.el).value).map((e) => html`<button class="row-btn" data-add="${e.id}">${e.name}<span class="sub"> · ${e.primary.map((m) => MUSCLES[m]).join(', ')}</span></button>`)}`); };
      fill();
      $('#exq', s.el).oninput = fill;
      s.el.onclick = (e) => {
        const b = e.target.closest('[data-add]'); if (!b) return;
        addExercise(w, b.dataset.add, data); s.close(); draw();
        document.getElementById(`ex-${w.exercises.length - 1}`)?.scrollIntoView({ behavior: 'smooth' });
      };
    },
    discard: () => {
      if (!confirm('Discard this workout? Logged sets will be lost.')) return;
      clearActive(); clearInterval(ticker); ctx.go('train');
    },
    finish: async (el) => {
      const sets = [];
      w.exercises.forEach((ex, order) => {
        ex.sets.filter((s) => s.done).forEach((s, k) => sets.push({
          exercise_id: ex.id, exercise_name: ex.name, exercise_order: order, set_index: k, is_warmup: false,
          weight_lb: BY_ID[ex.id]?.bodyweight ? null : s.weight, reps: s.reps, rir: s.rir,
          load_includes_bodyweight: ex.id === 'weighted_pull_up',
        }));
      });
      if (!sets.length) { if (confirm('No sets logged. Discard this workout?')) { clearActive(); ctx.go('train'); } return; }
      if (!confirm(`Finish and save ${sets.length} sets?`)) return;
      el.disabled = true; el.textContent = 'Saving…';
      const ended_at = new Date().toISOString();
      try {
        await db.saveWorkout({ program_id: w.program_id, day_index: w.day_index, name: w.name, started_at: w.started_at, ended_at, notes: w.notes || null, source: 'app' }, sets);
      } catch (err) {
        console.error(err);
        el.disabled = false; el.textContent = 'Try saving again';
        toast('No connection? Your workout is kept on this phone. Try again when you have signal.', 4500);
        return;
      }
      clearActive(); clearInterval(ticker);
      // New records: best estimated max today beats the best before.
      const prs = w.exercises.map((ex) => {
        const top = Math.max(0, ...ex.sets.filter((s) => s.done && s.weight > 0).map((s) => e1rm(s.weight, s.reps, s.rir)));
        return ex.best > 0 && top > ex.best ? `${ex.name}: est. max ${Math.round(top)} lb` : null;
      }).filter(Boolean);
      const mins = Math.round(elapsed(w.started_at) / 60);
      const done = openSheet(String(html`<h2>Workout saved.</h2>
        <div class="grid2"><div><div class="label">Time</div><div class="stat">${mins}<small> min</small></div></div>
          <div><div class="label">Sets</div><div class="stat">${sets.length}</div></div></div>
        ${prs.length ? html`<div class="label" style="margin-top:14px;color:var(--signal)">New records</div>${prs.map((p) => html`<div class="row"><span class="name pr">${p}</span></div>`)}` : ''}
        <button class="btn primary block" style="margin-top:16px" data-close>Done</button>`), { onClose: () => ctx.go('train') });
      done.el.querySelector('[data-close]').onclick = () => done.close();
    },
  });

  draw();
}
