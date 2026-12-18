/* Let's Go! "Put it on your phone" (Stu, 18 Dec 2026).
   People expect an app store, so installing has to be obvious and smooth:
   - shows only the steps for the device in their hand (iPhone, Android, computer)
   - a real one-tap Install button where the browser allows it (Android Chrome, Chrome and Edge on a computer)
   - spots in-app browsers (WhatsApp, Instagram, Facebook and similar), which can't install, and says how to get out
   - never asks once the app is running from the home screen icon
   Used after checkout (member.js), on the install page (install/), and anywhere that calls LGInstall.show().
   Kept apart from app.js on purpose. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var APP = 'https://letsgo.motivate-coaching.com/';
  var PAGE = APP + 'install/';
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; refresh(); });
  window.addEventListener('appinstalled', function () { deferred = null; try { localStorage.setItem('letsgo-installed', '1'); } catch (x) { /* ignore */ } done(); });

  function installed() {
    try { if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) return true; } catch (x) { /* ignore */ }
    return false;
  }
  function device() {
    var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    // In-app browsers can't add to the home screen.
    var inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|LinkedInApp|Snapchat|TikTok|musical_ly|Twitter|GSA\/|WhatsApp/i.test(ua) || (android && /; wv\)/.test(ua));
    if (ios) return inApp ? 'ios-inapp' : 'ios';
    if (android) return inApp ? 'android-inapp' : 'android';
    return 'computer';
  }
  window.LGInstall = { installed: installed, device: device, show: show, canPrompt: function () { return !!deferred; } };

  // Right after anyone signs up or signs in for the first time on this device (landing page, invite link or the
  // app's own email code), show the install step once, so nobody has to go looking for it (Stu, 18 Dec 2026).
  // Guest sign-ins (used for AI ideas before an email) don't count. Never on the install page itself.
  var SHOWN = 'letsgo-install-shown';
  function seen() { try { return localStorage.getItem(SHOWN) === '1'; } catch (x) { return true; } }
  function markSeen() { try { localStorage.setItem(SHOWN, '1'); } catch (x) { /* ignore */ } }
  function signedIn() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!/^sb-.*-auth-token$/.test(k)) continue;
        var t = JSON.parse(localStorage.getItem(k) || 'null'), u = t && (t.user || (t.currentSession && t.currentSession.user));
        if (u && u.email && !u.is_anonymous) return true;
      }
    } catch (x) { /* ignore */ }
    return false;
  }
  function busyScreen() { return !!document.querySelector('.lgm-wrap, .lgi-wrap'); }
  if (!/\/install\/?$/.test(location.pathname)) {
    var timer = setInterval(function () {
      if (installed() || seen()) { clearInterval(timer); return; }
      if (signedIn() && !busyScreen()) { clearInterval(timer); show({ once: true }); }
    }, 1500);
  }

  var css = '.lgi-wrap{position:fixed;inset:0;z-index:10000;background:#191e24;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;overflow:auto;font-family:Poppins,system-ui,sans-serif}' +
    '.lgi-wrap.inline{position:static;background:none;padding:0;display:block}' +
    '.lgi{background:#f6f7f2;color:#191e24;border-radius:24px;max-width:440px;width:100%;padding:24px 22px 18px;box-sizing:border-box;margin:auto}' +
    '.lgi .logo{font-weight:700;font-size:22px;letter-spacing:-.03em;margin:0 0 14px;color:#191e24}.lgi .logo span{color:#f3bc45}' +
    '.lgi .eye{font-size:11px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#22684f;margin:0 0 6px}' +
    '.lgi h2{font-size:24px;font-weight:700;letter-spacing:-.04em;line-height:1.2;margin:0 0 8px}.lgi p{margin:0 0 14px;font-size:15px;line-height:1.55;color:#535d52}' +
    '.lgi .store{background:#fff;border:1px solid #dfe4d8;border-radius:14px;padding:10px 14px;font-size:13px;line-height:1.5;color:#535d52;margin:0 0 16px}.lgi .store b{color:#191e24}' +
    '.lgi ol{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:10px}' +
    '.lgi li{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #dfe4d8;border-radius:14px;padding:12px 14px;font-size:15px;line-height:1.45}' +
    '.lgi li .n{flex:0 0 30px;height:30px;border-radius:9px;background:#22684f;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:14px}' +
    '.lgi li svg{vertical-align:-5px;margin:0 2px}' +
    '.lgi .b{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;box-sizing:border-box;padding:14px 18px;border-radius:14px;font:600 16px Poppins,system-ui,sans-serif;cursor:pointer;margin:0 0 10px;border:1.5px solid transparent;text-decoration:none}' +
    '.lgi .go{background:#22684f;color:#fff}.lgi .ghost{background:transparent;color:#191e24;border-color:#cfd6c8}' +
    '.lgi .link{background:none;border:0;color:#535d52;font:500 14px Poppins,system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:10px 0;width:100%;min-height:44px}' +
    '.lgi .ok{color:#22684f;font-weight:600;font-size:14px;margin:-4px 0 10px;min-height:1px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#007aff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  var DOTS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#191e24" aria-label="Menu"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  var PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#191e24" stroke-width="2" stroke-linecap="round" aria-label="Add"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var MONITOR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#191e24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Install"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 7v6M9 10l3 3 3-3"/></svg>';
  var STORE = '<div class="store"><b>Coming to the App Store and Google Play.</b> For now, add it straight from your browser. It takes 30 seconds and works just like any other app, reminders included.</div>';

  function steps(list) { return '<ol>' + list.map(function (s, i) { return '<li><span class="n">' + (i + 1) + '</span><span>' + s + '</span></li>'; }).join('') + '</ol>'; }

  // The brand always shows with its amber exclamation mark.
  function body(d) { return raw(d).replace(/Let’s Go!/g, 'Let’s Go<span style="color:#f3bc45">!</span>'); }
  function raw(d) {
    var head = '<p class="logo">Let’s Go<span>!</span></p><p class="eye">One last step</p>';
    if (d === 'ios-inapp' || d === 'android-inapp') {
      var b = d === 'ios-inapp' ? 'Safari' : 'Chrome';
      return head + '<h2>Open this in ' + b + ' first</h2>' +
        '<p>You’re looking at Let’s Go! inside another app, like WhatsApp or Instagram, and it can’t put apps on your phone from here.</p>' + STORE +
        steps(['Tap <b>Copy the link</b> below', 'Open <b>' + b + '</b> and paste it into the address bar', 'Follow the steps there, then sign in with your email']) +
        '<button class="b go" type="button" data-i="copy">Copy the link</button><div class="ok" id="lgi-ok"></div>';
    }
    if (d === 'ios') {
      return head + '<h2>Put Let’s Go! on your iPhone</h2>' + STORE +
        steps(['Tap the Share button ' + SHARE + (/CriOS|FxiOS|EdgiOS/.test(ua) ? ' at the top right of the screen' : ' at the bottom of the screen (or at the top on iPad)'), 'Scroll down and tap <b>Add to Home Screen</b> ' + PLUS, 'Tap <b>Add</b>. Then open Let’s Go! from your home screen']);
    }
    if (d === 'android') {
      return head + '<h2>Put Let’s Go! on your phone</h2>' + STORE +
        (deferred ? '<button class="b go" type="button" data-i="install">Install Let’s Go!</button><p style="font-size:13px;margin:-2px 0 14px">One tap. If nothing happens, follow these steps instead.</p>' : '') +
        steps(['Tap the menu ' + DOTS + ' at the top right of Chrome', 'Tap <b>Add to Home screen</b> or <b>Install app</b>', 'Tap <b>Install</b>. Then open Let’s Go! from your home screen']);
    }
    return head + '<h2>Put Let’s Go! on your computer</h2>' + STORE +
      (deferred ? '<button class="b go" type="button" data-i="install">Install Let’s Go!</button><p style="font-size:13px;margin:-2px 0 14px">One click. It opens in its own window, like a normal program.</p>' : '') +
      steps(['Use <b>Chrome</b> or <b>Edge</b>', 'Click the install icon ' + MONITOR + ' at the right end of the address bar', 'Click <b>Install</b>. Let’s Go! opens in its own window']) +
      '<p style="font-size:13px">On your phone too? Open <b>letsgo.motivate-coaching.com</b> there and you’ll see the steps for your phone.</p>';
  }

  var wrap = null, opts = {};
  function show(o) {
    opts = o || {};
    if (opts.once) markSeen();
    if (installed() && !opts.force) { if (opts.onDone) opts.onDone(); return false; }
    if (!wrap) {
      wrap = document.createElement('div'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Put Let’s Go! on your phone');
      (opts.into || document.body).appendChild(wrap);
    }
    wrap.className = 'lgi-wrap' + (opts.into ? ' inline' : '');
    refresh();
    return true;
  }
  function refresh() {
    if (!wrap) return;
    var d = device();
    wrap.innerHTML = '<div class="lgi">' + body(d) + (opts.into ? '' : '<button class="link" type="button" data-i="later">' + (opts.laterText || 'I’ll do this later') + '</button>') + '</div>';
    wrap.querySelectorAll('[data-i]').forEach(function (el) {
      el.onclick = async function () {
        var x = el.getAttribute('data-i');
        if (x === 'install' && deferred) {
          var p = deferred; deferred = null;
          try { p.prompt(); var r = await p.userChoice; if (r && r.outcome === 'accepted') { done(); return; } } catch (e) { /* fall back to the steps */ }
          refresh();
        } else if (x === 'copy') {
          var link = opts.link || PAGE, ok = wrap.querySelector('#lgi-ok');
          try { await navigator.clipboard.writeText(link); ok.textContent = 'Copied. Now open ' + (d === 'ios-inapp' ? 'Safari' : 'Chrome') + ' and paste it.'; }
          catch (e) { ok.textContent = 'Copy this: ' + link; }
        } else if (x === 'later') { done(); }
      };
    });
  }
  function done() {
    if (wrap && !opts.into) { wrap.remove(); wrap = null; }
    if (opts.onDone) { var f = opts.onDone; opts.onDone = null; f(); }
  }
})();
