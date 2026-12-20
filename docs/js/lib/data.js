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
