// T-01 Today: what to do today and whether you're on track.
import * as db from '../lib/data.js';
import { html, icon, bindActions, toast, pct, constructionLines, openSheet, formData, num, $ } from '../lib/ui.js';
import { localDate, fmtDay, fmt, fmtTime, sumMacros, trendWeights, trendRate } from '../lib/calc.js';
import { openAddFood } from './addfood.js';
import { blockWeek, nextDayIndex, estimateMinutes } from '../lib/training.js';
import { loadActive, startWorkout } from '../lib/session.js';

const CAFFEINE_PRESETS = [['Coffee', 95], ['Espresso', 65], ['Cold brew', 200], ['Energy drink', 200], ['Tea', 45]];
const WATER_PRESETS = [8, 16, 24];

function greeting(name) {
  const h = new Date().getHours();
  const part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
  return html`Good ${part}${name ? html`,<br><span class="accent">${name}.</span>` : '.'}`;
}

export async function render(root, ctx, alive) {
  const day = localDate();
  const { profile, targets } = ctx.state;
  const [logs, habits, weights, program, training] = await Promise.all([
    db.foodLogs(day), db.dayHabits(day), db.weighIns(60), db.activeProgram(), db.trainingData(),
  ]);
  if (!alive()) return;

  const active = loadActive();
  const doneToday = training.workouts.find((w) => w.source === 'app' && localDate(new Date(w.started_at)) === day);
  const nextIdx = program ? nextDayIndex(program, training.workouts) : 0;
  const workoutCard = () => {
    if (active) return html`<div class="card" style="margin-top:12px"><div class="label">Workout in progress</div>
      <div class="row" style="border:0;padding:4px 0 0"><div class="stat">${active.name}</div><button class="btn primary" data-action="resume">Resume</button></div></div>`;
    if (doneToday) return html`<div class="card" style="margin-top:12px"><div class="label">Workout</div>
      <div class="row" style="border:0;padding:4px 0 0"><div><div class="stat">${icon('check', 18)} ${doneToday.name}</div><div class="sub">Done today. Recovery and food do the rest.</div></div>
      <a class="btn small" href="#/train">Train</a></div></div>`;
    if (!program) return html`<div class="card-plan" style="margin-top:12px"><div class="label">Workout</div>
      <div style="font-weight:700;color:var(--ink);margin-top:4px">Set up your program</div>
      <div class="note">3 full-body sessions a week, 45–60 min, with every weight suggested.</div>
      <a class="btn small" style="margin-top:10px" href="#/train">Build it</a></div>`;
    const d = program.days[nextIdx];
    const wk = blockWeek(program);
    return html`<div class="card" style="margin-top:12px"><div class="label">Next workout · week ${wk.week}${wk.deload ? ' · lighter' : ''}</div>
      <div class="row" style="border:0;padding:4px 0 0"><div><div class="stat">${d.name}</div>
        <div class="sub">${d.exercises.length} exercises · about ${estimateMinutes(d)} min</div></div>
        <button class="btn primary" data-action="start-workout">Start</button></div></div>`;
  };

  const eaten = sumMacros(logs);
  const t = targets || { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
  const left = t.calories - eaten.calories;
  const trend = trendWeights(weights);
  const lastTrend = trend.length ? trend[trend.length - 1] : null;
  const rate = trendRate(trend);
  const todayW = weights.find((w) => w.measured_on === day);
  const water = habits.water.reduce((a, w) => a + Number(w.oz), 0);
  const caffeineLogged = habits.caffeine.reduce((a, c) => a + Number(c.mg), 0) + eaten.caffeine_mg;
  const takenIds = new Set(habits.taken.map((x) => x.supplement_id));
  const cutoff = (profile.caffeine_cutoff || '14:00').slice(0, 5);
  const pastCutoff = new Date().toTimeString().slice(0, 5) > cutoff;

  const macro = (label, have, goal, unit = 'g') => html`<div>
    <div class="label">${label}</div>
    <div class="stat">${fmt(have)}<small>/${fmt(goal)} ${unit}</small></div>
    <div class="bar ${have > goal * 1.05 && label !== 'Protein' && label !== 'Fiber' ? 'over' : 'accent'}"><i style="width:${pct(have, goal)}%"></i></div></div>`;

  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-01 · Today · ${fmtDay(day)}</span>
      <button class="icon-btn" data-action="settings" aria-label="Settings">${icon('gear')}</button></div>
    <h1 class="title">${greeting(profile.display_name)}</h1>

    <div class="card-dark">${constructionLines()}
      <div class="label">Recovery</div>
      <div class="big" style="font-size:30px;margin:6px 0 4px;color:#9DA1A6">Whoop</div>
      <div class="note" style="color:#C9CCD0">Recovery, sleep and steps appear here once Whoop is connected (Phase 3).</div>
    </div>

    ${workoutCard()}

    <div class="section">
      <span class="label">Nutrition</span>
      <div class="row" style="border-bottom:1px solid var(--rule)">
        <div><div class="big" style="font-size:40px">${fmt(Math.abs(left))}</div>
          <div class="m">${left >= 0 ? 'kcal left' : 'kcal over'} · ${fmt(eaten.calories)} of ${fmt(t.calories)}</div></div>
        <button class="btn primary" data-action="log-food">${icon('plus', 18)} Log food</button>
      </div>
      <div class="grid2">
        ${macro('Protein', eaten.protein_g, t.protein_g)}
        ${macro('Carbs', eaten.carbs_g, t.carbs_g)}
        ${macro('Fat', eaten.fat_g, t.fat_g)}
        ${macro('Fiber', eaten.fiber_g, t.fiber_g)}
      </div>
    </div>

    <div class="section">
      <span class="label">Body weight</span>
      <div class="row">
        <div>
          <div class="stat">${todayW ? html`${fmt(todayW.weight_lb, 1)}<small> lb today</small>` : html`<span class="muted">No weigh-in yet</span>`}</div>
          <div class="sub">${lastTrend ? `Trend ${fmt(lastTrend.trend, 1)} lb` : 'Weigh in each morning'}${rate != null ? ` · ${rate >= 0 ? '+' : ''}${fmt(rate, 2)} lb/wk` : ''}</div>
        </div>
        <button class="btn ${todayW ? '' : 'dark'}" data-action="weigh">${todayW ? 'Edit' : 'Weigh in'}</button>
      </div>
    </div>

    <div class="section">
      <span class="label">Water</span>
      <div class="row" style="border:0;padding-bottom:4px">
        <div class="stat">${fmt(water)}<small>/${fmt(profile.water_target_oz)} oz</small></div>
        ${habits.water.length ? html`<button class="btn ghost small" data-action="undo-water">Undo</button>` : ''}
      </div>
      <div class="bar accent"><i style="width:${pct(water, profile.water_target_oz)}%"></i></div>
      <div class="hstack" style="margin-top:10px">${WATER_PRESETS.map((oz) => html`<button class="chip" data-action="water" data-oz="${oz}">+${oz} oz</button>`)}</div>
    </div>

    <div class="section">
      <span class="label">Caffeine · cut-off ${cutoff}</span>
      <div class="row" style="border:0;padding-bottom:4px">
        <div class="stat">${fmt(caffeineLogged)}<small>/${fmt(profile.caffeine_limit_mg)} mg</small></div>
      </div>
      <div class="bar ${caffeineLogged > profile.caffeine_limit_mg ? 'over' : ''}"><i style="width:${pct(caffeineLogged, profile.caffeine_limit_mg)}%"></i></div>
      ${pastCutoff ? html`<p class="note" style="color:var(--signal)">Past your ${cutoff} cut-off: caffeine now can cut into tonight's sleep.</p>` : ''}
      <div class="hstack" style="margin-top:10px">${CAFFEINE_PRESETS.map(([l, mg]) => html`<button class="chip" data-action="caffeine" data-label="${l}" data-mg="${mg}">${l} ${mg}</button>`)}<button class="chip" data-action="caffeine-custom">Other</button></div>
      ${habits.caffeine.map((c) => html`<div class="row"><div><span class="name">${c.label}</span> <span class="sub">${fmt(c.mg)} mg · ${fmtTime(c.logged_at)}</span></div><button class="icon-btn" data-action="del-caffeine" data-id="${c.id}" aria-label="Remove">${icon('close', 18)}</button></div>`)}
    </div>

    <div class="section">
      <span class="label">Supplements</span>
      ${habits.supplements.length
        ? habits.supplements.map((s) => html`<div class="check ${takenIds.has(s.id) ? 'done' : ''}" data-action="supp" data-id="${s.id}">
            <span class="box">${takenIds.has(s.id) ? icon('check', 16) : ''}</span>
            <div><div class="name">${s.name}</div>${s.dose ? html`<div class="sub">${s.dose}</div>` : ''}</div></div>`)
        : html`<p class="note">No supplements listed. <a href="#/settings">Add them in Settings</a>.</p>`}
    </div>`);

  const again = () => ctx.rerender();
  bindActions(root, {
    settings: () => ctx.go('settings'),
    resume: () => ctx.go('workout'),
    'start-workout': () => { startWorkout(program, nextIdx, training); ctx.go('workout'); },
    'log-food': () => openAddFood({ day, onDone: again }),
    weigh: () => {
      const s = openSheet(String(html`<h2>Weigh-in</h2><p class="note">Best first thing in the morning, after the bathroom, before food.</p>
        <form id="wf"><label class="field"><span>Weight lb</span><input name="w" type="number" inputmode="decimal" step="0.1" min="80" max="500" value="${todayW ? todayW.weight_lb : ''}" required></label>
        <button class="btn primary block">Save</button></form>`));
      const f = $('#wf', s.el); f.w.focus();
      f.onsubmit = async (e) => { e.preventDefault(); await db.saveWeighIn(day, num(formData(f).w)); s.close(); toast('Weight saved'); again(); };
    },
    water: async (el) => { await db.addWater(day, Number(el.dataset.oz)); again(); },
    'undo-water': async () => { await db.deleteWater(habits.water[habits.water.length - 1].id); again(); },
    caffeine: async (el) => { await db.addCaffeine(day, el.dataset.label, Number(el.dataset.mg)); again(); },
    'caffeine-custom': () => {
      const s = openSheet(String(html`<h2>Caffeine</h2><form id="cf"><label class="field"><span>Drink</span><input name="label" placeholder="Pre-workout" required></label>
        <label class="field"><span>Caffeine mg</span><input name="mg" type="number" inputmode="numeric" min="1" required></label><button class="btn primary block">Add</button></form>`));
      $('#cf', s.el).onsubmit = async (e) => { e.preventDefault(); const d = formData(e.target); await db.addCaffeine(day, d.label, num(d.mg)); s.close(); again(); };
    },
    'del-caffeine': async (el) => { await db.deleteCaffeine(el.dataset.id); again(); },
    supp: async (el) => { await db.setSupplementTaken(el.dataset.id, day, !takenIds.has(el.dataset.id)); again(); },
  });
}
