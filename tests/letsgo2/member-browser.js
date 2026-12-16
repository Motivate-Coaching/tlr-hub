// Member price flow (member.js): signed out shows the sign-in hint; a member is sent to checkout; a non-member gets choices.
// Run from the repo root: python3 -m http.server 8771 --directory letsgo2, then node tests/letsgo2/member-browser.js
const { chromium } = require('playwright');
const OUT = require('os').tmpdir() + '/';
const stub = (signedIn, reply) => `window.__inv=[];window.supabase={createClient:function(){var ch={on:function(){return ch},subscribe:function(){return ch}};
var q=function(){var o={select:function(){return o},eq:function(){return o},order:function(){return o},limit:function(){return o},gte:function(){return o},in:function(){return o},maybeSingle:function(){return Promise.resolve({data:null})},single:function(){return Promise.resolve({data:null})},upsert:function(){return Promise.resolve({})},insert:function(){return Promise.resolve({})},then:function(r){return Promise.resolve({data:[]}).then(r)}};return o};
var sess=${signedIn ? "{user:{id:'u1',email:'member@example.com',is_anonymous:false}}" : 'null'};
return {auth:{getSession:function(){return Promise.resolve({data:{session:sess}})},getUser:function(){return Promise.resolve({data:{user:sess&&sess.user}})},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return Promise.resolve({})},signInAnonymously:function(){return Promise.resolve({data:{}})}},
from:q,rpc:function(){return Promise.resolve({data:{ok:true,kind:'founder'}})},channel:function(){return ch},
functions:{invoke:function(n,o){window.__inv.push(n+':'+JSON.stringify(o.body));if(n==='letsgo-checkout')return Promise.resolve({data:${JSON.stringify(reply)}});return new Promise(function(){})}}}}};`;
(async () => {
  const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell' });
  const out = []; let fails = 0;
  const run = async (name, signedIn, reply, fn) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await ctx.addInitScript(stub(signedIn, reply));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8771/index.html?member=yearly'); await p.waitForTimeout(3200);
    const ok = await fn(p); if (!ok) fails++;
    out.push((ok ? 'PASS ' : 'FAIL ') + name + (errs.length ? ' errors: ' + errs.join(' | ') : ''));
    await p.screenshot({ path: OUT + 'member-' + name + '.png' }); await ctx.close();
  };
  await run('signed-out-hint', false, {}, async p => (await p.$('.lgm-bar')) && !(await p.evaluate(() => location.search.includes('member'))) && await p.evaluate(() => !!localStorage.getItem('letsgo-member-intent')));
  await run('member-redirects', true, { url: 'http://localhost:8771/index.html?stripe=1', member: true }, async p => {
    const inv = await p.evaluate(() => window.__inv.join(',')).catch(() => '');
    return p.url().includes('stripe=1');
  });
  await run('not-member-card', true, { member: false }, async p => {
    const t = await p.$eval('.lgm', e => e.innerText).catch(() => '');
    return /couldn’t find a membership/.test(t) && /£7.99/.test(t) && /What’s The Living Room/.test(t) && /member@example.com/.test(t);
  });
  await run('not-ready', true, { error: 'not_ready' }, async p => /isn’t quite ready/.test(await p.$eval('.lgm', e => e.innerText).catch(() => '')));
  console.log(out.join('\n')); await br.close(); process.exit(fails ? 1 : 0);
})();
