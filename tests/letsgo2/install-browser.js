// Let's Go! install steps (18 Dec 2026). Run from the repo root with a server on 8771 serving letsgo2:
//   python3 -m http.server 8771 --directory letsgo2
const { chromium } = require('playwright');
const EXE = process.env.PW_CHROME || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const UAS = {
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  'ios-inapp': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0',
  android: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  'android-inapp': 'Mozilla/5.0 (Linux; Android 14; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36',
  computer: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
};
const WANT = { ios: 'Add to Home Screen', 'ios-inapp': 'Open this in Safari', android: 'Install app', 'android-inapp': 'Open this in Chrome', computer: 'your computer' };
(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  let fails = 0;
  for (const d of Object.keys(UAS)) {
    const ctx = await b.newContext({ userAgent: UAS[d], viewport: d === 'computer' ? { width: 1280, height: 800 } : { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await p.goto('http://localhost:8771/install/');
    await p.waitForSelector('.lgi');
    const t = await p.textContent('.lgi');
    const ok = t.includes(WANT[d]) && t.includes('Coming to the App Store and Google Play') && (await p.evaluate(() => LGInstall.device())) === d;
    console.log((ok ? 'PASS ' : 'FAIL ') + 'install page ' + d); if (!ok) fails++;
    await p.screenshot({ path: '/tmp/install-' + d + '.png' });
    await ctx.close();
  }
  // After checkout: Let's go opens the install step.
  const ctx = await b.newContext({ userAgent: UAS.android, viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await p.addInitScript(() => { window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, functions: { invoke: async () => ({}) }, from: () => ({}) }) }; });
  await p.goto('http://localhost:8771/?from=checkout&plan=monthly');
  await p.waitForSelector('.lgm [data-x="install"]', { timeout: 8000 });
  await p.click('.lgm [data-x="install"]');
  await p.waitForSelector('.lgi', { timeout: 4000 });
  const t = await p.textContent('.lgi');
  const ok = t.includes('Put Let’s Go! on your phone');
  console.log((ok ? 'PASS ' : 'FAIL ') + 'after checkout shows install'); if (!ok) fails++;
  await p.screenshot({ path: '/tmp/install-aftercheckout.png' });
  // Signing up any other way (invite link, the app's own email code): the install step shows once, right away.
  for (const [name, user, want] of [['signed-in user', { email: 'a@b.co', is_anonymous: false }, true], ['guest (AI ideas)', { is_anonymous: true }, false]]) {
    const c2 = await b.newContext({ userAgent: UAS.ios, viewport: { width: 390, height: 844 } });
    const q = await c2.newPage();
    await q.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await q.addInitScript((u) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('sb-test-auth-token', JSON.stringify({ access_token: 'x', user: u })); } }, user);
    await q.goto('http://localhost:8771/');
    const got = await q.waitForSelector('.lgi', { timeout: 5000 }).then(() => true).catch(() => false);
    let ok = got === want;
    if (want && ok) { await q.screenshot({ path: '/tmp/install-signup.png' }); await q.click('.lgi [data-i="later"]'); await q.reload(); ok = !(await q.waitForSelector('.lgi', { timeout: 4000 }).then(() => true).catch(() => false)); }
    console.log((ok ? 'PASS ' : 'FAIL ') + 'after sign-up, ' + name + (want ? ': shows once' : ': not shown')); if (!ok) fails++;
    await c2.close();
  }
  await b.close();
  process.exit(fails ? 1 : 0);
})();
