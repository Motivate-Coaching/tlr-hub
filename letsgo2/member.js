/* Let's Go! member price (Stu, 16 Dec 2026).
   The landing page's "The Living Room (TLR) members" buttons open the app with ?member=monthly or ?member=yearly.
   This file remembers that choice, lets the normal email-code sign-in happen, then asks the server (letsgo-checkout)
   to check the email against The Living Room and open Stripe at the member price with the free month.
   Not a member: a friendly card with the standard price, a link to find out about TLR, or another email.
   Kept apart from app.js on purpose: it only acts when a member price was asked for. */
(function () {
  'use strict';
  var URL_ = 'https://ycxmhilwaixfwiedkkzj.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InljeG1oaWx3YWl4ZndpZWRra3pqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5ODY1MjUsImV4cCI6MjEwODU2MjUyNX0.XRe4jBt4RYwwnAxwnSmVVGf_DtEiHn7yasgk6Rfb3tU';
  var INTENT = 'letsgo-member-intent', DAY = 864e5;
  var TLR = 'https://the-living-room.com/?from=letsgo';
  var sb = null;
  try { sb = window.supabase.createClient(URL_, ANON, { auth: { autoRefreshToken: false, detectSessionInUrl: false } }); } catch (e) { return; }

  function get() { try { var x = JSON.parse(localStorage.getItem(INTENT) || 'null'); return x && Date.now() - x.at < 2 * DAY ? x : null; } catch (e) { return null; } }
  function set(plan) { try { localStorage.setItem(INTENT, JSON.stringify({ plan: plan, at: Date.now() })); } catch (e) { /* private mode */ } }
  function clear() { try { localStorage.removeItem(INTENT); } catch (e) { /* ignore */ } }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Read and tidy the address bar.
  var q = new URLSearchParams(location.search), m = q.get('member'), from = q.get('from');
  if (m === 'monthly' || m === 'yearly') set(m);
  if (m || from === 'checkout' || from === 'checkout_cancel') {
    q.delete('member'); if (from && from.indexOf('checkout') === 0) { q.delete('from'); q.delete('plan'); }
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) { /* ignore */ }
  }

  // ── Look ──
  var css = '.lgm-wrap{position:fixed;inset:0;z-index:9999;background:rgba(25,30,36,.72);display:flex;align-items:flex-end;justify-content:center;padding:16px;box-sizing:border-box;font-family:Poppins,system-ui,sans-serif}' +
    '.lgm{background:#f6f7f2;color:#191e24;border-radius:24px;max-width:440px;width:100%;padding:26px 22px 20px;box-sizing:border-box;box-shadow:0 20px 60px rgba(0,0,0,.3);max-height:92vh;overflow:auto}' +
    '.lgm .eye{font-size:11px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#22684f;margin:0 0 8px}' +
    '.lgm h2{font-size:22px;font-weight:700;letter-spacing:-.04em;line-height:1.2;margin:0 0 8px}.lgm p{margin:0 0 16px;font-size:15px;line-height:1.55;color:#535d52}' +
    '.lgm a.b,.lgm button.b{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:52px;box-sizing:border-box;padding:14px 18px;border-radius:14px;font:600 15px Poppins,system-ui,sans-serif;text-decoration:none;cursor:pointer;margin:0 0 10px;border:1.5px solid transparent;text-align:left}' +
    '.lgm .b span:last-child{white-space:nowrap}.lgm .go{background:#22684f;color:#fff}.lgm .dark{background:#fff;color:#191e24;border-color:#191e24}.lgm .amber{background:#f3bc45;color:#191e24}.lgm .plain{background:transparent;color:#191e24;border-color:#cfd6c8}' +
    '.lgm .link{background:none;border:0;color:#535d52;font:500 14px Poppins,system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:10px 0;width:100%;min-height:44px}' +
    '.lgm .spin{width:34px;height:34px;border-radius:50%;border:4px solid #e0e4d9;border-top-color:#22684f;animation:lgmspin 1s linear infinite;margin:6px 0 14px}@keyframes lgmspin{to{transform:rotate(360deg)}}' +
    '.lgm-bar{position:fixed;left:12px;right:12px;bottom:12px;z-index:9998;background:#191e24;color:#f6f7f2;border-radius:16px;padding:12px 14px;display:flex;gap:12px;align-items:center;font:500 14px/1.4 Poppins,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}' +
    '.lgm-bar b{color:#f3bc45}.lgm-bar button{margin-left:auto;background:none;border:0;color:#a9b0a8;font:500 13px Poppins,system-ui,sans-serif;cursor:pointer;min-height:44px;padding:0 4px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var wrap = null, bar = null;
  function close() { if (wrap) { wrap.remove(); wrap = null; } }
  function show(html) {
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'lgm-wrap'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); document.body.appendChild(wrap); }
    wrap.innerHTML = '<div class="lgm">' + html + '</div>';
    var f = wrap.querySelector('button,a'); if (f) try { f.focus(); } catch (e) { /* ignore */ }
  }
  function hint(on) {
    if (on && !bar) {
      bar = document.createElement('div'); bar.className = 'lgm-bar';
      bar.innerHTML = '<span>Sign in with the email you use for <b>The Living Room</b> to get the member price.</span><button type="button">Not now</button>';
      bar.querySelector('button').onclick = function () { clear(); hint(false); };
      document.body.appendChild(bar);
    } else if (!on && bar) { bar.remove(); bar = null; }
  }

  var busy = false;
  async function checkout(plan, member) {
    busy = true; hint(false);
    show('<div class="spin" aria-hidden="true"></div><h2>' + (member ? 'Checking your Living Room membership' : 'Opening checkout') + '</h2><p>This takes a few seconds.</p>');
    var r = null;
    try { r = await sb.functions.invoke('letsgo-checkout', { body: { plan: plan, member: member } }); } catch (e) { r = null; }
    var d = r && r.data;
    if (d && d.url) { clear(); location.href = d.url; return; }
    if (d && d.member === false) { notMember(plan); return; }
    show('<p class="eye">The Living Room (TLR) members</p><h2>Member pricing isn’t quite ready</h2><p>We couldn’t open the member checkout just now. Nothing has been charged, and you can carry on using Let’s Go! as normal. Please try again later.</p>' +
      '<button class="b go" type="button" data-x="retry">Try again</button><button class="link" type="button" data-x="close">Close</button>');
    wire(plan);
  }
  async function notMember(plan) {
    var s = await sb.auth.getSession(), email = s && s.data && s.data.session && s.data.session.user ? s.data.session.user.email : '';
    show('<p class="eye">The Living Room (TLR) members</p><h2>We couldn’t find a membership for that email</h2>' +
      '<p>' + (email ? '<b style="color:#191e24">' + esc(email) + '</b> isn’t on our Living Room list. ' : '') + 'If you joined The Living Room with a different email, sign in with that one instead.</p>' +
      '<button class="b plain" type="button" data-x="other">Use a different email</button>' +
      '<button class="b go" type="button" data-x="std-monthly"><span>Monthly, 14 days free</span><span>£7.99 / month</span></button>' +
      '<button class="b dark" type="button" data-x="std-yearly"><span>Yearly, 14 days free</span><span>£59 / year</span></button>' +
      '<a class="b amber" href="' + TLR + '" target="_blank" rel="noopener"><span>What’s The Living Room?</span><span aria-hidden="true">↗</span></a>' +
      '<button class="link" type="button" data-x="close">Not now</button>');
    wire(plan);
  }
  function wire(plan) {
    wrap.querySelectorAll('[data-x]').forEach(function (el) {
      el.onclick = async function () {
        var x = el.getAttribute('data-x');
        if (x === 'close') { clear(); busy = false; close(); }
        else if (x === 'retry') { checkout(plan, true); }
        else if (x === 'std-monthly') { clear(); checkout('monthly', false); }
        else if (x === 'std-yearly') { clear(); checkout('yearly', false); }
        else if (x === 'other') {
          // Keep the member choice, sign out everywhere on this phone, and start again at sign-in.
          try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* ignore */ }
          try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); }); localStorage.removeItem('letsgo-v2-access'); } catch (e) { /* ignore */ }
          location.reload();
        }
      };
    });
  }

  // After Stripe: a short welcome, then straight into the app.
  if (from === 'checkout') {
    show('<p class="eye">You’re in</p><h2>Thank you, and welcome to Let’s Go!</h2><p>Your free time has started. Stripe will email your receipt, and we’ll remind you before your first payment.</p><button class="b go" type="button" data-x="close">Let’s go</button>');
    wire('monthly');
  }

  // Wait for a real (email) sign-in, then go.
  async function tick() {
    if (busy || wrap) return;
    var it = get(); if (!it) { hint(false); return; }
    var s = null; try { s = await sb.auth.getSession(); } catch (e) { s = null; }
    var user = s && s.data && s.data.session ? s.data.session.user : null;
    if (!user || user.is_anonymous || !user.email) { hint(true); return; }
    checkout(it.plan, true);
  }
  setTimeout(tick, 1200);
  setInterval(tick, 2000);
})();
