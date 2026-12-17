// Sign in, then pay (member.js): from the landing page, people sign in on a branded screen, then go to Stripe.
// Run: python3 -m http.server 8771 --directory letsgo2, then node tests/letsgo2/member-browser.js
const { chromium } = require('playwright');
const OUT = require('os').tmpdir() + '/';
const stub = (signedIn, checkoutReply) => `window.__inv=[];window.__sess=${signedIn ? "{user:{id:'u1',email:'member@example.com',is_anonymous:false}}" : 'null'};
window.supabase={createClient:function(){var ch={on:function(){return ch},subscribe:function(){return ch}};
var q=function(){var o={select:function(){return o},eq:function(){return o},order:function(){return o},limit:function(){return o},gte:function(){return o},in:function(){return o},maybeSingle:function(){return Promise.resolve({data:null})},single:function(){return Promise.resolve({data:null})},upsert:function(){return Promise.resolve({})},insert:function(){return Promise.resolve({})},then:function(r){return Promise.resolve({data:[]}).then(r)}};return o};
return {auth:{getSession:function(){return Promise.resolve({data:{session:window.__sess}})},getUser:function(){return Promise.resolve({data:{user:window.__sess&&window.__sess.user}})},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){window.__sess=null;return Promise.resolve({})},signInAnonymously:function(){return Promise.resolve({data:{}})},
verifyOtp:function(o){window.__inv.push('verifyOtp:'+o.token_hash);window.__sess={user:{id:'u2',email:'new@example.com',is_anonymous:false}};return Promise.resolve({data:{},error:null})}},
from:q,rpc:function(){return Promise.resolve({data:{ok:true,kind:'founder'}})},channel:function(){return ch},
functions:{invoke:function(n,o){window.__inv.push(n+':'+JSON.stringify(o.body));
 if(n==='showup-code'&&o.body.action==='send')return Promise.resolve({data:{ok:true}});
 if(n==='showup-code'&&o.body.action==='verify')return Promise.resolve({data:{token_hash:'th1'}});
 if(n==='letsgo-checkout')return Promise.resolve({data:${JSON.stringify(checkoutReply)}});
 return new Promise(function(){})}}}}};`;
(async () => {
  const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell' });
  const out = []; let fails = 0;
  const run = async (name, url, signedIn, reply, fn) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await ctx.addInitScript(stub(signedIn, reply));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8771/index.html' + url); await p.waitForTimeout(1500);
    let ok = false; try { ok = await fn(p); } catch (e) { errs.push(String(e).slice(0, 200)); }
    if (!ok) fails++;
    out.push((ok ? 'PASS ' : 'FAIL ') + name + (errs.length ? ' errors: ' + errs.join(' | ') : ''));
    await p.screenshot({ path: OUT + 'member-' + name + '.png' }).catch(() => {}); await ctx.close();
  };
  const text = (p) => p.$eval('.lgm', e => e.innerText).catch(() => '');
  const signIn = async (p) => {
    await p.fill('#lgm-email', 'new@example.com'); await p.check('#lgm-agree'); await p.click('#lgm-send'); await p.waitForTimeout(400);
    if (!/sent a six-digit code/.test(await text(p))) return false;
    await p.fill('#lgm-code', '123456'); await p.waitForTimeout(900); return true;
  };
  await run('member-signin-then-pay', '?member=yearly', false, { url: 'http://localhost:8771/index.html?stripe=member', member: true }, async p => {
    const t = await text(p); if (!/Welcome back\. Sign in to get your member price/.test(t) || !/£39 a year/.test(t)) return false;
    await p.screenshot({ path: OUT + 'member-signin-screen.png' });
    if (!(await signIn(p))) return false;
    const inv = await p.evaluate(() => window.__inv.join(' ')).catch(() => '');
    return p.url().includes('stripe=member');
  });
  await run('start-signin-then-pay', '?start=monthly', false, { url: 'http://localhost:8771/index.html?stripe=std', member: false }, async p => {
    const t = await text(p); if (!/Welcome to Let’s Go! Let’s get you started/.test(t) || !/14 days free/.test(t) || !/£7.99 a month/.test(t)) return false;
    if (!(await signIn(p))) return false;
    return p.url().includes('stripe=std');
  });
  await run('needs-agree', '?start=yearly', false, {}, async p => {
    await p.fill('#lgm-email', 'new@example.com'); await p.click('#lgm-send'); await p.waitForTimeout(200);
    return /tick the box/.test(await text(p)) && !(await p.evaluate(() => window.__inv.some(x => x.startsWith('showup-code'))));
  });
  await run('signed-in-member-not-found', '?member=monthly', true, { member: false }, async p => {
    const t = await text(p);
    return /couldn’t find a membership/.test(t) && /£7.99/.test(t) && /What’s The Living Room/.test(t) && /member@example.com/.test(t);
  });
  await run('no-intent-no-screen', '', false, {}, async p => !(await p.$('.lgm')));
  console.log(out.join('\n')); await br.close(); process.exit(fails ? 1 : 0);
})();
