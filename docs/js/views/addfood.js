// The "log food" sheet: recent, search, barcode, quick add, new food, saved meals.
import * as db from '../lib/data.js';
import { html, openSheet, formData, num, toast, icon, $, $$ } from '../lib/ui.js';
import { scaleFood, fmt, mealForNow } from '../lib/calc.js';
import { startScan, lookupBarcode } from '../lib/barcode.js';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const macroLine = (f) => `${fmt(f.calories)} kcal · P ${fmt(f.protein_g)} · C ${fmt(f.carbs_g)} · F ${fmt(f.fat_g)}`;

const mealSelect = (meal) => html`<label class="field"><span>Meal</span><select name="meal">${MEALS.map((m) => html`<option value="${m}" ${m === meal ? 'selected' : ''}>${cap(m)}</option>`)}</select></label>`;

const foodFields = (f = {}) => html`
  <label class="field"><span>Name</span><input name="name" value="${f.name || ''}" required></label>
  <div class="inline-fields">
    <label class="field"><span>Brand</span><input name="brand" value="${f.brand || ''}"></label>
    <label class="field"><span>Serving</span><input name="serving_desc" value="${f.serving_desc || '1 serving'}"></label>
  </div>
  <div class="inline-fields">
    <label class="field"><span>Calories</span><input name="calories" type="number" inputmode="decimal" step="any" value="${f.calories ?? ''}" required></label>
    <label class="field"><span>Protein g</span><input name="protein_g" type="number" inputmode="decimal" step="any" value="${f.protein_g ?? ''}"></label>
  </div>
  <div class="inline-fields three">
    <label class="field"><span>Carbs g</span><input name="carbs_g" type="number" inputmode="decimal" step="any" value="${f.carbs_g ?? ''}"></label>
    <label class="field"><span>Fat g</span><input name="fat_g" type="number" inputmode="decimal" step="any" value="${f.fat_g ?? ''}"></label>
    <label class="field"><span>Fiber g</span><input name="fiber_g" type="number" inputmode="decimal" step="any" value="${f.fiber_g ?? ''}"></label>
  </div>
  <label class="field"><span>Caffeine mg</span><input name="caffeine_mg" type="number" inputmode="decimal" step="any" value="${f.caffeine_mg || ''}"></label>`;

const foodFromForm = (d, extra = {}) => ({
  name: d.name, brand: d.brand || null, serving_desc: d.serving_desc || '1 serving',
  calories: num(d.calories) || 0, protein_g: num(d.protein_g) || 0, carbs_g: num(d.carbs_g) || 0,
  fat_g: num(d.fat_g) || 0, fiber_g: num(d.fiber_g) || 0, caffeine_mg: num(d.caffeine_mg) || 0, ...extra,
});

