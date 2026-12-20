import { sb } from '../lib/data.js';
import { html, mark, formData, $ } from '../lib/ui.js';

export function render(root) {
  let mode = 'signin';
  const draw = (err = '') => {
    root.innerHTML = String(html`
      <div class="login-wrap">
        ${mark(56)}
        <div class="label" style="margin-top:18px">LNH/HEALTH · Sheet 0</div>
        <h1 class="title">${mode === 'signin' ? 'Sign in.' : 'Create your login.'}</h1>
        <form id="f" autocomplete="on">
          <label class="field"><span>Email</span>
            <input name="email" type="email" autocomplete="username" inputmode="email" value="lance@mrlnh.com" required></label>
          <label class="field"><span>Password</span>
            <input name="password" type="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" minlength="10" required></label>
          ${err ? html`<p class="error">${err}</p>` : ''}
          <button class="btn primary block" type="submit">${mode === 'signin' ? 'Sign in' : 'Create login'}</button>
        </form>
        <p class="note center" style="margin-top:16px">
          ${mode === 'signin'
            ? html`First time here? <a href="#" id="swap">Create your login</a>`
            : html`Already set up? <a href="#" id="swap">Sign in</a>`}
        </p>
        ${mode === 'signup' ? html`<p class="note center">Use at least 10 characters. Let your iPhone suggest a strong password and save it to Keychain.</p>` : ''}
      </div>`);
    $('#swap', root).onclick = (e) => { e.preventDefault(); mode = mode === 'signin' ? 'signup' : 'signin'; draw(); };
    $('#f', root).onsubmit = async (e) => {
      e.preventDefault();
      const { email, password } = formData(e.target);
      const btn = e.target.querySelector('button');
      btn.disabled = true; btn.textContent = 'One moment…';
      const { error } = mode === 'signin'
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password });
      if (error) {
        const msg = /saving new user|Sign-ups are closed/i.test(error.message)
          ? 'This app only accepts its owner\u2019s email.'
          : /Invalid login/i.test(error.message) ? 'Email or password is wrong.' : error.message;
        draw(msg);
      }
    };
  };
  draw();
}
