/* Let's Go! Talk to Buddy (Stu, 20 Dec 2026).
   Adds a microphone button to the Ask Buddy chat, so people can say their message instead of typing it.
   Uses the phone's own speech-to-text (Web Speech API: Chrome and Edge on Android and computers, Safari on iPhone).
   Their words land in the message box first, so they can check or change them before tapping Send.
   Where the browser can't do it (for example Firefox, or some in-app browsers), no button shows and typing works as before.
   Kept apart from app.js on purpose. */
(function () {
  'use strict';
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;

  var css = '.chatbox .lg-mic{flex:0 0 auto;width:52px;height:52px;min-height:52px;border-radius:16px;border:1.5px solid #22684f;background:#fff;color:#22684f;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;margin:0;align-self:flex-end;transition:background .15s,color .15s}' +
    '.chatbox .lg-mic svg{width:24px;height:24px}' +
    '.chatbox .lg-mic.on{background:#f3bc45;border-color:#f3bc45;color:#191e24;animation:lgmic 1.4s ease-in-out infinite}' +
    '@keyframes lgmic{0%,100%{box-shadow:0 0 0 0 rgba(243,188,69,.55)}50%{box-shadow:0 0 0 9px rgba(243,188,69,0)}}' +
    '@media (prefers-reduced-motion:reduce){.chatbox .lg-mic.on{animation:none}}' +
    '.lg-mic-note{font-size:13px;line-height:1.4;color:#535d52;margin:6px 2px 0;min-height:0}' +
    '.lg-mic-note.on{color:#22684f;font-weight:600}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

  var rec = null, listening = false, base = '', box = null, btn = null, note = null;

  function setNote(t, on) { if (note) { note.textContent = t || ''; note.className = 'lg-mic-note' + (on ? ' on' : ''); } }
  function setBtn(on) {
    if (!btn) return;
    btn.classList.toggle('on', on);
    btn.innerHTML = on ? STOP : MIC;
    btn.setAttribute('aria-label', on ? 'Stop listening' : 'Talk to Buddy');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function put(text) {
    if (!box) return;
    box.value = (base ? base.replace(/\s+$/, '') + ' ' : '') + text.replace(/^\s+/, '');
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function stop() { listening = false; try { rec && rec.stop(); } catch (e) { /* ignore */ } setBtn(false); }
  function start() {
    if (!box) return;
    base = box.value;
    rec = new SR();
    rec.lang = (navigator.language && /^en/i.test(navigator.language)) ? navigator.language : 'en-GB';
    rec.interimResults = true;
    rec.continuous = true;
    var finalText = '';
    rec.onresult = function (ev) {
      var interim = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalText += (finalText ? ' ' : '') + t.trim(); else interim += t;
      }
      put((finalText + (interim ? ' ' + interim : '')).trim());
    };
    rec.onerror = function (ev) {
      var e = ev && ev.error;
      if (e === 'not-allowed' || e === 'service-not-allowed') setNote('To talk to Buddy, allow the microphone for this app in your phone’s settings. You can always type instead.');
      else if (e === 'no-speech') setNote('I didn’t catch anything. Tap the mic and try again.');
      else if (e !== 'aborted') setNote('Talking isn’t working just now. You can type instead.');
      stop();
    };
    rec.onend = function () {
      if (listening) { listening = false; setBtn(false); }
      if (box && box.value.trim() && !(note && /allow|catch|working/.test(note.textContent))) setNote('Check your words, then tap Send.');
      else if (note && /Listening/.test(note.textContent)) setNote('');
    };
    try { rec.start(); listening = true; setBtn(true); setNote('Listening… tap the square to stop.', true); }
    catch (e) { setNote('Talking isn’t working just now. You can type instead.'); stop(); }
  }

  function attach() {
    var cb = document.querySelector('.askstu .chatbox');
    if (!cb || cb.querySelector('.lg-mic')) return;
    box = cb.querySelector('textarea');
    if (!box) return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'lg-mic';
    setBtn(false);
    btn.onclick = function () { if (listening) stop(); else start(); };
    var send = cb.querySelector('[data-stu="send"]');
    cb.insertBefore(btn, send || null);
    note = document.createElement('p'); note.className = 'lg-mic-note'; note.setAttribute('aria-live', 'polite');
    cb.parentNode.insertBefore(note, cb.nextSibling);
    box.setAttribute('placeholder', 'Type, or tap the mic to talk');
    // Sending stops the mic.
    if (send) send.addEventListener('click', function () { if (listening) stop(); setNote(''); }, true);
  }
  // The app redraws screens, so look for the chat box whenever the page changes.
  new MutationObserver(function () {
    if (listening && !document.body.contains(btn)) stop();
    attach();
  }).observe(document.body, { childList: true, subtree: true });
  attach();
})();
