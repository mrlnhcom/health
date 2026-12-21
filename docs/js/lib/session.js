// The workout in progress lives on the phone (localStorage) until it is
// finished, so logging works without signal and survives closing the app.
import { BY_ID } from './exercises.js';
import { suggest, blockWeek, setsThisWeek, historyByExercise, warmups, e1rm } from './training.js';
import { fmtDay } from './calc.js';

const KEY = 'lnh.activeWorkout.v1';

export const loadActive = () => {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};
export const saveActive = (w) => localStorage.setItem(KEY, JSON.stringify(w));
export const clearActive = () => localStorage.removeItem(KEY);

/** Short text of the last session: "175×12 · 175×8 (Sep 10)". */
export function lastText(sessions) {
  const h = sessions?.find((s) => s.sets.some((x) => !x.is_warmup && x.reps));
  if (!h) return '';
  const sets = h.sets.filter((x) => !x.is_warmup && x.reps).map((x) => (x.weight_lb > 0 ? `${Number(x.weight_lb)}×${x.reps}` : `${x.reps} reps`));
  return `${sets.join(' · ')} (${fmtDay(h.date, { month: 'short', day: 'numeric' })})`;
}

/** Plan for one exercise in a session: suggestion, last time and prefilled sets. */
export function planExercise(slot, history, wk) {
  const ex = BY_ID[slot.id];
  const sessions = history.get(slot.id) || [];
  const plan = suggest(slot, sessions, wk);
  const n = setsThisWeek(slot, wk);
  return {
    id: slot.id, name: ex?.name || slot.id, slot, plan, last: lastText(sessions),
    best: Math.max(0, ...sessions.flatMap((h) => h.sets.filter((s) => !s.is_warmup).map((s) => e1rm(Number(s.weight_lb), s.reps, s.rir)))),
    warmups: warmups(ex, plan.weight),
    sets: Array.from({ length: n }, () => ({ weight: plan.weight, reps: plan.reps, rir: plan.rir, done: false })),
  };
}

export function startWorkout(program, dayIndex, data) {
  const history = historyByExercise(data.workouts, data.sets);
  const wk = program ? blockWeek(program) : { week: 0, rir: 2, deload: false };
  const day = program?.days[dayIndex];
  const w = {
    program_id: program?.id || null, day_index: program ? dayIndex : null,
    name: day?.name || 'Workout', started_at: new Date().toISOString(), wk,
    exercises: day ? day.exercises.map((slot) => planExercise(slot, history, wk)) : [],
    rest: null, notes: '',
  };
  saveActive(w);
  return w;
}

/** Add an exercise outside the plan (default 3 sets of 8-12). */
export function addExercise(w, id, data) {
  const history = historyByExercise(data.workouts, data.sets);
  const ex = BY_ID[id];
  const slot = { id, sets: 3, rep_min: ex?.kind === 'isolation' ? 10 : 8, rep_max: ex?.kind === 'isolation' ? 15 : 12, rest_s: ex?.kind === 'isolation' ? 75 : 120 };
  w.exercises.push(planExercise(slot, history, w.wk));
  saveActive(w);
}

/** Replace an exercise with a swap, keeping its sets and rep range. */
export function swapExercise(w, index, id, data) {
  const history = historyByExercise(data.workouts, data.sets);
  const old = w.exercises[index];
  w.exercises[index] = planExercise({ ...old.slot, id }, history, w.wk);
  saveActive(w);
}
