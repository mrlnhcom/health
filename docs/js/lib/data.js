// All database access in one place. Every query is scoped by Row Level Security
// to the signed-in user, so no user_id filters are needed for reads.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { localDate, addDays } from './calc.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// ---------- Profile and targets ----------
export async function getProfile() {
  return check(await sb.from('profiles').select('*').maybeSingle());
}
export async function saveProfile(fields) {
  return check(await sb.from('profiles').upsert(fields).select().single());
}
export async function getTargets(on = localDate()) {
  return check(
    await sb.from('targets').select('*').lte('starts_on', on).order('starts_on', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle()
  );
}
export async function addTargets(t) {
  return check(await sb.from('targets').insert(t).select().single());
}

// ---------- Foods ----------
export async function recentFoods(limit = 40) {
  return check(await sb.from('foods').select('*').order('last_used_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(limit));
}
export async function searchFoods(q) {
  return check(await sb.from('foods').select('*').ilike('name', `%${q}%`).order('last_used_at', { ascending: false, nullsFirst: false }).limit(30));
}
export async function foodByBarcode(code) {
  return check(await sb.from('foods').select('*').eq('barcode', code).maybeSingle());
}
export async function saveFood(f) {
  return check(await sb.from('foods').upsert(f).select().single());
}
export async function deleteFood(id) {
  return check(await sb.from('foods').delete().eq('id', id));
}
export async function touchFood(id) {
  return check(await sb.from('foods').update({ last_used_at: new Date().toISOString() }).eq('id', id));
}

// ---------- Food log ----------
export async function foodLogs(day) {
  return check(await sb.from('food_logs').select('*').eq('eaten_on', day).order('eaten_at'));
}
export async function addFoodLog(row) {
  return check(await sb.from('food_logs').insert(row).select().single());
}
export async function addFoodLogs(rows) {
  return check(await sb.from('food_logs').insert(rows).select());
}
export async function updateFoodLog(id, fields) {
  return check(await sb.from('food_logs').update(fields).eq('id', id).select().single());
}
export async function deleteFoodLog(id) {
  return check(await sb.from('food_logs').delete().eq('id', id));
}

// ---------- Saved meals ----------
export async function savedMeals() {
  return check(await sb.from('saved_meals').select('*, saved_meal_items(*, foods(*))').order('name'));
}
export async function createSavedMeal(name, items) {
  const meal = check(await sb.from('saved_meals').insert({ name }).select().single());
  if (items.length) {
    check(await sb.from('saved_meal_items').insert(items.map((i) => ({ saved_meal_id: meal.id, food_id: i.food_id, servings: i.servings }))));
  }
  return meal;
}
export async function deleteSavedMeal(id) {
  return check(await sb.from('saved_meals').delete().eq('id', id));
}

// ---------- Body ----------
export async function weighIns(days = 120) {
  return check(await sb.from('weigh_ins').select('*').gte('measured_on', addDays(localDate(), -days)).order('measured_on'));
}
export async function saveWeighIn(measured_on, weight_lb) {
  return check(await sb.from('weigh_ins').upsert({ measured_on, weight_lb }, { onConflict: 'user_id,measured_on' }).select().single());
}
export async function deleteWeighIn(id) {
  return check(await sb.from('weigh_ins').delete().eq('id', id));
}
export async function measurements() {
  return check(await sb.from('measurements').select('*').order('measured_on', { ascending: false }).limit(200));
}
export async function addMeasurements(rows) {
  return check(await sb.from('measurements').insert(rows));
}

// ---------- Training ----------
// Workouts and sets are cached for the session and refreshed after any change,
// since every Train screen needs the full history for suggestions and records.
let trainingCache = null;
const PAGE = 1000;

async function pageAll(table, cols, order) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const rows = check(await sb.from(table).select(cols).order(order).range(from, from + PAGE - 1));
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}
export async function trainingData(force = false) {
  if (trainingCache && !force) return trainingCache;
  const [workouts, sets] = await Promise.all([
    pageAll('workouts', '*', 'started_at'),
    pageAll('workout_sets', '*', 'created_at'),
  ]);
  workouts.sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
  trainingCache = { workouts, sets };
  return trainingCache;
}
export const clearTrainingCache = () => { trainingCache = null; };

export async function activeProgram() {
  return check(await sb.from('programs').select('*').eq('active', true).order('created_at', { ascending: false }).limit(1).maybeSingle());
}
export async function createProgram(p) {
  check(await sb.from('programs').update({ active: false }).eq('active', true));
  return check(await sb.from('programs').insert({ ...p, active: true }).select().single());
}
export async function updateProgram(id, fields) {
  return check(await sb.from('programs').update(fields).eq('id', id).select().single());
}

async function insertSets(rows) {
  for (let i = 0; i < rows.length; i += 500) check(await sb.from('workout_sets').insert(rows.slice(i, i + 500)));
}
/** Save a finished workout and its sets. */
export async function saveWorkout(workout, sets) {
  const id = crypto.randomUUID();
  check(await sb.from('workouts').insert({ ...workout, id }));
  try { await insertSets(sets.map((s) => ({ ...s, workout_id: id }))); }
  catch (err) { await sb.from('workouts').delete().eq('id', id); throw err; }
  clearTrainingCache();
  return id;
}
export async function deleteWorkout(id) {
  check(await sb.from('workouts').delete().eq('id', id));
  clearTrainingCache();
}
/** Import workouts (from Hevy). Skips any already imported with the same start time. */
export async function importWorkouts(workouts, onProgress = () => {}) {
  const have = new Set((await trainingData(true)).workouts.filter((w) => w.source === 'hevy').map((w) => new Date(w.started_at).getTime()));
  const fresh = workouts.filter((w) => !have.has(new Date(w.started_at).getTime()));
  const rows = fresh.map((w) => ({ id: crypto.randomUUID(), name: w.name, started_at: w.started_at, ended_at: w.ended_at, notes: w.notes, source: 'hevy', w }));
  for (let i = 0; i < rows.length; i += 200) {
    check(await sb.from('workouts').insert(rows.slice(i, i + 200).map(({ w, ...r }) => r)));
  }
  const sets = rows.flatMap((r) => r.w.sets.map((s) => ({ ...s, workout_id: r.id })));
  for (let i = 0; i < sets.length; i += 500) {
    check(await sb.from('workout_sets').insert(sets.slice(i, i + 500)));
    onProgress(Math.min(i + 500, sets.length), sets.length);
  }
  clearTrainingCache();
  return { workouts: rows.length, sets: sets.length, skipped: workouts.length - rows.length };
}

// ---------- Habits ----------
export async function dayHabits(day) {
  const [water, caffeine, supps, taken] = await Promise.all([
    sb.from('water_logs').select('*').eq('logged_on', day).order('logged_at'),
    sb.from('caffeine_logs').select('*').eq('logged_on', day).order('logged_at'),
    sb.from('supplements').select('*').eq('active', true).order('sort_order').order('created_at'),
    sb.from('supplement_logs').select('*').eq('taken_on', day),
  ]);
  return { water: check(water), caffeine: check(caffeine), supplements: check(supps), taken: check(taken) };
}
export async function addWater(logged_on, oz) {
  return check(await sb.from('water_logs').insert({ logged_on, oz }).select().single());
}
export async function deleteWater(id) {
  return check(await sb.from('water_logs').delete().eq('id', id));
}
export async function addCaffeine(logged_on, label, mg) {
  return check(await sb.from('caffeine_logs').insert({ logged_on, label, mg }).select().single());
}
export async function deleteCaffeine(id) {
  return check(await sb.from('caffeine_logs').delete().eq('id', id));
}
export async function allSupplements() {
  return check(await sb.from('supplements').select('*').order('sort_order').order('created_at'));
}
export async function saveSupplement(s) {
  return check(await sb.from('supplements').upsert(s).select().single());
}
export async function deleteSupplement(id) {
  return check(await sb.from('supplements').delete().eq('id', id));
}
export async function setSupplementTaken(supplement_id, taken_on, taken) {
  if (taken) return check(await sb.from('supplement_logs').upsert({ supplement_id, taken_on }, { onConflict: 'user_id,supplement_id,taken_on' }));
  return check(await sb.from('supplement_logs').delete().eq('supplement_id', supplement_id).eq('taken_on', taken_on));
}
