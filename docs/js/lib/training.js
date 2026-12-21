// Training engine: program builder, block schedule, progression, warm-ups,
// plate math, weekly volume and the Hevy import reader. No AI: fixed rules.
import { EXERCISES, BY_ID, available, exerciseByHevyName } from './exercises.js';
import { localDate, daysBetween, parseDate } from './calc.js';

// ---------- Program builder ----------
// Each slot lists exercises in order of preference; the first one the gym can
// do (and not already used for that pattern on another day) is picked.
// `full` slots are dropped for 45-minute sessions.
const TEMPLATE = [
  { name: 'Full body A', slots: [
    { pick: ['back_squat', 'hack_squat', 'leg_press', 'smith_squat', 'goblet_squat'], sets: 3, rep_min: 6, rep_max: 10, rest_s: 180 },
    { pick: ['bench_press', 'bench_press_db', 'bench_press_smith', 'chest_press_machine', 'push_up'], sets: 3, rep_min: 6, rep_max: 10, rest_s: 150 },
    { pick: ['lat_pulldown', 'pull_up', 'assisted_pull_up'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 120 },
    { pick: ['leg_curl_seated', 'leg_curl_lying', 'rdl_dumbbell'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 90 },
    { pick: ['lateral_raise', 'cable_lateral_raise'], sets: 3, rep_min: 10, rep_max: 15, rest_s: 75 },
    { pick: ['incline_curl', 'db_curl', 'cable_curl'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 75, full: true },
  ] },
  { name: 'Full body B', slots: [
    { pick: ['rdl_barbell', 'rdl_dumbbell', 'deadlift'], sets: 3, rep_min: 6, rep_max: 10, rest_s: 180 },
    { pick: ['incline_bench_db', 'incline_bench', 'incline_bench_smith', 'chest_press_machine'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 150 },
    { pick: ['chest_supported_row', 'cable_row', 'machine_row', 'db_row', 'barbell_row'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 120 },
    { pick: ['bulgarian_split_squat', 'reverse_lunge', 'walking_lunge', 'step_up'], sets: 2, rep_min: 8, rep_max: 12, rest_s: 120 },
    { pick: ['rope_pushdown', 'overhead_cable_ext', 'single_arm_db_ext', 'skullcrusher'], sets: 3, rep_min: 10, rep_max: 15, rest_s: 75 },
    { pick: ['calf_raise_standing', 'calf_raise_seated'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 60, full: true },
  ] },
  { name: 'Full body C', slots: [
    { pick: ['leg_press', 'hack_squat', 'goblet_squat', 'smith_squat', 'back_squat'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 150 },
    { pick: ['db_shoulder_press', 'machine_shoulder_press', 'ohp'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 120 },
    { pick: ['cable_row', 'machine_row', 'db_row', 'barbell_row', 'lat_pulldown', 'pull_up'], sets: 3, rep_min: 8, rep_max: 12, rest_s: 120 },
    { pick: ['cable_fly', 'pec_deck', 'db_fly', 'push_up'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 75 },
    { pick: ['leg_extension', 'goblet_squat', 'reverse_lunge'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 75 },
    { pick: ['hammer_curl', 'cable_curl', 'db_curl'], sets: 2, rep_min: 10, rep_max: 15, rest_s: 75, full: true },
  ] },
];

export const DEFAULT_EQUIPMENT = ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'pullup', 'bench'];

export function buildProgram({ equipment = DEFAULT_EQUIPMENT, session_minutes = 60 } = {}) {
  const used = new Set();
  const days = TEMPLATE.map((day) => ({
    name: day.name,
    exercises: day.slots
      .filter((s) => session_minutes >= 60 || !s.full)
      .map((s) => {
        const ok = s.pick.filter((id) => BY_ID[id] && available(BY_ID[id], equipment));
        const id = ok.find((x) => !used.has(x)) || ok[0];
        if (!id) return null;
        used.add(id);
        return { id, sets: s.sets, rep_min: s.rep_min, rep_max: s.rep_max, rest_s: s.rest_s };
      })
      .filter(Boolean),
  }));
  return { name: '3-day full body', days, session_minutes, equipment, block_weeks: 6 };
}

/** Rough session length in minutes: work + rest per set, plus warm-up time. */
export function estimateMinutes(day) {
  const s = day.exercises.reduce((a, x) => a + x.sets * (x.rest_s + 40), 0);
  return Math.round(s / 60 + 6);
}

// ---------- Block schedule ----------
// 6-week blocks: effort climbs from 3 reps in reserve to 1, then a lighter week.
const RIR_BY_WEEK = [3, 3, 2, 2, 1];

export function blockWeek(program, on = localDate()) {
  const len = program.block_weeks || 6;
  const days = Math.max(0, daysBetween(program.started_on, on));
  const week = (Math.floor(days / 7) % len) + 1;
  const block = Math.floor(days / 7 / len) + 1;
  const deload = week === len;
  const rir = deload ? 4 : RIR_BY_WEEK[Math.min(week - 1, RIR_BY_WEEK.length - 1)];
  return { week, block, weeks: len, deload, rir };
}

/** Day to do next: the one after the last logged session of this program. */
export function nextDayIndex(program, workouts) {
  const last = workouts.find((w) => w.program_id === program.id && w.day_index != null);
  return last ? (last.day_index + 1) % program.days.length : 0;
}

/** Sets for a slot this week: a third fewer on the lighter week. */
export const setsThisWeek = (slot, wk) => (wk.deload ? Math.max(1, Math.round(slot.sets * 0.67)) : slot.sets);

// ---------- Strength math ----------
/** Estimated one-rep max. Reps in reserve count as reps you could have done. */
export function e1rm(weight, reps, rir = 0) {
  if (!weight || !reps) return 0;
  const r = reps + (rir ?? 0);
  return r <= 1 ? weight : weight * (1 + r / 30);
}
/** Weight for a target number of reps at a target reps in reserve. */
export const weightFor = (oneRm, reps, rir) => oneRm / (1 + (reps + rir) / 30);

export function increment(ex) {
  if (!ex) return 5;
  if (ex.barbell && ['squat', 'hinge'].includes(ex.pattern)) return 10;
  return 5;
}
export function roundLoad(w, ex) {
  if (w == null) return null;
  const step = ex && ex.equipment.includes('dumbbell') && w < 25 ? 2.5 : 5;
  return Math.max(step, Math.round(w / step) * step);
}

const working = (sets) => sets.filter((s) => !s.is_warmup && s.reps > 0);

/**
 * Today's suggestion for one exercise.
 * history: earlier sessions of this exercise, newest first: [{date, sets:[{weight_lb, reps, rir, is_warmup}]}]
 */
export function suggest(slot, history, wk, on = localDate()) {
  const ex = BY_ID[slot.id];
  const inc = increment(ex);
  const target = { weight: null, reps: slot.rep_max, rir: wk.rir, note: '' };
  if (ex?.bodyweight && ex.id !== 'weighted_pull_up') {
    const last = history.find((h) => working(h.sets).length);
    const best = last ? Math.max(...working(last.sets).map((s) => s.reps)) : null;
    return { ...target, reps: best ? Math.min(best + 1, 30) : slot.rep_max, note: best ? `Last best ${best} reps` : 'Body weight' };
  }
  const recent = history.filter((h) => working(h.sets).some((s) => s.weight_lb > 0));
  if (!recent.length) {
    return { ...target, note: `New lift: pick a weight you could lift about ${slot.rep_max + wk.rir} times, then let the app adjust.` };
  }
  const last = recent[0];
  const gap = daysBetween(last.date, on);
  if (gap > 28) {
    const best = Math.max(...recent.slice(0, 3).flatMap((h) => working(h.sets).map((s) => e1rm(Number(s.weight_lb), s.reps, s.rir))));
    const ease = gap > 90 ? 0.85 : 0.9;
    const reps = Math.min(slot.rep_min + 2, slot.rep_max);
    const weight = roundLoad(weightFor(best, reps, wk.rir) * ease, ex);
    return { weight, reps, rir: wk.rir, note: `Back after ${Math.round(gap / 7)} weeks: eased ${Math.round((1 - ease) * 100)}% from your best.` };
  }
  // Double progression on the heaviest working weight of last session.
  const sets = working(last.sets).filter((s) => s.weight_lb > 0);
  const top = Math.max(...sets.map((s) => Number(s.weight_lb)));
  const atTop = sets.filter((s) => Number(s.weight_lb) === top);
  if (wk.deload) return { weight: roundLoad(top * 0.9, ex), reps: slot.rep_min, rir: wk.rir, note: 'Lighter week: 10% less weight, stop well short of failure.' };
  const allDone = atTop.every((s) => s.reps >= slot.rep_max && (s.rir == null || s.rir >= wk.rir - 1));
  if (allDone) return { weight: roundLoad(top + inc, ex), reps: slot.rep_min, rir: wk.rir, note: `Hit ${slot.rep_max} on every set: +${inc} lb.` };
  const tooHard = atTop.some((s) => s.rir != null && s.rir < wk.rir - 1 && s.reps < slot.rep_min);
  if (tooHard) return { weight: roundLoad(top - inc, ex), reps: slot.rep_min, rir: wk.rir, note: 'Last time was a grind: dropped a step.' };
  const minReps = Math.min(...atTop.map((s) => s.reps));
  if (minReps >= slot.rep_max) return { weight: top, reps: slot.rep_max, rir: wk.rir, note: `Same weight: hit ${slot.rep_max} with ${wk.rir} in reserve to earn the jump.` };
  return { weight: top, reps: Math.min(Math.max(minReps + 1, slot.rep_min), slot.rep_max), rir: wk.rir, note: `Same weight, beat ${minReps} reps.` };
}

/**
 * Mid-workout: after a logged set, suggest the next set's weight. Only moves
 * when the set was clearly easier or harder than planned (2+ reps in reserve off).
 */
export function nextSetWeight(set, plan, ex) {
  if (!set.weight || !set.reps || set.rir == null || ex?.bodyweight) return set.weight;
  if (Math.abs(set.rir - plan.rir) < 2) return set.weight;
  const oneRm = e1rm(set.weight, set.reps, set.rir);
  const w = roundLoad(weightFor(oneRm, plan.reps, plan.rir), ex);
  return Math.abs(w - set.weight) >= 5 ? w : set.weight;
}

/** Warm-up sets before the first working set of a compound lift. */
export function warmups(ex, weight) {
  if (!ex || ex.kind !== 'compound' || !weight || ex.bodyweight) return [];
  const steps = ex.barbell ? [[0, 10], [0.5, 8], [0.7, 5], [0.85, 3]] : [[0.5, 8], [0.75, 4]];
  const out = [];
  for (const [f, reps] of steps) {
    const w = f === 0 ? 45 : roundLoad(weight * f, ex);
    if (w >= weight || (ex.barbell && w < 45)) continue;
    if (out.length && out[out.length - 1].weight === w) continue;
    out.push({ weight: w, reps });
  }
  return out;
}

/** Plates for each side of a 45 lb bar. */
export function platesPerSide(total, bar = 45) {
  let side = (total - bar) / 2;
  if (side <= 0) return [];
  const out = [];
  for (const p of [45, 35, 25, 10, 5, 2.5]) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return out;
}

// ---------- History helpers ----------
/** Group sets by exercise into sessions, newest first. */
export function historyByExercise(workouts, sets) {
  const date = new Map(workouts.map((w) => [w.id, w.started_at]));
  const map = new Map();
  for (const s of sets) {
    const d = date.get(s.workout_id);
    if (!d) continue;
    if (!map.has(s.exercise_id)) map.set(s.exercise_id, new Map());
    const byW = map.get(s.exercise_id);
    if (!byW.has(s.workout_id)) byW.set(s.workout_id, { workout_id: s.workout_id, date: localDate(new Date(d)), started_at: d, sets: [] });
    byW.get(s.workout_id).sets.push(s);
  }
  const out = new Map();
  for (const [id, byW] of map) out.set(id, [...byW.values()].sort((a, b) => (a.started_at < b.started_at ? 1 : -1)));
  return out;
}

/** Best estimated max per exercise with when it happened. */
export function personalRecords(history) {
  const out = [];
  for (const [id, sessions] of history) {
    let best = null;
    for (const h of sessions) for (const s of working(h.sets)) {
      if (!(s.weight_lb > 0)) continue;
      const v = e1rm(Number(s.weight_lb), s.reps, s.rir);
      if (!best || v > best.e1rm) best = { e1rm: v, weight: Number(s.weight_lb), reps: s.reps, date: h.date };
    }
    if (best) out.push({ id, name: sessions[0].sets[0].exercise_name, sessions: sessions.length, last: sessions[0].date, ...best });
  }
  return out.sort((a, b) => b.sessions - a.sessions);
}

/** Hard sets per muscle: a primary muscle counts 1, a secondary counts 0.5. */
export function setsPerMuscle(sets) {
  const out = {};
  for (const s of sets) {
    if (s.is_warmup) continue;
    const ex = BY_ID[s.exercise_id];
    if (!ex) continue;
    for (const m of ex.primary) out[m] = (out[m] || 0) + 1;
    for (const m of ex.secondary) out[m] = (out[m] || 0) + 0.5;
  }
  return out;
}

// ---------- Hevy import ----------
/** Minimal CSV parser: quotes, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0]);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
/** "10 Sep 2026, 11:22" (local time) to an ISO timestamp. */
export function parseHevyDate(s) {
  const m = /^(\d{1,2}) (\w{3}) (\d{4}), (\d{1,2}):(\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  return new Date(Number(m[3]), MONTHS[m[2]], Number(m[1]), Number(m[4]), Number(m[5])).toISOString();
}

/**
 * Corrections confirmed by the owner (Dec 20, 2026), same as tools/hevy_clean.py:
 * barbell bench under 100 lb was plates per side; Smith bench was per side;
 * dumbbell RDL over 100 lb was both dumbbells; weighted pull-ups include body weight.
 */
export function correctHevyWeight(title, w) {
  if (w == null) return { weight: null, note: '' };
  if (title === 'Bench Press (Barbell)' && w < 100) return { weight: w * 2 + 45, note: 'per side -> 2x + 45 lb bar' };
  if (title === 'Bench Press (Smith Machine)') return { weight: w * 2, note: 'per side -> 2x (Smith bar not added)' };
  if (title === 'Romanian Deadlift (Dumbbell)' && w > 100) return { weight: w / 2, note: 'both dumbbells -> per hand' };
  return { weight: w, note: '' };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Turn a Hevy workout_data.csv into workouts with corrected sets. */
export function readHevy(text) {
  const rows = parseCsv(text);
  if (!rows.length || !('exercise_title' in rows[0]) || !('start_time' in rows[0])) throw new Error('This is not a Hevy workout export.');
  const byKey = new Map();
  const unmatched = new Set();
  for (const r of rows) {
    const started_at = parseHevyDate(r.start_time);
    if (!started_at) continue;
    const key = `${r.title}|${started_at}`;
    if (!byKey.has(key)) byKey.set(key, { name: r.title || 'Workout', started_at, ended_at: parseHevyDate(r.end_time), notes: r.description || null, source: 'hevy', order: [], sets: [] });
    const w = byKey.get(key);
    const title = r.exercise_title;
    let id = exerciseByHevyName(title);
    if (!id) { id = `hevy:${slug(title)}`; unmatched.add(title); }
    if (!w.order.includes(title)) w.order.push(title);
    const raw = r.weight_lbs === '' ? null : Number(r.weight_lbs);
    const fix = correctHevyWeight(title, raw);
    const reps = r.reps === '' ? null : Math.round(Number(r.reps));
    const rpe = r.rpe === '' ? null : Number(r.rpe);
    w.sets.push({
      exercise_id: id, exercise_name: BY_ID[id]?.name || title, exercise_order: w.order.indexOf(title),
      set_index: Number(r.set_index) || 0, is_warmup: r.set_type === 'warmup',
      weight_lb: fix.weight, reps, rir: rpe ? Math.max(0, Math.round(10 - rpe)) : null,
      load_includes_bodyweight: title === 'Pull Up (Weighted)',
      weight_lb_logged: raw, correction: fix.note || null,
    });
  }
  const workouts = [...byKey.values()].sort((a, b) => (a.started_at < b.started_at ? -1 : 1));
  return { workouts, unmatched: [...unmatched], sets: workouts.reduce((a, w) => a + w.sets.length, 0) };
}

export { EXERCISES, parseDate };
