// Small DOM helpers: safe templating, sheets, toasts, icons.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);

/** Tagged template: interpolated values are escaped unless wrapped in raw() or arrays of raw. */
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < vals.length) {
      const v = vals[i];
      if (v instanceof Raw) out += v.s;
      else if (Array.isArray(v)) out += v.map((x) => (x instanceof Raw ? x.s : esc(x))).join('');
      else if (v === false || v == null) out += '';
      else out += esc(v);
    }
  });
  return raw(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/**
 * Attach click handlers by data-action name within a root. Replaces any handlers
 * bound earlier to the same root, so re-rendering never stacks listeners.
 * A handler that is already running ignores repeat taps until it finishes.
 */
export function bindActions(root, handlers) {
  if (root._actionListener) root.removeEventListener('click', root._actionListener);
  const busy = new Set();
  root._actionListener = async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !root.contains(el)) return;
    const name = el.dataset.action;
    const fn = handlers[name];
    if (!fn) return;
    e.preventDefault();
    if (busy.has(name)) return;
    busy.add(name);
    try { await fn(el, e); }
    catch (err) { console.error(err); toast(`Couldn't save: ${err.message}`, 3500); }
    finally { busy.delete(name); }
  };
  root.addEventListener('click', root._actionListener);
}

export function toast(msg, ms = 2200) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/** Open a bottom sheet. Returns {el, close}. Content is an html`` result. */
export function openSheet(content, { onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${content}</div>`;
  const close = () => { back.remove(); document.body.style.overflow = ''; onClose && onClose(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  document.body.appendChild(back);
  document.body.style.overflow = 'hidden';
  return { el: back.querySelector('.sheet'), close };
}

export function formData(form) {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) o[k] = typeof v === 'string' ? v.trim() : v;
  return o;
}

export const num = (v) => (v === '' || v == null ? null : Number(v));

const ICONS = {
  today: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  train: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M7 3v5M10 3v5M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
  progress: '<path d="M4 19h16M5 16l4-5 4 3 6-8"/>',
  coach: '<path d="M4 5h16v11H9l-5 4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M7 12h10"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
};
export const icon = (name, size = 22) =>
  raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`);

export const constructionLines = () =>
  raw(`<svg class="construction" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#5A5D62" stroke-dasharray="2 4"/><line x1="0" y1="60" x2="120" y2="60" stroke="#5A5D62"/><line x1="60" y1="0" x2="60" y2="120" stroke="#5A5D62"/></svg>`);

export const mark = (size = 56) =>
  raw(`<svg class="mark" width="${size}" height="${size}" viewBox="0 0 72 72" aria-hidden="true"><rect width="72" height="72" rx="14" fill="#1E1E1E"/><circle cx="36" cy="36" r="24" fill="none" stroke="#4A4A4A" stroke-dasharray="2 3"/><line x1="6" y1="36" x2="66" y2="36" stroke="#4A4A4A" stroke-dasharray="2 3"/><rect x="20" y="16" width="9" height="40" fill="#fff"/><rect x="43" y="16" width="9" height="40" fill="#fff"/><rect x="29" y="31" width="14" height="9" fill="#1F4BFF"/></svg>`);

/** Percentage helper for bars, clamped to 0..100. */
export const pct = (v, total) => (total > 0 ? Math.max(0, Math.min(100, (v / total) * 100)) : 0);
