const { chromium } = require('playwright');
const OUT = require('os').tmpdir() + '/'; // run from repo: python3 -m http.server 8771 --directory letsgo2
const STUB = `window.__calls=[];window.supabase={createClient:function(){var ch={on:function(){return ch},subscribe:function(){return ch}};var q=function(){var o={select:function(){return o},eq:function(){return o},order:function(){return o},limit:function(){return o},gte:function(){return o},in:function(){return o},maybeSingle:function(){return Promise.resolve({data:null})},single:function(){return Promise.resolve({data:null})},upsert:function(){return Promise.resolve({})},insert:function(){return Promise.resolve({})},then:function(r){return Promise.resolve({data:[]}).then(r)}};return o};return {auth:{getSession:function(){return Promise.resolve({data:{session:{user:{id:'u1',email:'tester@example.com',user_metadata:{}}}}})},updateUser:function(){return Promise.resolve({data:{},error:null})},getUser:function(){return Promise.resolve({data:{user:null}})},onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}}},signInAnonymously:function(){return Promise.resolve({data:{user:{id:'g1',is_anonymous:true},session:{}}})}},from:q,rpc:function(n){return Promise.resolve({data:n==='lg_my_access'?{ok:true,kind:'tester'}:null})},channel:function(){return ch},
functions:{invoke:function(n,o){var b=o&&o.body||{};window.__calls.push(n+':'+(b.kind||''));
 if(n==='letsgo-buddy'){var k=b.kind;
  if(k==='note')return Promise.resolve({data:{at_risk:false,suggest:true,line:'You wrote “too tired in the mornings again”. Would it help to try it after lunch?',change:{type:'cue',value:'After I finish my lunch'}}});
  if(k==='struggle')return Promise.resolve({data:{at_risk:false,line:'Work has been mad, and that’s fair. A smaller version still counts.',today:'Walk round the block in your trainers.'}});
  if(k==='weekly')return Promise.resolve({data:{at_risk:false,line:'You showed up twice in full and once smaller, and came back after a gap. Evenings seem to suit you.',try:'Try one evening run next week.'}});
  if(k==='reflect')return Promise.resolve({data:{at_risk:false,draft:'Mornings were tough for me. Evenings felt easier, and I ran 3k without stopping.'}});
  if(k==='chat'){var last=b.messages[b.messages.length-1].text;if(/better off without me/.test(last))return Promise.resolve({data:{crisis:true,blocked:'crisis'}});if(/knee/.test(last))return Promise.resolve({data:{blocked:'sensitive'}});return Promise.resolve({data:{reply:'Tie it to something you already do, like your first cup of tea. Which part of your day gets away from you first?',takeaway:'Pick a time for your run and note it down.',last:false,left:9}})}
 }
 if(n==='letsgo-check'){var res=b.items.map(function(i){if(/get fit/i.test(i.answer))return {id:i.id,fits:true,corrected:'',sharpen:{question:'“Get fit” is a big one. What would a first step look like?',options:['Walk 10 minutes after dinner','Do 5 squats after brushing my teeth']}};return {id:i.id,fits:true,corrected:''}});return Promise.resolve({data:{at_risk:false,results:res}})}
 return new Promise(function(){})}}};}};`;
// Talk to a real person: answering "Are you part of The Living Room?" must keep the options on screen (bug, Stu 18 Dec 2026).
// Run: python3 -m http.server 8771 --directory letsgo2, then node tests/letsgo2/support-member-browser.js
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await ctx.addInitScript(STUB);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8771/index.html'); await p.waitForTimeout(600);
  let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  const seed = async (view) => { await p.evaluate((view) => { const L = window.LGM, t = L.today(), d = L.addDays, iso = new Date().toISOString();
    const s = { v: 3, settings: { view }, movedSeen: true, stuSeen: {}, fb: {}, buddyMet: true,
      habit: { id: 'f1', title: 'Get fitter', mode: 'more', towards: 'Running', matters: 'Feel strong', length: 30, start: d(t,-3), status: 'active', pauses: [], later: [], feel: [], gives: [], extra: {}, actions: [{ id:'run', text:'Run', from:d(t,-3), schedules:[{from:d(t,-3),type:'days',days:[0,1,2,3,4,5,6]}], entries:{}, extra:{}, createdAt: iso }], tasks: [] }, archive: [], screen: 'tracker' };
    localStorage.setItem('letsgo-v2-state', JSON.stringify(s)); }, view); await p.reload(); await p.waitForTimeout(800); await p.click('[data-tab="slipped"]'); await p.waitForTimeout(300); };
  const inView = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 60; }, sel);
  for (const view of ['full', 'focus']) for (const where of ['support', 'struggle']) for (const ans of ['no', 'yes']) {
    await seed(view);
    if (where === 'struggle') { await p.click('[data-struggle="life"]'); await p.waitForTimeout(300); }
    await p.click('.human-support summary'); await p.waitForTimeout(200);
    await p.locator('[data-act="tlrmember"][data-v="' + ans + '"]').scrollIntoViewIfNeeded(); await p.click('[data-act="tlrmember"][data-v="' + ans + '"]'); await p.waitForTimeout(900);
    const tag = view + '/' + where + '/' + ans + ': ';
    ok(await p.evaluate(() => document.querySelector('.human-support').open), tag + 'section stays open');
    ok(await inView('.supportcard [data-act="booster"]') || await inView('.supportopt summary'), tag + 'booster option visible without scrolling');
    ok(await p.$$eval('.supportcard [data-act="tlrjoin"], .supportcard [data-act="tlrbridge"]', e => e.length) === (ans === 'no' ? 1 : 0) && !!(await p.$('.supportcard [data-act="booster"]')), tag + (ans === 'no' ? 'booster and Join shown' : 'member booster only'));
    ok(where === 'support' || await p.$('[data-struggle-back]'), tag + 'still on the same screen');
    if (view === 'full' && where === 'support' && ans === 'no') await p.screenshot({ path: require('os').tmpdir() + '/support-notyet.png' });
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})();
