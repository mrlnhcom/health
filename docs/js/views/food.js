// T-03 Food: the day's diary by meal, totals vs targets.
import * as db from '../lib/data.js';
import { html, icon, bindActions, toast, pct, openSheet, formData, $ } from '../lib/ui.js';
import { localDate, addDays, fmtDay, fmt, sumMacros } from '../lib/calc.js';
import { openAddFood, openEditLog } from './addfood.js';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
let viewDay = null;

export async function render(root, ctx, alive) {
  const today = localDate();
  if (!viewDay) viewDay = today;
  const day = viewDay;
  const [logs, t] = await Promise.all([db.foodLogs(day), db.getTargets(day)]);
  if (!alive()) return;
  const tg = t || { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
  const tot = sumMacros(logs);

  const cell = (label, have, goal, unit) => html`<div><div class="label">${label}</div><div class="stat">${fmt(have)}<small>/${fmt(goal)}${unit}</small></div><div class="bar accent"><i style="width:${pct(have, goal)}%"></i></div></div>`;

  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-03 · Food</span>
      <div class="hstack" style="gap:0">
        <button class="icon-btn" data-action="prev" aria-label="Previous day">${icon('left')}</button>
        <button class="btn ghost small" data-action="today">${day === today ? 'Today' : fmtDay(day)}</button>
        <button class="icon-btn" data-action="next" aria-label="Next day" ${day >= today ? 'disabled' : ''}>${icon('right')}</button>
      </div></div>
    <h1 class="title">${fmt(tot.calories)} <span class="accent">kcal</span></h1>
    <div class="grid2 rule">
      ${cell('Calories', tot.calories, tg.calories, '')}
      ${cell('Protein', tot.protein_g, tg.protein_g, ' g')}
      ${cell('Carbs', tot.carbs_g, tg.carbs_g, ' g')}
      ${cell('Fat', tot.fat_g, tg.fat_g, ' g')}
    </div>
    <div class="hstack" style="margin-top:14px">
      <button class="btn primary" data-action="add" data-meal="">${icon('plus', 18)} Log food</button>
      <button class="btn" data-action="copy">Copy yesterday</button>
    </div>
    ${MEALS.map((m) => {
      const rows = logs.filter((l) => l.meal === m);
      const mt = sumMacros(rows);
      return html`<div class="section">
        <div class="label" style="display:flex;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--rule)"><span>${cap(m)}</span><span>${rows.length ? `${fmt(mt.calories)} kcal · P ${fmt(mt.protein_g)}` : ''}</span></div>
        ${rows.map((r) => html`<div class="row" data-action="edit" data-id="${r.id}" style="cursor:pointer">
          <div><div class="name">${r.name}</div><div class="sub">${Number(r.servings) !== 1 ? `${fmt(r.servings, 2)} × · ` : ''}P ${fmt(r.protein_g)} · C ${fmt(r.carbs_g)} · F ${fmt(r.fat_g)}</div></div>
          <div class="stat" style="font-size:16px">${fmt(r.calories)}</div></div>`)}
        <div class="hstack" style="margin-top:6px">
          <button class="btn ghost small" data-action="add" data-meal="${m}">${icon('plus', 16)} Add</button>
          ${rows.some((r) => r.food_id) ? html`<button class="btn ghost small" data-action="save-meal" data-meal="${m}">Save as meal</button>` : ''}
        </div></div>`;
    })}`);

  const again = () => ctx.rerender();
  bindActions(root, {
    prev: () => { viewDay = addDays(day, -1); again(); },
    next: () => { if (day < today) { viewDay = addDays(day, 1); again(); } },
    today: () => { viewDay = today; again(); },
    add: (el) => openAddFood({ day, meal: el.dataset.meal || undefined, onDone: again }),
    edit: (el) => openEditLog(logs.find((l) => l.id === el.dataset.id), again),
    copy: async () => {
      const prev = await db.foodLogs(addDays(day, -1));
      if (!prev.length) return toast('Nothing logged the day before');
      await db.addFoodLogs(prev.map(({ id, user_id, created_at, eaten_at, eaten_on, ...rest }) => ({ ...rest, eaten_on: day })));
      toast(`Copied ${prev.length} items`); again();
    },
    'save-meal': (el) => {
      const items = logs.filter((l) => l.meal === el.dataset.meal && l.food_id);
      const s = openSheet(String(html`<h2>Save as meal</h2><p class="note">${items.map((i) => i.name).join(', ')}</p>
        <form id="sm"><label class="field"><span>Meal name</span><input name="name" placeholder="Usual breakfast" required></label><button class="btn primary block">Save</button></form>`));
      $('#sm', s.el).onsubmit = async (e) => {
        e.preventDefault();
        await db.createSavedMeal(formData(e.target).name, items.map((i) => ({ food_id: i.food_id, servings: i.servings })));
        s.close(); toast('Meal saved');
      };
    },
  });
}
