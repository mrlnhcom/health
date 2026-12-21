// In-memory stand-in for supabase-js, for testing screens without a real login.
// Supports only the query methods the app uses.
const db = {};
const uid = 'test-user';
const table = (n) => (db[n] ||= []);
const uuid = () => crypto.randomUUID();
const RELATIONS = { saved_meal_items: { parent: 'saved_meal_id', table: 'saved_meal_items' }, foods: { key: 'food_id', table: 'foods' } };

class Query {
  constructor(name) { this.name = name; this.filters = []; this.orders = []; this.op = 'select'; this.lim = null; this.one = null; }
  select(cols) { this.cols = cols || '*'; if (this.op === 'select') this.op = 'select'; else this.returning = true; return this; }
  insert(v) { this.op = 'insert'; this.payload = v; return this; }
  upsert(v, o = {}) { this.op = 'upsert'; this.payload = v; this.conflict = o.onConflict; return this; }
  update(v) { this.op = 'update'; this.payload = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c, v) { this.filters.push((r) => r[c] === v); return this; }
  lte(c, v) { this.filters.push((r) => r[c] <= v); return this; }
  gte(c, v) { this.filters.push((r) => r[c] >= v); return this; }
  ilike(c, p) { const s = p.replace(/%/g, '').toLowerCase(); this.filters.push((r) => String(r[c] || '').toLowerCase().includes(s)); return this; }
  order(c, o = {}) { this.orders.push([c, o.ascending !== false]); return this; }
  limit(n) { this.lim = n; return this; }
  range(a, b) { this.rng = [a, b]; return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  single() { this.one = 'single'; return this; }
  expand(r) {
    const out = { ...r };
    if (this.cols && this.cols.includes('saved_meal_items')) {
      out.saved_meal_items = table('saved_meal_items').filter((i) => i.saved_meal_id === r.id).map((i) => ({ ...i, foods: table('foods').find((f) => f.id === i.food_id) || null }));
    }
    return out;
  }
  run() {
    const t = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    let rows;
    if (this.op === 'select') {
      rows = t.filter(match).map((r) => this.expand(r));
      for (const [c, asc] of [...this.orders].reverse()) rows.sort((a, b) => ((a[c] ?? '') < (b[c] ?? '') ? -1 : (a[c] ?? '') > (b[c] ?? '') ? 1 : 0) * (asc ? 1 : -1));
      if (this.lim) rows = rows.slice(0, this.lim);
      if (this.rng) rows = rows.slice(this.rng[0], this.rng[1] + 1);
    } else if (this.op === 'insert' || this.op === 'upsert') {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      rows = items.map((v) => {
        const keys = this.conflict ? this.conflict.split(',') : null;
        let existing = null;
        if (this.op === 'upsert') {
          if (v.id) existing = t.find((r) => r.id === v.id);
          else if (keys) existing = t.find((r) => keys.every((k) => (k === 'user_id' ? true : r[k] === v[k])));
          else if (this.name === 'profiles') existing = t[0];
        }
        if (existing) { Object.assign(existing, v); return { ...existing }; }
        const now = new Date().toISOString();
        const row = { id: uuid(), user_id: uid, created_at: now, logged_at: now, eaten_at: now, taken_at: now, ...v };
        t.push(row); return { ...row };
      });
    } else if (this.op === 'update') {
      rows = t.filter(match).map((r) => Object.assign(r, this.payload));
    } else if (this.op === 'delete') {
      rows = t.filter(match);
      db[this.name] = t.filter((r) => !match(r));
    }
    if (this.one) {
      if (this.one === 'single' && rows.length !== 1) return { data: null, error: { message: `expected 1 row, got ${rows.length}` } };
      return { data: rows[0] ?? null, error: null };
    }
    return { data: rows, error: null };
  }
  then(res, rej) { try { res(this.run()); } catch (e) { rej(e); } }
}

let listener = null;
const session = { user: { id: uid, email: 'lance@mrlnh.com' }, access_token: 'x' };
export function createClient() {
  return {
    from: (n) => new Query(n),
    auth: {
      onAuthStateChange(cb) { listener = cb; setTimeout(() => cb('INITIAL_SESSION', window.__signedOut ? null : session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithPassword() { listener('SIGNED_IN', session); return { error: null }; },
      async signUp() { listener('SIGNED_IN', session); return { error: null }; },
      async signOut() { listener('SIGNED_OUT', null); return { error: null }; },
    },
  };
}
window.__fakeDb = db;
