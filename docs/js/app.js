// App shell: auth gate, first-run setup gate, hash router and bottom nav.
import { sb, getProfile, getTargets, clearTrainingCache } from './lib/data.js';
import { html, icon, esc } from './lib/ui.js';
import * as login from './views/login.js';
import * as onboarding from './views/onboarding.js';
import * as today from './views/today.js';
import * as food from './views/food.js';
import * as progress from './views/progress.js';
import * as train from './views/train.js';
import * as coach from './views/coach.js';
import * as settings from './views/settings.js';
import * as workout from './views/workout.js';

const ROUTES = { today, train, food, progress, coach, settings, workout };
// Screens reached from a tab that keep that tab highlighted.
const PARENT_TAB = { settings: 'today', workout: 'train' };
const TABS = [
  ['today', 'Today'],
  ['train', 'Train'],
  ['food', 'Food'],
  ['progress', 'Progress'],
  ['coach', 'Coach'],
];

const root = document.getElementById('app');
const nav = document.getElementById('tabs');
const state = { session: null, profile: null, targets: null };

const ctx = {
  state,
  go: (route) => { location.hash = `#/${route}`; },
  /** Reload profile and targets, then redraw the current screen. */
  async refresh() { await loadUser(); await render(); },
  rerender: () => render(),
};

async function loadUser() {
  if (!state.session) { state.profile = null; state.targets = null; return; }
  [state.profile, state.targets] = await Promise.all([getProfile(), getTargets()]);
}

function currentRoute() {
  const r = (location.hash.replace(/^#\/?/, '').split('?')[0] || 'today');
  return ROUTES[r] ? r : 'today';
}

function drawNav(active) {
  nav.hidden = false;
  nav.innerHTML = String(html`<div class="inner">${TABS.map(([id, label]) =>
    html`<a href="#/${id}" class="${id === active ? 'on' : ''}" aria-current="${id === active ? 'page' : 'false'}">${icon(id)}<span>${label}</span></a>`)}</div>`);
}

let renderToken = 0;
let lastRoute = null;
async function render() {
  const token = ++renderToken;
  // Drop the previous screen's tap handlers before drawing the next one.
  if (root._actionListener) { root.removeEventListener('click', root._actionListener); root._actionListener = null; }
  root.oninput = root.onchange = null;
  if (!state.session) { nav.hidden = true; lastRoute = null; return login.render(root, ctx); }
  if (!state.profile || !state.profile.onboarded_at) { nav.hidden = true; lastRoute = null; return onboarding.render(root, ctx); }
  const route = currentRoute();
  drawNav(PARENT_TAB[route] || route);
  // Redraws of the same screen keep the old content up until the new data arrives.
  if (route !== lastRoute) root.innerHTML = '<div class="loading">Loading</div>';
  lastRoute = route;
  try {
    await ROUTES[route].render(root, ctx, () => token === renderToken);
  } catch (err) {
    console.error(err);
    if (token === renderToken) root.innerHTML = `<div class="section"><p class="error">Couldn't load this screen. ${esc(err.message)}</p><button class="btn" onclick="location.reload()">Reload</button></div>`;
  }
}

window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });

sb.auth.onAuthStateChange(async (event, session) => {
  const was = state.session?.user?.id;
  state.session = session;
  if (event === 'TOKEN_REFRESHED' && was === session?.user?.id) return;
  if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
    clearTrainingCache();
    await loadUser();
    render();
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
