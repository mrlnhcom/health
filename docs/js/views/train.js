// T-02 Train: placeholder until Phase 2 adds the program and logger.
import { html, constructionLines } from '../lib/ui.js';

export async function render(root) {
  root.innerHTML = String(html`
    <div class="sheet-head"><span class="label">T-02 · Train</span><span class="label">Phase 2</span></div>
    <h1 class="title">Program <span class="accent">in design.</span></h1>
    <div class="card-dark">${constructionLines()}
      <div class="label">Coming next</div>
      <div style="font-weight:700;font-size:18px;margin:6px 0">3 full-body sessions a week, 45-60 min</div>
      <div class="note" style="color:#C9CCD0">Live set logging with weight, reps and RIR, suggested weights for every set, auto rest timer, PRs and weekly sets per muscle.</div>
    </div>`);
}
