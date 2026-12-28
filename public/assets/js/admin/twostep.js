// Two-step login: after the password, a 6-digit code from an authenticator app on the phone (Supabase
// calls this MFA). The database asks for it too: is_admin() in 001_schema.sql. The setup key and the
// codes go straight to Supabase; nothing here keeps or logs them.
import { sb } from './sb.js';
import { html, mount, toast, openDialog, confirmDialog, busy, errorBox, fmtDate, icon } from './ui.js';

/** The authenticator apps of this account, asked from the server each time. */
async function apps() {
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) throw error;
  return data.all.filter((f) => f.factor_type === 'totp');
}
const activeApp = async () => (await apps()).find((f) => f.status === 'verified') || null;

/** The app whose code must be typed before the admin opens, or null: it is off, or the code was given. */
export async function codeNeeded() {
  const app = await activeApp();
  if (!app) return null;
  const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data.currentLevel === 'aal2' ? null : app;
}

/** This sign-in is over, for example ended from another device. */
export const signedOut = (err) => err.name === 'AuthSessionMissingError' || [401, 403].includes(err.status);

/**
 * Checks a code. Resolves to '' when it is right, to null when there is nothing to check any more (signed
 * out, or the app was removed in Supabase), otherwise to what to tell the person.
 */
async function tryCode(factorId, code) {
  if (!/^\d{6}$/.test(code)) return 'Type the 6 numbers from the app.';
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
  if (!error) return '';
  if (error.code === 'mfa_verification_failed') return 'That code is not right. It changes every 30 seconds, so type the newest one. Still wrong? Set the clock of your phone to automatic.';
  if (signedOut(error) || error.status === 404) return null;
  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.';
  if (!error.status) return 'No connection. Check your internet, then try again.';
  return error.message;
}

export const codeField = html`<div class="field"><label class="field-label" for="code">6-digit code</label>
  <input id="code" class="input input--code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required aria-describedby="code-error">
  <span class="field-error" id="code-error" role="alert"></span></div>`;

/** Makes a form with codeField work: shows what is wrong, or calls onDone(true: right, false: see tryCode's null). */
export function wireCode(form, factorId, onDone) {
  const input = form.querySelector('#code');
  const btn = form.querySelector('button[type=submit]');
  const say = (text) => {
    form.querySelector('#code-error').textContent = text;
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  };
  input.addEventListener('input', () => say(''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn.disabled) return;
    busy(btn, true, 'Checking…');
    const wrong = await tryCode(factorId, input.value.replace(/\s/g, ''));
    if (!wrong) { onDone(wrong === ''); return; }
    busy(btn, false);
    say(wrong);
    input.select();
  });
  input.focus();
}

export const lostPhone = html`<details class="hint-box"><summary>Lost your phone, or got a new one?${icon('chevron-down')}</summary>
  <p>You can always get back in through Supabase, where the data of this site lives:</p>
  <ol><li>Sign in at supabase.com and open the project.</li>
    <li>Go to <strong>Authentication → Users</strong> and click your email.</li>
    <li>Press <strong>Remove MFA factors</strong>.</li>
    <li>Come back here and sign in with only your password. Then turn two-step login on again with the new phone.</li></ol></details>`;

/** Draws the "Two-step login" panel in Settings. */
export async function twoStepPanel(box) {
  const redraw = () => twoStepPanel(box);
  let app;
  try { app = await activeApp(); }
  catch (err) {
    mount(box, html`<h2>Two-step login</h2>${errorBox(err)}<button class="btn" type="button" id="two-again">Try again</button>`);
    box.querySelector('#two-again').addEventListener('click', redraw);
    return;
  }
  mount(box, html`<div class="panel__head"><h2>Two-step login</h2><span class="pill ${app ? 'pill-live' : ''}">${app ? 'On' : 'Off'}</span></div>
    ${app ? html`<p>After your password, the admin also asks for a 6-digit code from your phone. On since ${fmtDate(app.created_at)}.</p>
      ${lostPhone}
      <button class="btn" type="button" id="two-off">Turn off two-step login</button>`
    : html`<p>A second lock on this admin: after your password, you also type a 6-digit code from an app on your phone. Someone who finds out your password still can't get in.</p>
      <button class="btn btn-primary" type="button" id="two-on">Turn on two-step login</button>`}`);
  box.querySelector('#two-on')?.addEventListener('click', async (e) => {
    busy(e.target, true, 'One moment…');
    try { if (await turnOn()) { await redraw(); return; } } catch (err) { toast(err.message, 'error'); }
    busy(e.target, false);
  });
  box.querySelector('#two-off')?.addEventListener('click', async (e) => {
    const ok = await confirmDialog({
      title: 'Turn off two-step login?', body: 'After this, your password alone opens the admin.',
      confirmLabel: 'Turn off', cancelLabel: 'Keep it on', danger: true,
    });
    if (ok !== 'confirm') return;
    busy(e.target, true, 'One moment…');
    const { error } = await sb.auth.mfa.unenroll({ factorId: app.id });
    if (error) { busy(e.target, false); toast(error.message, 'error'); return; }
    await sb.auth.refreshSession();
    toast('Two-step login is off.');
    redraw();
  });
}

/** The dialog that links an authenticator app. Resolves true once a right code was typed. */
async function turnOn() {
  // An earlier try that was not finished would be in the way
  for (const f of await apps()) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app', issuer: 'KapitBiz Admin' });
  if (error) throw error;
  const { secret, uri } = data.totp;
  // Encoded here: a "#" in the picture would otherwise cut it off
  const qr = `data:image/svg+xml,${encodeURIComponent(data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, ''))}`;
  const { dialog, close, done } = openDialog(html`<form class="dialog-body" id="two-form" novalidate>
    <h2>Turn on two-step login</h2>
    <ol class="steps">
      <li><strong>Get an authenticator app</strong> on your phone, such as Google Authenticator or Microsoft Authenticator. Free in the app store.</li>
      <li><strong>Scan this picture</strong> with the app: press +, then "Scan a QR code".
        <img class="qr" src="${qr}" width="200" height="200" alt="QR code for your authenticator app">
        <details class="hint-box"><summary>Can't scan it?${icon('chevron-down')}</summary>
          <p>On this phone: <a href="${uri}">open it in my authenticator app</a>. Or choose "Enter a setup key" in the app, with the name KapitBiz Admin and this key:</p>
          <p><code class="setup-key">${secret.replace(/(.{4})(?=.)/g, '$1 ')}</code></p>
          <button type="button" class="btn btn-small" id="copy-key">${icon('copy')}Copy the key</button></details>
        <span class="field-hint">Don't share this picture or the key with anyone.</span></li>
      <li><strong>Type the code</strong> that the app shows now.${codeField}</li>
    </ol>
    <div class="dialog-actions"><button type="button" class="btn btn-ghost" data-close>Cancel</button>
      <button type="submit" class="btn btn-primary">Turn on</button></div></form>`);
  dialog.querySelector('#copy-key').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(secret); toast('Key copied. Paste it in your authenticator app.'); }
    catch { toast('Could not copy. Your browser blocked the clipboard.', 'error'); }
  });
  wireCode(dialog.querySelector('#two-form'), data.id, (right) => {
    close(right);
    if (!right) toast('Two-step login was not turned on. Reload the page and try again.', 'error');
  });
  dialog.scrollTop = 0;
  if (await done) { toast('Two-step login is on. From now on, keep your phone near when you sign in.'); return true; }
  await sb.auth.mfa.unenroll({ factorId: data.id });
  return false;
}
