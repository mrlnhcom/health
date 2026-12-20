// First-run setup: stats, goal, training background. Builds first targets.
import { saveProfile, saveWeighIn, addTargets } from '../lib/data.js';
import { html, formData, num, $ } from '../lib/ui.js';
import { localDate, estimateExpenditure, buildTargets } from '../lib/calc.js';

export function render(root, ctx) {
  const p = ctx.state.profile || {};
  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">Sheet 0.1 · Setup</span><span class="label">1 of 1</span></div>
    <h1 class="title">Your <span class="accent">baseline.</span></h1>
    <p class="muted" style="margin-top:-8px">The coach uses this to set your first calorie and protein targets. You can change anything later in Settings.</p>
    <form id="f">
      <div class="section"><span class="label">Stats</span></div>
      <label class="field"><span>Name</span><input name="display_name" value="${p.display_name || 'Lance'}"></label>
      <div class="inline-fields">
        <label class="field"><span>Sex</span><select name="sex"><option value="male">Male</option><option value="female">Female</option></select></label>
        <label class="field"><span>Birth date</span><input name="birth_date" type="date" required></label>
      </div>
      <div class="inline-fields three">
        <label class="field"><span>Height ft</span><input name="ft" type="number" inputmode="numeric" min="4" max="7" required></label>
        <label class="field"><span>In</span><input name="in" type="number" inputmode="decimal" min="0" max="11.5" step="0.5" required></label>
        <label class="field"><span>Weight lb</span><input name="weight" type="number" inputmode="decimal" step="0.1" min="80" max="500" required></label>
      </div>
      <label class="field"><span>Daily activity outside workouts</span>
        <select name="activity_level">
          <option value="sedentary">Desk job, little walking</option>
          <option value="light">Light: some walking</option>
          <option value="moderate" selected>Moderate: on feet often, 7-10k steps</option>
          <option value="active">Active: physical job or 10k+ steps</option>
          <option value="very_active">Very active</option>
        </select></label>

      <div class="section"><span class="label">Goal</span></div>
      <div class="inline-fields">
        <label class="field"><span>Goal</span>
          <select name="goal"><option value="lean_bulk">Build muscle</option><option value="maintain">Maintain / recomp</option><option value="cut">Lose fat</option></select></label>
        <label class="field"><span>Rate lb / week</span>
          <select name="goal_rate_lb_per_week"><option value="0.25" selected>0.25 (lean)</option><option value="0.5">0.5</option><option value="0.75">0.75</option><option value="1">1.0</option></select></label>
      </div>

      <div class="section"><span class="label">Training background</span></div>
      <label class="field"><span>Years lifting (consistent)</span><input name="years_lifting" type="number" inputmode="decimal" step="0.5" min="0" max="50"></label>
      <label class="field"><span>Injuries or limits</span><textarea name="injuries" placeholder="Left shoulder pinches on overhead press"></textarea></label>
      <label class="field"><span>Food notes</span><textarea name="diet_notes" placeholder="No dairy, love rice bowls"></textarea></label>
      <p class="error" id="err" hidden></p>
      <button class="btn primary block" type="submit">Build my targets</button>
    </form>`);

  $('#f', root).onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Building…';
    try {
      const weight = num(d.weight);
      const profile = await saveProfile({
        display_name: d.display_name || null,
        sex: d.sex,
        birth_date: d.birth_date,
        height_in: num(d.ft) * 12 + (num(d.in) || 0),
        activity_level: d.activity_level,
        goal: d.goal,
        goal_rate_lb_per_week: num(d.goal_rate_lb_per_week),
        years_lifting: num(d.years_lifting),
        injuries: d.injuries || null,
        diet_notes: d.diet_notes || null,
        onboarded_at: new Date().toISOString(),
      });
      await saveWeighIn(localDate(), weight);
      const t = buildTargets(profile, weight, estimateExpenditure(profile, weight));
      await addTargets({ ...t, starts_on: localDate(), source: 'estimate', note: 'Starting estimate from your stats' });
      await ctx.refresh();
    } catch (err) {
      const el = $('#err', root); el.hidden = false; el.textContent = err.message;
      btn.disabled = false; btn.textContent = 'Build my targets';
    }
  };
}
