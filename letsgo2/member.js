/* Let's Go! sign in, then pay (Stu, 16 and 17 Dec 2026).
   The landing page (letsgo.the-living-room.com) opens the app with ?start=monthly|yearly (everyone, 14 days free)
   or ?member=monthly|yearly (members of The Living Room, a month free). Instead of the app's front page, this file
   shows its own branded screen: email, then the 6-digit code (showup-code, checkout: true), then Stripe via
   letsgo-checkout. Stripe sends them back to the app already signed in, so they never sign in twice.
   Member price asked for but the email isn't a member: a friendly card with the standard price, another email,
   or a link to find out about The Living Room.
   Kept apart from app.js on purpose: it only acts when someone came from the landing page to pay. */
(function () {
  'use strict';
  var URL_ = 'https://ycxmhilwaixfwiedkkzj.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InljeG1oaWx3YWl4ZndpZWRra3pqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5ODY1MjUsImV4cCI6MjEwODU2MjUyNX0.XRe4jBt4RYwwnAxwnSmVVGf_DtEiHn7yasgk6Rfb3tU';
  var INTENT = 'letsgo-member-intent', DAY = 864e5;
  var TLR = 'https://the-living-room.com/?from=letsgo';
  var PRIVACY = 'privacy.html';
  var sb = null;
  try { sb = window.supabase.createClient(URL_, ANON, { auth: { autoRefreshToken: false, detectSessionInUrl: false } }); } catch (e) { return; }

  function get() { try { var x = JSON.parse(localStorage.getItem(INTENT) || 'null'); return x && Date.now() - x.at < 2 * DAY ? x : null; } catch (e) { return null; } }
  function set(plan, member) { try { localStorage.setItem(INTENT, JSON.stringify({ plan: plan, member: member, at: Date.now() })); } catch (e) { /* private mode */ } }
  function clear() { try { localStorage.removeItem(INTENT); } catch (e) { /* ignore */ } }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var PRICE = { true: { monthly: '£4.99 a month', yearly: '£39 a year', free: 'a whole month free' }, false: { monthly: '£7.99 a month', yearly: '£59 a year', free: '14 days free' } };

  // Read and tidy the address bar.
  var q = new URLSearchParams(location.search), m = q.get('member'), s0 = q.get('start'), from = q.get('from');
  if (m === 'monthly' || m === 'yearly') set(m, true);
  else if (s0 === 'monthly' || s0 === 'yearly') set(s0, false);
  if (m || s0 || from === 'checkout' || from === 'checkout_cancel') {
    q.delete('member'); q.delete('start'); if (from && from.indexOf('checkout') === 0) { q.delete('from'); q.delete('plan'); }
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) { /* ignore */ }
  }

  // ── Look ──
  var css = '.lgm-wrap{position:fixed;inset:0;z-index:9999;background:rgba(25,30,36,.72);display:flex;align-items:flex-end;justify-content:center;padding:16px;box-sizing:border-box;font-family:Poppins,system-ui,sans-serif}' +
    '.lgm-wrap.full{background:#191e24;align-items:center;overflow:auto}' +
    '.lgm{background:#f6f7f2;color:#191e24;border-radius:24px;max-width:440px;width:100%;padding:26px 22px 20px;box-sizing:border-box;box-shadow:0 20px 60px rgba(0,0,0,.3);max-height:92vh;overflow:auto}' +
    '.lgm .logo{font-weight:700;font-size:22px;letter-spacing:-.03em;margin:0 0 18px;color:#191e24}.lgm .logo span{color:#f3bc45}' +
    '.lgm .eye{font-size:11px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#22684f;margin:0 0 8px}' +
    '.lgm h2{font-size:24px;font-weight:700;letter-spacing:-.04em;line-height:1.2;margin:0 0 8px}.lgm p{margin:0 0 16px;font-size:15px;line-height:1.55;color:#535d52}' +
    '.lgm .deal{background:#fff;border:1px solid #dfe4d8;border-radius:14px;padding:12px 14px;margin:0 0 16px;font-size:14px;color:#191e24}.lgm .deal b{font-weight:700}' +
    '.lgm label{display:block;font-size:14px;font-weight:600;margin:0 0 6px}' +
    '.lgm input[type=email],.lgm input[inputmode=numeric]{width:100%;box-sizing:border-box;min-height:52px;border:1.5px solid #cfd6c8;border-radius:14px;padding:12px 14px;font:500 17px Poppins,system-ui,sans-serif;background:#fff;color:#191e24;margin:0 0 12px}' +
    '.lgm input[inputmode=numeric]{letter-spacing:.3em;font-size:22px;text-align:center}' +
    '.lgm label.agree{display:flex;gap:10px;align-items:flex-start;font-size:13px;font-weight:400;line-height:1.5;color:#535d52;margin:0 0 14px}.lgm .agree input{width:20px;height:20px;margin:2px 0 0;flex:0 0 20px}' +
    '.lgm .err{color:#a23b2a;font-size:14px;margin:-4px 0 12px;min-height:1px}' +
    '.lgm a.b,.lgm button.b{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:52px;box-sizing:border-box;padding:14px 18px;border-radius:14px;font:600 15px Poppins,system-ui,sans-serif;text-decoration:none;cursor:pointer;margin:0 0 10px;border:1.5px solid transparent;text-align:left}' +
    '.lgm button.b.c{justify-content:center;text-align:center}.lgm button.b[disabled]{opacity:.55;cursor:default}' +
    '.lgm .b span:last-child{white-space:nowrap}.lgm .go{background:#22684f;color:#fff}.lgm .dark{background:#fff;color:#191e24;border-color:#191e24}.lgm .amber{background:#f3bc45;color:#191e24}.lgm .plain{background:transparent;color:#191e24;border-color:#cfd6c8}' +
    '.lgm .link{background:none;border:0;color:#535d52;font:500 14px Poppins,system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:10px 0;width:100%;min-height:44px}' +
    '.lgm .spin{width:34px;height:34px;border-radius:50%;border:4px solid #e0e4d9;border-top-color:#22684f;animation:lgmspin 1s linear infinite;margin:6px 0 14px}@keyframes lgmspin{to{transform:rotate(360deg)}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var wrap = null;
  function close() { if (wrap) { wrap.remove(); wrap = null; } }
  function show(html, full) {
    if (!wrap) { wrap = document.createElement('div'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); document.body.appendChild(wrap); }
    wrap.className = 'lgm-wrap' + (full ? ' full' : '');
    wrap.innerHTML = '<div class="lgm">' + html + '</div>';
    var f = wrap.querySelector('input,button,a'); if (f) try { f.focus(); } catch (e) { /* ignore */ }
  }
  var LOGO = '<p class="logo">Let’s Go<span>!</span></p>';

  // ── Sign in (email, then code) ──
  var email = '';
  function hello(it) {
    var mem = !!it.member, p = PRICE[mem];
    return LOGO + '<p class="eye">' + (mem ? 'The Living Room (TLR) members' : 'Welcome') + '</p>' +
      '<h2>' + (mem ? 'Welcome back. Sign in to get your member price.' : 'Welcome to Let’s Go! Let’s get you started.') + '</h2>' +
      '<div class="deal"><b>' + p.free.charAt(0).toUpperCase() + p.free.slice(1) + '</b>, then ' + p[it.plan] + '. Cancel any time.</div>';
  }
  function askEmail(it, msg) {
    show(hello(it) +
      '<p>' + (it.member ? 'Use the email you use for The Living Room. We’ll send you a six-digit code. No password.' : 'Pop in your email and we’ll send you a six-digit code. No password.') + '</p>' +
      '<label for="lgm-email">Email</label><input id="lgm-email" type="email" autocomplete="email" inputmode="email" value="' + esc(email) + '">' +
      '<label class="agree"><input id="lgm-agree" type="checkbox"><span>I agree to <b>Let’s Go!</b> storing my habit, progress and notes so it can run for me. <a href="' + PRIVACY + '" target="_blank" rel="noopener">Privacy</a></span></label>' +
      '<div class="err" id="lgm-err">' + esc(msg || '') + '</div>' +
      '<button class="b go c" type="button" id="lgm-send">Send my code</button>' +
      '<button class="link" type="button" data-x="close">Not now</button>', true);
    var btn = wrap.querySelector('#lgm-send');
    btn.onclick = async function () {
      var e = wrap.querySelector('#lgm-email').value.trim().toLowerCase(), err = wrap.querySelector('#lgm-err');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) { err.textContent = 'Please check your email address.'; return; }
      if (!wrap.querySelector('#lgm-agree').checked) { err.textContent = 'Please tick the box to agree, so the app can save your plan.'; return; }
      email = e; btn.disabled = true; btn.textContent = 'Sending…';
      var r = null; try { r = await sb.functions.invoke('showup-code', { body: { action: 'send', email: e, checkout: true } }); } catch (x) { r = null; }
      var code = await errCode(r);
      if (!code) { askCode(it); return; }
      btn.disabled = false; btn.textContent = 'Send my code';
      err.textContent = code === 'wait' ? 'We’ve just sent a code. Give it 30 seconds, then try again.' : code === 'too_many' ? 'Lots of codes sent this hour. Please try again a bit later.' : code === 'email' ? 'Please check your email address.' : 'We couldn’t send the code just now. Please try again.';
    };
    wire(it);
  }
  function askCode(it, msg) {
    show(hello(it) +
      '<p>We’ve sent a six-digit code to <b style="color:#191e24">' + esc(email) + '</b>. It works for 10 minutes.</p>' +
      '<label for="lgm-code">Your code</label><input id="lgm-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*">' +
      '<div class="err" id="lgm-err">' + esc(msg || '') + '</div>' +
      '<button class="b go c" type="button" id="lgm-verify">Continue</button>' +
      '<button class="link" type="button" data-x="back">Use a different email</button>', true);
    var btn = wrap.querySelector('#lgm-verify'), inp = wrap.querySelector('#lgm-code');
    inp.oninput = function () { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) btn.click(); };
    btn.onclick = async function () {
      if (btn.disabled) return;
      var c = inp.value.replace(/\D/g, ''), err = wrap.querySelector('#lgm-err');
      if (c.length !== 6) { err.textContent = 'The code has six digits.'; return; }
      btn.disabled = true; btn.textContent = 'Checking…';
      var r = null; try { r = await sb.functions.invoke('showup-code', { body: { action: 'verify', email: email, code: c, checkout: true } }); } catch (x) { r = null; }
      var d = r && r.data, code = await errCode(r);
      if (!code && d && d.token_hash) {
        var v = null; try { v = await sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' }); } catch (x) { v = null; }
        if (v && !v.error) { checkout(it.plan, !!it.member); return; }
      }
      btn.disabled = false; btn.textContent = 'Continue';
      err.textContent = code === 'wrong' ? 'That code doesn’t match. Please check it and try again.' : code === 'expired' ? 'That code has run out. Tap “Use a different email” to send a new one.' : code === 'too_many' ? 'Too many tries. Please send a new code.' : 'We couldn’t sign you in just now. Please try again.';
    };
    wire(it);
  }
  // The error word from a function reply (it can come back as data, or inside the error's response).
  async function errCode(r) {
    if (!r) return 'net';
    if (r.data && r.data.error) return r.data.error;
    if (r.error) { try { var j = await r.error.context.json(); return (j && j.error) || 'net'; } catch (x) { return 'net'; } }
    return '';
  }

  // ── Pay ──
  var busy = false;
  async function checkout(plan, member) {
    busy = true;
    show('<div class="spin" aria-hidden="true"></div><h2>' + (member ? 'Checking your Living Room membership' : 'Opening checkout') + '</h2><p>This takes a few seconds.</p>');
    var r = null;
    try { r = await sb.functions.invoke('letsgo-checkout', { body: { plan: plan, member: member } }); } catch (e) { r = null; }
    var d = r && r.data;
    if (d && d.url) { clear(); location.href = d.url; return; }
    if (d && d.member === false) { notMember(plan); return; }
    show('<p class="eye">Let’s Go!</p><h2>Checkout isn’t quite ready</h2><p>We couldn’t open the checkout just now. Nothing has been charged. Please try again in a moment.</p>' +
      '<button class="b go c" type="button" data-x="retry">Try again</button><button class="link" type="button" data-x="close">Close</button>');
    wire({ plan: plan, member: member });
  }
  async function notMember(plan) {
    var s = await sb.auth.getSession(), em = s && s.data && s.data.session && s.data.session.user ? s.data.session.user.email : '';
    show('<p class="eye">The Living Room (TLR) members</p><h2>We couldn’t find a membership for that email</h2>' +
      '<p>' + (em ? '<b style="color:#191e24">' + esc(em) + '</b> isn’t on our Living Room list. ' : '') + 'If you joined The Living Room with a different email, sign in with that one instead.</p>' +
      '<button class="b plain" type="button" data-x="other">Use a different email</button>' +
      '<button class="b go" type="button" data-x="std-monthly"><span>Monthly, 14 days free</span><span>£7.99 / month</span></button>' +
      '<button class="b dark" type="button" data-x="std-yearly"><span>Yearly, 14 days free</span><span>£59 / year</span></button>' +
      '<a class="b amber" href="' + TLR + '" target="_blank" rel="noopener"><span>What’s The Living Room?</span><span aria-hidden="true">↗</span></a>' +
      '<button class="link" type="button" data-x="close">Not now</button>');
    wire({ plan: plan, member: true });
  }
  async function signOutHere() {
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* ignore */ }
    try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); }); localStorage.removeItem('letsgo-v2-access'); } catch (e) { /* ignore */ }
  }
  function wire(it) {
    wrap.querySelectorAll('[data-x]').forEach(function (el) {
      el.onclick = async function () {
        var x = el.getAttribute('data-x');
        if (x === 'close') { clear(); busy = false; close(); }
        else if (x === 'install') { clear(); busy = false; close(); if (window.LGInstall) window.LGInstall.show(); }
        else if (x === 'back') { askEmail(it); }
        else if (x === 'retry') { checkout(it.plan, !!it.member); }
        else if (x === 'std-monthly') { clear(); checkout('monthly', false); }
        else if (x === 'std-yearly') { clear(); checkout('yearly', false); }
        else if (x === 'other') { set(it.plan, true); await signOutHere(); location.reload(); }
      };
    });
  }

  // After Stripe: a short welcome, then straight into the app, already signed in.
  if (from === 'checkout') {
    show(LOGO + '<p class="eye">You’re in</p><h2>Thank you, and welcome to Let’s Go!</h2><p>Your free time has started. Stripe will email your receipt, and we’ll remind you before your first payment.</p><button class="b go c" type="button" data-x="install">Let’s go</button>');
    wire({ plan: 'monthly', member: false });
  }

  // Came from the landing page to pay: signed in already goes straight to checkout, otherwise sign in first.
  async function start() {
    if (busy || wrap) return;
    var it = get(); if (!it) return;
    var s = null; try { s = await sb.auth.getSession(); } catch (e) { s = null; }
    var user = s && s.data && s.data.session ? s.data.session.user : null;
    if (user && !user.is_anonymous && user.email) checkout(it.plan, !!it.member);
    else askEmail(it);
  }
  setTimeout(start, 300);
})();
