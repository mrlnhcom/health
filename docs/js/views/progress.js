// T-04 Progress: trend weight chart, weigh-in history, measurements.
import * as db from '../lib/data.js';
import { html, raw, bindActions, openSheet, formData, num, toast, icon, $ } from '../lib/ui.js';
import { localDate, fmtDay, fmt, trendWeights, trendRate, addDays } from '../lib/calc.js';

const SITES = [['waist', 'Waist'], ['chest', 'Chest'], ['arm_r', 'Arm (R)'], ['thigh_r', 'Thigh (R)'], ['hips', 'Hips'], ['neck', 'Neck']];
let rangeDays = 90;

function chart(trend, days) {
  const from = addDays(localDate(), -days);
  const pts = trend.filter((p) => p.date >= from);
  if (pts.length < 2) return html`<p class="note">Weigh in on a few mornings and your trend line appears here.</p>`;
  const W = 340, H = 170, L = 34, R = 8, T = 10, B = 22;
  const vals = pts.flatMap((p) => [p.weight, p.trend]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const padv = Math.max(0.5, (hi - lo) * 0.15); lo -= padv; hi += padv;
  const x = (d) => L + ((new Date(d) - new Date(from)) / (days * 86400000)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  const vlines = [0.25, 0.5, 0.75].map((f) => L + f * (W - L - R));
  const svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scale weight dots and trend line">
    ${ticks.map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 3}">${v.toFixed(0)}</text>`).join('')}
    ${vlines.map((vx) => `<line class="gridline dash" x1="${vx}" x2="${vx}" y1="${T}" y2="${H - B}"/>`).join('')}
    <text x="${L}" y="${H - 6}">${fmtDay(from, { month: 'short', day: 'numeric' })}</text>
    <text x="${W - R}" y="${H - 6}" text-anchor="end">Today</text>
    ${pts.map((p) => `<circle class="pt" cx="${x(p.date)}" cy="${y(p.weight)}" r="2.6"/>`).join('')}
    <polyline class="trend" points="${pts.map((p) => `${x(p.date)},${y(p.trend)}`).join(' ')}"/>
  </svg>`;
  return raw(svg);
}

export async function render(root, ctx, alive) {
  const [weights, meas] = await Promise.all([db.weighIns(370), db.measurements()]);
  if (!alive()) return;
  const trend = trendWeights(weights);
  const last = trend[trend.length - 1];
  const rate = trendRate(trend);
  const goalRate = (ctx.state.profile.goal === 'cut' ? -1 : ctx.state.profile.goal === 'maintain' ? 0 : 1) * Number(ctx.state.profile.goal_rate_lb_per_week || 0);
  const latestBySite = {};
  for (const m of meas) if (!latestBySite[m.site]) latestBySite[m.site] = m;

  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-04 · Progress</span>
      <div class="hstack" style="gap:4px">${[30, 90, 365].map((d) => html`<button class="chip ${d === rangeDays ? 'on' : ''}" data-action="range" data-d="${d}">${d === 365 ? '1Y' : `${d}D`}</button>`)}</div></div>
    <div class="label" style="margin-top:12px">Trend weight</div>
    <div style="display:flex;align-items:baseline;gap:6px"><span class="big" style="font-size:40px">${last ? fmt(last.trend, 1) : '–'}</span><span class="m">lb</span></div>
    ${rate != null ? html`<div style="font-weight:700;color:var(--accent)">${rate >= 0 ? '+' : ''}${fmt(rate, 2)} lb / week · goal ${goalRate >= 0 ? '+' : ''}${fmt(goalRate, 2)}</div>` : html`<div class="note">Rate shows after 7+ days of weigh-ins.</div>`}
    <div style="margin:12px 0">${chart(trend, rangeDays)}</div>
    <p class="note">Dots are daily scale weights. The line is your trend, which smooths out water and food swings; targets follow the line, not single days.</p>

    <div class="section">
      <div class="label" style="display:flex;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--rule)"><span>Measurements</span></div>
      ${Object.keys(latestBySite).length
        ? SITES.filter(([k]) => latestBySite[k]).map(([k, label]) => html`<div class="row"><span class="name">${label}</span><span><span class="stat" style="font-size:16px">${fmt(latestBySite[k].inches, 2)}"</span> <span class="sub">${fmtDay(latestBySite[k].measured_on, { month: 'short', day: 'numeric' })}</span></span></div>`)
        : html`<p class="note">Add waist, chest and arm measurements every 2-4 weeks. They show whether gains are muscle or fat.</p>`}
      <button class="btn" data-action="measure" style="margin-top:10px">${icon('plus', 18)} Add measurements</button>
    </div>

    <div class="section">
      <span class="label">Weigh-ins</span>
      ${[...weights].reverse().slice(0, 14).map((w) => html`<div class="row"><span>${fmtDay(w.measured_on)}</span><span class="hstack"><span class="stat" style="font-size:16px">${fmt(w.weight_lb, 1)}</span><button class="icon-btn" data-action="del-weight" data-id="${w.id}" aria-label="Delete">${icon('close', 16)}</button></span></div>`)}
    </div>`);

  bindActions(root, {
    range: (el) => { rangeDays = Number(el.dataset.d); ctx.rerender(); },
    'del-weight': async (el) => { if (confirm('Delete this weigh-in?')) { await db.deleteWeighIn(el.dataset.id); ctx.rerender(); } },
    measure: () => {
      const s = openSheet(String(html`<h2>Measurements</h2><p class="note">Inches, relaxed, same spot each time. Leave blank what you skip.</p>
        <form id="mf"><div class="inline-fields">${SITES.map(([k, label]) => html`<label class="field"><span>${label}</span><input name="${k}" type="number" inputmode="decimal" step="0.25" min="5" max="80"></label>`)}</div>
        <button class="btn primary block">Save</button></form>`));
      $('#mf', s.el).onsubmit = async (e) => {
        e.preventDefault();
        const d = formData(e.target);
        const rows = SITES.filter(([k]) => d[k]).map(([k]) => ({ site: k, inches: num(d[k]), measured_on: localDate() }));
        if (rows.length) await db.addMeasurements(rows);
        s.close(); toast('Saved'); ctx.rerender();
      };
    },
  });
}