/** Open the add-food sheet. onDone() runs after anything is logged. */
export function openAddFood({ day, meal = mealForNow(), onDone }) {
  let tab = 'recent';
  let scanner = null;
  const sheet = openSheet(String(html`<h2>Log food</h2><div class="segmented" id="seg"></div><div id="body"></div>`), {
    onClose: () => scanner && scanner.stop(),
  });
  const body = $('#body', sheet.el);
  const finish = async (msg) => { toast(msg); sheet.close(); onDone && (await onDone()); };

  const drawTabs = () => {
    $('#seg', sheet.el).innerHTML = String(html`${[['recent', 'Recent'], ['scan', 'Barcode'], ['quick', 'Quick add'], ['new', 'New food'], ['meals', 'Saved meals']].map(
      ([id, label]) => html`<button class="chip ${id === tab ? 'on' : ''}" data-tab="${id}">${label}</button>`)}`);
    $$('[data-tab]', sheet.el).forEach((b) => (b.onclick = () => { if (scanner) scanner.stop(); tab = b.dataset.tab; drawTabs(); drawBody(); }));
  };

  // Step 2 for any food: choose servings and meal, then log.
  const servingsStep = (food) => {
    body.innerHTML = String(html`
      <div class="card" style="margin-bottom:14px"><div class="name" style="font-weight:700">${food.name}</div>
        <div class="note">${food.brand ? `${food.brand} · ` : ''}per ${food.serving_desc}: ${macroLine(food)}</div></div>
      <form id="sf">
        <div class="inline-fields">
          <label class="field"><span>Servings</span><input name="servings" type="number" inputmode="decimal" step="any" min="0.05" value="1" required></label>
          ${mealSelect(meal)}
        </div>
        <p class="m" id="preview">${macroLine(food)}</p>
        <button class="btn primary block" type="submit">Log it</button>
      </form>`);
    const f = $('#sf', body);
    f.servings.oninput = () => { $('#preview', body).textContent = macroLine(scaleFood(food, f.servings.value)); };
    f.servings.focus(); f.servings.select();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = formData(f);
      await db.addFoodLog({ eaten_on: day, meal: d.meal, food_id: food.id, name: food.name, servings: num(d.servings), ...scaleFood(food, d.servings), source: food.source || 'manual' });
      if (food.id) db.touchFood(food.id).catch(() => {});
      await finish(`Logged ${food.name}`);
    };
  };

  const foodList = (foods) => foods.length
    ? html`${foods.map((f) => html`<div class="row" data-food="${f.id}" style="cursor:pointer"><div><div class="name">${f.name}</div><div class="sub">${f.brand ? `${f.brand} · ` : ''}${f.serving_desc} · ${macroLine(f)}</div></div>${icon('plus', 20)}</div>`)}`
    : html`<p class="note">No saved foods yet. Scan a barcode or add a new food, and it'll show up here next time.</p>`;

  const bindFoodList = (foods) => {
    $$('[data-food]', body).forEach((el) => (el.onclick = () => servingsStep(foods.find((f) => f.id === el.dataset.food))));
  };

  const editThenServe = (draft, note) => {
    body.innerHTML = String(html`${note ? html`<p class="note">${note}</p>` : ''}<form id="nf">${foodFields(draft)}<button class="btn primary block" type="submit">Save food</button></form>`);
    $('#nf', body).onsubmit = async (e) => {
      e.preventDefault();
      const saved = await db.saveFood(foodFromForm(formData(e.target), { barcode: draft.barcode || null, serving_g: draft.serving_g || null, source: draft.source || 'manual' }));
      servingsStep(saved);
    };
  };

  const handleCode = async (code) => {
    body.innerHTML = '<div class="loading">Looking up ' + code.replace(/\D/g, '') + '</div>';
    const mine = await db.foodByBarcode(code);
    if (mine) return servingsStep(mine);
    let draft = null;
    try { draft = await lookupBarcode(code); } catch { /* offline or blocked */ }
    if (draft) editThenServe(draft, 'Found on Open Food Facts. Check the numbers against the label, then save.');
    else editThenServe({ barcode: code, source: 'barcode' }, 'Not in the food database. Enter it from the label once and it\u2019s saved for next time.');
  };

  const drawBody = async () => {
    if (tab === 'recent') {
      body.innerHTML = String(html`<input id="q" type="search" placeholder="Search your foods" autocomplete="off" style="margin-bottom:8px"><div id="list"><div class="loading">Loading</div></div>`);
      let foods = await db.recentFoods();
      const list = $('#list', body);
      const show = (fs) => { list.innerHTML = String(foodList(fs)); bindFoodList(fs); };
      show(foods);
      let t;
      $('#q', body).oninput = (e) => {
        clearTimeout(t);
        const q = e.target.value.trim();
        t = setTimeout(async () => { foods = q ? await db.searchFoods(q) : await db.recentFoods(); show(foods); }, 200);
      };
    } else if (tab === 'scan') {
      body.innerHTML = String(html`
        <div class="scanner"><video muted playsinline></video><div class="frame"></div></div>
        <p class="note" id="scanmsg">Point the camera at the barcode.</p>
        <form id="cf" class="hstack"><input name="code" inputmode="numeric" placeholder="Or type the barcode number" style="flex:1"><button class="btn" type="submit">Look up</button></form>`);
      $('#cf', body).onsubmit = (e) => { e.preventDefault(); const c = e.target.code.value.replace(/\D/g, ''); if (c) { scanner && scanner.stop(); handleCode(c); } };
      try {
        scanner = startScan($('video', body));
        const code = await scanner.done;
        if (code && tab === 'scan') handleCode(code);
      } catch (err) {
        const m = $('#scanmsg', body);
        if (m) m.textContent = 'Camera unavailable (' + err.message + '). Type the number instead.';
      }
    } else if (tab === 'quick') {
      body.innerHTML = String(html`<form id="qf">
        <label class="field"><span>What was it</span><input name="name" placeholder="Restaurant bowl"></label>
        <div class="inline-fields"><label class="field"><span>Calories</span><input name="calories" type="number" inputmode="decimal" step="any" required></label>
        <label class="field"><span>Protein g</span><input name="protein_g" type="number" inputmode="decimal" step="any"></label></div>
        <div class="inline-fields"><label class="field"><span>Carbs g</span><input name="carbs_g" type="number" inputmode="decimal" step="any"></label>
        <label class="field"><span>Fat g</span><input name="fat_g" type="number" inputmode="decimal" step="any"></label></div>
        ${mealSelect(meal)}
        <button class="btn primary block" type="submit">Log it</button></form>`);
      $('#qf', body).onsubmit = async (e) => {
        e.preventDefault();
        const d = formData(e.target);
        await db.addFoodLog({ eaten_on: day, meal: d.meal, name: d.name || 'Quick add', servings: 1, calories: num(d.calories) || 0, protein_g: num(d.protein_g) || 0, carbs_g: num(d.carbs_g) || 0, fat_g: num(d.fat_g) || 0, source: 'quick' });
        await finish('Logged');
      };
    } else if (tab === 'new') {
      editThenServe({}, 'Save it once and it\u2019s one tap from Recent after that.');
    } else if (tab === 'meals') {
      body.innerHTML = '<div class="loading">Loading</div>';
      const meals = await db.savedMeals();
      body.innerHTML = String(meals.length
        ? html`${mealSelect(meal)}${meals.map((m) => {
            const tot = m.saved_meal_items.reduce((a, i) => a + (Number(i.foods?.calories) || 0) * Number(i.servings), 0);
            return html`<div class="row"><div><div class="name">${m.name}</div><div class="sub">${m.saved_meal_items.length} items · ${fmt(tot)} kcal</div></div><button class="btn small primary" data-meal="${m.id}">Log</button></div>`;
          })}`
        : html`<p class="note">No saved meals yet. On the Food tab, log a meal you eat often, then tap "Save as meal" under it.</p>`);
      $$('[data-meal]', body).forEach((b) => (b.onclick = async () => {
        const m = meals.find((x) => x.id === b.dataset.meal);
        const which = $('select[name=meal]', body).value;
        const rows = m.saved_meal_items.filter((i) => i.foods).map((i) => ({ eaten_on: day, meal: which, food_id: i.food_id, name: i.foods.name, servings: i.servings, ...scaleFood(i.foods, i.servings), source: 'saved_meal' }));
        await db.addFoodLogs(rows);
        await finish(`Logged ${m.name}`);
      }));
    }
  };

  drawTabs();
  drawBody();
}

