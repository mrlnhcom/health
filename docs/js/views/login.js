import { sb } from '../lib/data.js';
import { html, raw, mark, formData, $ } from '../lib/ui.js';

// Eye icon: open when the password is hidden (tap to show), slashed when shown.
const eye = (shown) => raw(`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${shown ? '<path d="M3 3l18 18"/>' : ''}</svg>`);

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
          <div class="field"><label for="pw"><span>Password</span></label>
            <div class="pw">
              <input id="pw" name="password" type="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" minlength="8" required>
              <button type="button" class="pw-eye" id="eye" aria-label="Show password" aria-pressed="false">${eye(false)}</button>
            </div></div>
          ${err ? html`<p class="error">${err}</p>` : ''}
          <button class="btn primary block" type="submit">${mode === 'signin' ? 'Sign in' : 'Create login'}</button>
        </form>
        <p class="note center" style="margin-top:16px">
          ${mode === 'signin'
            ? html`First time here? <a href="#" id="swap">Create your login</a>`
            : html`Already set up? <a href="#" id="swap">Sign in</a>`}
        </p>
        ${mode === 'signup' ? html`<p class="note center">Use at least 8 characters. Let your iPhone suggest a strong password and save it to Keychain.</p>` : ''}
      </div>`);
    $('#eye', root).onclick = (e) => {
      const input = $('#pw', root); const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      const b = e.currentTarget; b.innerHTML = String(eye(show));
      b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      input.focus();
    };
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
