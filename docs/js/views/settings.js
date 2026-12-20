// S-01 Settings: profile, targets, habits, supplements, sign out.
import * as db from '../lib/data.js';
import { sb } from '../lib/data.js';
import { html, bindActions, openSheet, formData, num, toast, icon, $ } from '../lib/ui.js';
import { localDate, fmt, estimateExpenditure, buildTargets, trendWeights } from '../lib/calc.js';

const opt = (v, cur, label) => html`<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;

export async function render(root, ctx, alive) {
  const p = ctx.state.profile;
  const t = ctx.state.targets;
  const [supps, weights] = await Promise.all([db.allSupplements(), db.weighIns(30)]);
  if (!alive()) return;
  const trend = trendWeights(weights);
  const currentWeight = trend.length ? trend[trend.length - 1].trend : null;
  const ft = Math.floor((Number(p.height_in) || 0) / 12), inch = Math.round(((Number(p.height_in) || 0) - ft * 12) * 2) / 2;

  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">S-01 · Settings</span>
      <button class="btn ghost small" data-action="back">${icon('left', 18)} Today</button></div>
    <h1 class="title">Settings.</h1>

    <form id="pf">
      <div class="section"><span class="label">Profile</span></div>
      <label class="field"><span>Name</span><input name="display_name" value="${p.display_name || ''}"></label>
      <div class="inline-fields">
        <label class="field"><span>Sex</span><select name="sex">${opt('male', p.sex, 'Male')}${opt('female', p.sex, 'Female')}</select></label>
        <label class="field"><span>Birth date</span><input name="birth_date" type="date" value="${p.birth_date || ''}"></label>
      </div>
      <div class="inline-fields">
        <label class="field"><span>Height ft</span><input name="ft" type="number" inputmode="numeric" value="${ft || ''}"></label>
        <label class="field"><span>In</span><input name="in" type="number" inputmode="decimal" step="0.5" value="${inch}"></label>
      </div>
      <label class="field"><span>Activity outside workouts</span><select name="activity_level">
        ${opt('sedentary', p.activity_level, 'Desk job, little walking')}${opt('light', p.activity_level, 'Light')}${opt('moderate', p.activity_level, 'Moderate: 7-10k steps')}${opt('active', p.activity_level, 'Active: 10k+ steps')}${opt('very_active', p.activity_level, 'Very active')}</select></label>
      <div class="inline-fields">
        <label class="field"><span>Goal</span><select name="goal">${opt('lean_bulk', p.goal, 'Build muscle')}${opt('maintain', p.goal, 'Maintain / recomp')}${opt('cut', p.goal, 'Lose fat')}</select></label>
        <label class="field"><span>Rate lb / week</span><select name="goal_rate_lb_per_week">${[0.25, 0.5, 0.75, 1].map((r) => opt(r, Number(p.goal_rate_lb_per_week), String(r)))}</select></label>
      </div>
      <label class="field"><span>Years lifting</span><input name="years_lifting" type="number" inputmode="decimal" step="0.5" value="${p.years_lifting ?? ''}"></label>
      <label class="field"><span>Injuries or limits</span><textarea name="injuries">${p.injuries || ''}</textarea></label>
      <label class="field"><span>Food notes</span><textarea name="diet_notes">${p.diet_notes || ''}</textarea></label>

      <div class="section"><span class="label">Daily habits</span></div>
      <div class="inline-fields three">
        <label class="field"><span>Water oz</span><input name="water_target_oz" type="number" inputmode="numeric" value="${p.water_target_oz}"></label>
        <label class="field"><span>Caffeine mg</span><input name="caffeine_limit_mg" type="number" inputmode="numeric" value="${p.caffeine_limit_mg}"></label>
        <label class="field"><span>Cut-off</span><input name="caffeine_cutoff" type="time" value="${(p.caffeine_cutoff || '14:00').slice(0, 5)}"></label>
      </div>
      <button class="btn primary block" type="submit">Save profile</button>
    </form>

    <div class="section">
      <span class="label">Daily targets</span>
      ${t ? html`<div class="grid2">
        <div><div class="label">Calories</div><div class="stat">${fmt(t.calories)}</div></div>
        <div><div class="label">Protein</div><div class="stat">${fmt(t.protein_g)}<small> g</small></div></div>
        <div><div class="label">Carbs</div><div class="stat">${fmt(t.carbs_g)}<small> g</small></div></div>
        <div><div class="label">Fat</div><div class="stat">${fmt(t.fat_g)}<small> g</small></div></div></div>` : ''}
      <div class="hstack" style="margin-top:10px">
        <button class="btn" data-action="recalc">Recalculate from stats</button>
        <button class="btn" data-action="manual">Set manually</button>
      </div>
      <p class="note">Until weekly check-ins arrive (Phase 4), targets come from your stats and current trend weight${currentWeight ? ` (${fmt(currentWeight, 1)} lb)` : ''}.</p>
    </div>

    <div class="section">
      <span class="label">Supplements</span>
      ${supps.map((s) => html`<div class="row"><div><div class="name" style="${s.active ? '' : 'color:var(--muted)'}">${s.name}</div><div class="sub">${s.dose || ''}${s.active ? '' : ' · paused'}</div></div>
        <button class="btn small" data-action="edit-supp" data-id="${s.id}">Edit</button></div>`)}
      <button class="btn" data-action="add-supp" style="margin-top:10px">${icon('plus', 18)} Add supplement</button>
    </div>

    <div class="section">
      <span class="label">Install on iPhone</span>
      <p class="note">In Safari, tap Share, then Add to Home Screen. It opens full-screen like an app and stays signed in.</p>
    </div>

    <div class="section">
      <span class="label">Account</span>
      <div class="row"><span class="sub">${ctx.state.session.user.email}</span><button class="btn small danger" data-action="signout">Sign out</button></div>
    </div>`);

  $('#pf', root).onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    await db.saveProfile({
      display_name: d.display_name || null, sex: d.sex, birth_date: d.birth_date || null,
      height_in: (num(d.ft) || 0) * 12 + (num(d.in) || 0), activity_level: d.activity_level,
      goal: d.goal, goal_rate_lb_per_week: num(d.goal_rate_lb_per_week), years_lifting: num(d.years_lifting),
      injuries: d.injuries || null, diet_notes: d.diet_notes || null,
      water_target_oz: num(d.water_target_oz) || 100, caffeine_limit_mg: num(d.caffeine_limit_mg) || 400, caffeine_cutoff: d.caffeine_cutoff || '14:00',
    });
    toast('Profile saved');
    await ctx.refresh();
  };

  const suppSheet = (s = {}) => {
    const sh = openSheet(String(html`<h2>${s.id ? 'Edit supplement' : 'Add supplement'}</h2><form id="sf">
      <label class="field"><span>Name</span><input name="name" value="${s.name || ''}" placeholder="Creatine" required></label>
      <div class="inline-fields"><label class="field"><span>Dose</span><input name="dose" value="${s.dose || ''}" placeholder="5 g"></label>
      <label class="field"><span>When</span><select name="time_of_day">${opt('any', s.time_of_day, 'Any time')}${opt('morning', s.time_of_day, 'Morning')}${opt('midday', s.time_of_day, 'Midday')}${opt('evening', s.time_of_day, 'Evening')}</select></label></div>
      ${s.id ? html`<label class="field"><span>Status</span><select name="active">${opt('true', String(s.active), 'Taking it')}${opt('false', String(s.active), 'Paused')}</select></label>` : ''}
      <div class="hstack">${s.id ? html`<button class="btn danger" type="button" id="del">Delete</button>` : ''}<span class="spacer"></span><button class="btn primary" type="submit">Save</button></div></form>`));
    $('#sf', sh.el).onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(e.target);
      await db.saveSupplement({ ...(s.id ? { id: s.id } : { sort_order: supps.length }), name: d.name, dose: d.dose || null, time_of_day: d.time_of_day, active: d.active ? d.active === 'true' : true });
      sh.close(); ctx.rerender();
    };
    const del = $('#del', sh.el);
    if (del) del.onclick = async () => { if (confirm(`Delete ${s.name} and its history?`)) { await db.deleteSupplement(s.id); sh.close(); ctx.rerender(); } };
  };

  bindActions(root, {
    back: () => ctx.go('today'),
    'add-supp': () => suppSheet(),
    'edit-supp': (el) => suppSheet(supps.find((s) => s.id === el.dataset.id)),
    recalc: async () => {
      if (!currentWeight) return toast('Weigh in first');
      const nt = buildTargets(p, currentWeight, estimateExpenditure(p, currentWeight));
      await db.addTargets({ ...nt, starts_on: localDate(), source: 'estimate', note: 'Recalculated from your stats' });
      toast(`New target: ${fmt(nt.calories)} kcal`); await ctx.refresh();
    },
    manual: () => {
      const sh = openSheet(String(html`<h2>Set targets</h2><form id="tf">
        <div class="inline-fields"><label class="field"><span>Calories</span><input name="calories" type="number" inputmode="numeric" value="${t?.calories ?? ''}" required></label>
        <label class="field"><span>Protein g</span><input name="protein_g" type="number" inputmode="numeric" value="${t?.protein_g ?? ''}" required></label></div>
        <div class="inline-fields three"><label class="field"><span>Carbs g</span><input name="carbs_g" type="number" inputmode="numeric" value="${t?.carbs_g ?? ''}" required></label>
        <label class="field"><span>Fat g</span><input name="fat_g" type="number" inputmode="numeric" value="${t?.fat_g ?? ''}" required></label>
        <label class="field"><span>Fiber g</span><input name="fiber_g" type="number" inputmode="numeric" value="${t?.fiber_g ?? 30}"></label></div>
        <button class="btn primary block">Save targets</button></form>`));
      $('#tf', sh.el).onsubmit = async (e) => {
        e.preventDefault();
        const d = formData(e.target);
        await db.addTargets({ calories: num(d.calories), protein_g: num(d.protein_g), carbs_g: num(d.carbs_g), fat_g: num(d.fat_g), fiber_g: num(d.fiber_g) || 30, starts_on: localDate(), source: 'manual', note: 'Set manually' });
        sh.close(); toast('Targets saved'); await ctx.refresh();
      };
    },
    signout: async () => { await sb.auth.signOut(); },
  });
}