/** Edit or delete one log entry. */
export function openEditLog(row, onDone) {
  const per = (k) => (Number(row[k]) || 0) / (Number(row.servings) || 1);
  const perServing = { calories: per('calories'), protein_g: per('protein_g'), carbs_g: per('carbs_g'), fat_g: per('fat_g'), fiber_g: per('fiber_g'), caffeine_mg: per('caffeine_mg') };
  const sheet = openSheet(String(html`<h2>${row.name}</h2>
    <form id="ef"><div class="inline-fields">
      <label class="field"><span>Servings</span><input name="servings" type="number" inputmode="decimal" step="any" min="0.05" value="${row.servings}"></label>
      ${mealSelect(row.meal)}</div>
      <p class="m" id="preview">${macroLine(row)}</p>
      <div class="hstack"><button class="btn danger" type="button" id="del">${icon('trash', 18)} Delete</button><span class="spacer"></span><button class="btn primary" type="submit">Save</button></div>
    </form>`));
  const f = $('#ef', sheet.el);
  f.servings.oninput = () => { $('#preview', sheet.el).textContent = macroLine(scaleFood(perServing, f.servings.value)); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = formData(f);
    await db.updateFoodLog(row.id, { servings: num(d.servings), meal: d.meal, ...scaleFood(perServing, d.servings) });
    sheet.close(); onDone && onDone();
  };
  $('#del', sheet.el).onclick = async () => { await db.deleteFoodLog(row.id); sheet.close(); toast('Deleted'); onDone && onDone(); };
}
