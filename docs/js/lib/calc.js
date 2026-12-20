// Pure calculations: dates, trend weight, energy targets. No I/O here.

export const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (never UTC, so late-night logs land on the right day). */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return localDate(d);
}

export function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

export function fmtDay(s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return parseDate(s).toLocaleDateString(undefined, opts);
}

export function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function ageFrom(birthDate, on = localDate()) {
  if (!birthDate) return null;
  const b = parseDate(birthDate), t = parseDate(on);
  let age = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
  return age;
}

export const round = (n, step = 1) => Math.round(n / step) * step;
export const fmt = (n, d = 0) =>
  n == null || Number.isNaN(n) ? '–' : Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });

/**
 * Trend weight: an exponentially weighted moving average stepped one day at a time.
 * Days without a weigh-in hold the trend steady, so gaps don't distort it.
 * Returns [{date, weight, trend}] for each weigh-in, oldest first.
 */
export function trendWeights(weighIns, alpha = 0.1) {
  const rows = [...weighIns].sort((a, b) => (a.measured_on < b.measured_on ? -1 : 1));
  if (!rows.length) return [];
  const byDate = new Map(rows.map((r) => [r.measured_on, Number(r.weight_lb)]));
  const out = [];
  let trend = Number(rows[0].weight_lb);
  let day = rows[0].measured_on;
  const last = rows[rows.length - 1].measured_on;
  while (day <= last) {
    if (byDate.has(day)) {
      const w = byDate.get(day);
      trend = trend + alpha * (w - trend);
      out.push({ date: day, weight: w, trend });
    }
    day = addDays(day, 1);
  }
  return out;
}

/** Weekly rate of change of the trend, in lb/week, over the last `days` days. */
export function trendRate(trend, days = 21) {
  if (trend.length < 2) return null;
  const end = trend[trend.length - 1];
  const startDate = addDays(end.date, -days);
  const start = trend.find((t) => t.date >= startDate) || trend[0];
  const span = daysBetween(start.date, end.date);
  if (span < 7) return null;
  return ((end.trend - start.trend) / span) * 7;
}

const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };

/** Resting energy by Mifflin-St Jeor, in kcal/day. */
export function bmr({ sex, weightLb, heightIn, age }) {
  const kg = weightLb * 0.4536, cm = heightIn * 2.54;
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5);
}

export function estimateExpenditure(profile, weightLb) {
  const age = ageFrom(profile.birth_date) ?? 35;
  const base = bmr({ sex: profile.sex || 'male', weightLb, heightIn: Number(profile.height_in) || 70, age });
  return base * (ACTIVITY[profile.activity_level] || 1.55);
}

/**
 * Daily targets from expenditure and goal.
 * Surplus/deficit: 3500 kcal per lb, spread over 7 days.
 * Protein ~0.9 g/lb (muscle gain), fat >= 25% of calories and >= 0.3 g/lb, carbs fill the rest.
 */
export function buildTargets(profile, weightLb, expenditure) {
  const rate = Number(profile.goal_rate_lb_per_week) || 0;
  const sign = profile.goal === 'cut' ? -1 : profile.goal === 'maintain' ? 0 : 1;
  const calories = round(expenditure + sign * rate * 500, 10);
  const protein = round(weightLb * (profile.goal === 'cut' ? 1.0 : 0.9), 5);
  const fat = round(Math.max((calories * 0.25) / 9, weightLb * 0.3), 5);
  const carbs = Math.max(0, round((calories - protein * 4 - fat * 9) / 4, 5));
  const fiber = round((calories / 1000) * 14, 1);
  return { calories, protein_g: protein, carbs_g: carbs, fat_g: fat, fiber_g: fiber };
}

export function sumMacros(rows) {
  const t = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, caffeine_mg: 0 };
  for (const r of rows) for (const k of Object.keys(t)) t[k] += Number(r[k]) || 0;
  return t;
}

/** Scale a food's per-serving macros by servings, for a log row. */
export function scaleFood(food, servings) {
  const s = Number(servings) || 0;
  const f = (k) => Math.round((Number(food[k]) || 0) * s * 10) / 10;
  return { calories: f('calories'), protein_g: f('protein_g'), carbs_g: f('carbs_g'), fat_g: f('fat_g'), fiber_g: f('fiber_g'), caffeine_mg: f('caffeine_mg') };
}

/** Which meal a time of day most likely belongs to. */
export function mealForNow(d = new Date()) {
  const h = d.getHours();
  if (h < 10) return 'breakfast';
  if (h < 14) return 'lunch';
  if (h >= 17 && h < 21) return 'dinner';
  return 'snack';
}
