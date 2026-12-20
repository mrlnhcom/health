// T-05 Coach: shows current targets and how they were set. Check-ins and chat arrive in Phase 4.
import { html, constructionLines } from '../lib/ui.js';
import { fmt, fmtDay } from '../lib/calc.js';

export async function render(root, ctx) {
  const t = ctx.state.targets;
  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-05 · Coach</span><span class="label">Phase 4</span></div>
    <h1 class="title">Current <span class="accent">targets.</span></h1>
    ${t ? html`<div class="grid2 rule">
        <div><div class="label">Calories</div><div class="stat">${fmt(t.calories)}</div></div>
        <div><div class="label">Protein</div><div class="stat">${fmt(t.protein_g)}<small> g</small></div></div>
        <div><div class="label">Carbs</div><div class="stat">${fmt(t.carbs_g)}<small> g</small></div></div>
        <div><div class="label">Fat</div><div class="stat">${fmt(t.fat_g)}<small> g</small></div></div>
      </div>
      <p class="note">Since ${fmtDay(t.starts_on)} · ${t.note || t.source}. Change them in Settings.</p>`
      : html`<p class="note">No targets yet.</p>`}
    <div class="card-dark" style="margin-top:18px">${constructionLines()}
      <div class="label">Coming in Phase 4</div>
      <div style="font-weight:700;font-size:18px;margin:6px 0">Weekly check-in and chat coach</div>
      <div class="note" style="color:#C9CCD0">Your real expenditure from weight trend and intake, new targets each week, and a coach you can ask anything.</div>
    </div>`);
}
