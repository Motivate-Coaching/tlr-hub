// Talk to Buddy (voice.js): the mic fills the Ask Buddy box. Built from buddy-intro-shot.js with a fake speech recogniser.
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
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROME || '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell' });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await ctx.addInitScript(STUB);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const out = [];
  await p.addInitScript(() => { window.webkitSpeechRecognition = function () { const me = this; window.__rec = me; me.start = () => {}; me.stop = () => { setTimeout(() => me.onend && me.onend(), 10); }; }; window.SpeechRecognition = window.webkitSpeechRecognition; });
  await p.goto('http://localhost:8771/index.html'); await p.waitForTimeout(600);
  const seed = async (scr, view) => { await p.evaluate(([scr, view]) => {
    const L = window.LGM, t = L.today(), d = L.addDays, iso = new Date().toISOString();
    const ent = {}; [-9,-8,-6,-5,-3,-2,-1].forEach((k,i) => ent[d(t,k)] = { kind: i===3?'small':'full', at: iso, note: i===4?'Too tired in the mornings again':'' });
    const act = (id, text, rule, e) => ({ id, text, cue: 'make coffee', small: 'Walk round the block', from: d(t,-9), schedules: [{ from: d(t,-9), ...rule }], entries: e||{}, extra: {}, createdAt: iso });
    const s = { v: 3, settings: { view, tz: 'Africa/Johannesburg' }, movedSeen: true, stuSeen: {}, fb: {},
      habit: { id: 'f1', title: 'Get fitter', mode: 'more', towards: 'Running 5k', matters: 'Keep up with my life', deeper: 'Feel strong in my body', sign: 'Stairs without puffing', length: 30, start: d(t,-9), status: 'active', pauses: [], later: [], feel: [], gives: [], extra: {}, actions: [act('run','Go for a run',{type:'days',days:[0,1,2,3,4,5,6]}, ent)], tasks: [] },
      archive: [], screen: scr };
    localStorage.setItem('letsgo-v2-state', JSON.stringify(s)); }, [scr, view]); await p.reload(); await p.waitForTimeout(900); };
  // 1. note -> tip on Today
  await seed('tracker', 'full');
  for (const v of ['full', 'focus']) { await seed('tracker', v); await p.screenshot({ path: OUT + 'buddy-intro-' + v + '.png' }); out.push(v + ' intro: ' + !!(await p.$('.buddyhello'))); }
  await p.click('[data-stu="hello"]'); await p.waitForTimeout(700);
const r = await p.evaluate(async () => {
  const mic = document.querySelector('.askstu .chatbox .lg-mic'); if (!mic) return 'no mic';
  mic.click(); await new Promise(r => setTimeout(r, 300));
  const on = mic.classList.contains('on');
  window.__rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'I keep skipping my walk when work gets busy' }], { isFinal: true })] });
  mic.click(); await new Promise(r => setTimeout(r, 200));
  return JSON.stringify({ on, val: document.getElementById('stumsg').value, off: !mic.classList.contains('on'), note: document.querySelector('.lg-mic-note').textContent });
});
console.log('VOICE', r);
await p.screenshot({ path: '/tmp/voice.png' });
  out.push('after hello, entry on Today: ' + await p.evaluate(() => !!JSON.parse(localStorage.getItem('letsgo-v2-state')).buddyMet));
  console.log(out.join('\n')); await br.close();
})();
