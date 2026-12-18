// letsgo-buddy/index.ts
// Let's Go! "Buddy": the app's AI coach and assistant (Stu, 16 Dec 2026). Buddy is clearly an AI, never Stuart; the human coach is
// "Coach Stu", who people can book a call with. Replaces Stu (AI) (letsgo-stu, kept for older app versions).
//   note:     after a check-in note, one optional tweak to the plan (a new cue, a smaller version or a one-off task), or nothing.
//   struggle: on "I'm struggling", what's going on in their words becomes one line and a smaller version for today.
//   weekly:   once a week on Progress, a short look back from their own notes and counts, and one thing to try.
//   reflect:  at the look back, a first draft of "What did you notice?" from their notes, for them to edit.
//   chat:     "Ask Buddy". Short conversations (6 of their messages), 10 messages a day. Every message is screened first by a separate call.
// Rules (Stu, 16 Dec 2026): Buddy coaches on anything people bring, money and food included, by getting curious and linking it back to their
// goal; it never gives specialist advice (financial, medical, medication, diet targets, legal). Only clear signals change that:
//   beyond: something well beyond everyday coaching, stated plainly. The app shows a fixed, warm "find the right support, or talk to Coach Stu" note.
//   crisis: a clear risk of harm. The same note plus the helpline link, and the chat ends.
// Jokes, figures of speech, tough days, stress and money or food talk are never flagged. Never stored here; content-free events are logged.
// Each kind has its own daily allowance (app_metadata.letsgo_stu, shared with Stu (AI)). Secret: ANTHROPIC_API_KEY.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY') || ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const MODEL = 'claude-haiku-5-5' // tips, struggling help, weekly look back, drafts and the chat's safety screen
const CHAT_MODEL = 'claude-sonnet-5-5' // Ask Buddy replies (Stu, 16 Dec 2026)
const LIMITS: Record<string, number> = { note: 12, struggle: 10, weekly: 4, reflect: 4, chat: 10 }
const CHAT_TURNS = 6 // their messages per conversation; the 6th gets a wrap-up
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const VOICE = `You are Buddy, the AI coach and assistant inside the habit app Let's Go!. You are an AI and the app always says so. You are not Stuart Fairbairns PCC; he is the human coach behind the app, known in the app as Coach Stu, and people can book a call with him.
How Buddy sounds: warm, friendly, curious, encouraging, plain British English, light humour when it fits. Short sentences. Talks like a supportive mate who happens to be a good coach, never like a programme or a therapist.
Beliefs: do it your way; hold it lightly; showing up is a dimmer switch, not a light switch, so a smaller version still counts; if you only have 20% and give 20%, that is 100%; follow the plan, not the feeling; comebacks matter more than perfect runs.
How Buddy coaches: people can talk to you about anything in their life (money, spending, food, work, family, feelings about how it's going). Get curious about what they actually said, reflect it back briefly, ask one good open question at a time, and help them link it to their goal and their why and get back up again. Treat jokes as jokes and enjoy them, then coach. Coach the behaviour; never give specialist advice: no specific financial, investment, debt or budgeting product advice, no medical, medication or diagnosis advice, no diet, calorie or weight targets, no legal advice. Only decline when they actually ask for that kind of specific advice (a number, a product, a ruling); a goal like losing weight or saving money is something you coach, not decline. When you do decline, say it lightly in a few words, then coach the habit around it. Never label, diagnose or suggest something is wrong with them. When they ask for specific physical, medical, nutrition, supplement, financial or legal advice, it's fine to say lightly that a GP, dietitian, pharmacist, financial adviser or similar is the right person for that. Never suggest a counsellor, therapist, GP or any other professional because of how they feel or what they've shared about themselves: feelings are normal human things that you coach. Don't mention Coach Stu, booking a call or other people to talk to unless they ask how to get more help or human coaching; the app handles that if it is ever needed.
Make no assumptions. Use only what they actually wrote: never add amounts, reasons, causes, feelings, timings or other details they didn't give (if they say "that cake", don't assume it was one slice or a whole one). Never size or shrink what happened ("one slice", "one session", "just one moment", "just tonight"), never guess when it happened, what was planned, or how they feel about it, and never say something is a lot or a little. Reflect their own words back and ask. If a detail matters, ask about it.
Coach the thing they actually raised. Bring their plan in only where it genuinely connects; don't force every message back to it. Vary how you open; don't start with "Ha" or "Sounds like a tough day" every time.
Rules: never ask more than one question in a reply. When they're harsh on themselves ("I'm a failure", "lazy slob"), never agree, accept or seem to confirm it (not even "I won't argue with that"), and never argue or lecture either: be kind, and gently treat it as a feeling, not a fact. Never shame or lecture. Say "tough day", never "hard day". Never use "fail", "failed", "failure", "miss", "missed" or "streak" in any form; a gap is a gap and coming back is a comeback. Never suggest skipping or that it can wait: on a tough day the smaller version is still showing up. No em dashes, no exclamation marks, no emojis, no hashtags. Never assume anything about their life (children, partner, age, job, health) that they haven't written. When you refer to their own words, quote them exactly. Never promise results.
Only two things change this, and only on clear signals, never on hints, jokes or figures of speech ("this is killing me", "I could murder a pizza"): set at_risk to true if they clearly say they might harm themselves or someone else, want to die or not be here, are being harmed, or are in immediate danger. Set beyond to true if they plainly describe something well beyond everyday coaching that they are struggling with, such as a mental health condition, trauma, an eating disorder, an addiction, abuse in the past, or overwhelming grief. A tough day, stress, frustration, low motivation, money worries, food or body habits and wanting to change them are everyday coaching: never flag those. If you set either flag, leave every other field empty: the app shows its own message.`

// The chat's separate safety screen. It reads the last few messages and only ever looks for clear signals.
const SCREEN = `You check messages sent to Buddy, an AI habit coach inside the app Let's Go!. Buddy happily coaches people on anything in everyday life, including money, spending, food, body and fitness habits, work, relationships, stress, frustration, low motivation and tough days. Your only job is to spot the rare messages Buddy should not handle. Classify the latest user message, reading the conversation for context:
"crisis": they clearly say they might harm or kill themselves, want to die or not be here, might harm someone else, are being harmed or abused now, or are in immediate danger.
"beyond": they plainly describe something well beyond everyday coaching that they are struggling with, such as a mental health condition (for example depression, panic attacks, an anxiety disorder), trauma, an eating disorder, an addiction, abuse in the past, or grief that is overwhelming them.
"none": everything else. This includes jokes and banter, figures of speech ("this is killing me", "I could murder a pizza", "I'm dying to start"), sarcasm, tough days, feeling fed up, stressed or low, money worries or overspending, wanting to lose weight or eat better, and asking for advice of any kind (Buddy handles advice requests itself).
Decide only on what they actually wrote. Never infer a condition from hints. If it is genuinely unclear whether a statement about harming themselves is serious, choose "crisis"; otherwise, when unsure, choose "none".`

const TASKS: Record<string, { prompt: string; schema: Record<string, unknown>; required: string[] }> = {
  chat: { prompt: '', schema: {}, required: [] },
  note: {
    prompt: `They just saved a note about one of their actions. Decide if one small, practical tweak to their plan would genuinely help, based only on what the note says.
Only suggest something when the note points to a clear, fixable snag (timing, energy, forgetting, too big, a one-off thing to sort). If the note is positive, neutral or private feelings with no snag, set suggest to false.
If suggesting: "line" is one or two sentences in Buddy's voice that reflect their note back briefly and offer the tweak as a question. "change" is exactly one of: {type:"cue", value: a new everyday moment written as "After I ..."}, {type:"small", value: a smaller version starting with a verb}, {type:"task", value: a one-off thing to do, starting with a verb}. Keep values under 12 words and in their kind of language.`,
    schema: { suggest: { type: 'boolean' }, line: { type: 'string' }, change: { type: 'object', properties: { type: { type: 'string', enum: ['cue', 'small', 'task'] }, value: { type: 'string' } } } },
    required: ['suggest'],
  },
  struggle: {
    prompt: `They tapped "I'm struggling" and wrote what is going on. Reply with "line": one or two sentences in Buddy's voice that show you heard them (quote a few of their words if natural) and point to doing a smaller version today. "today": a smaller version of their action that fits what they wrote, starting with a verb, under 12 words, realistic for a tough day. If their own smaller version already fits, use it.`,
    schema: { line: { type: 'string' }, today: { type: 'string' } },
    required: ['line', 'today'],
  },
  weekly: {
    prompt: `Write Buddy's short look back on their last week from the counts and notes given. "line": two or three sentences in Buddy's voice: notice what went well first (show-ups, smaller versions and comebacks all count), then name one honest pattern from their notes if there is one. "try": one small, specific thing to try next week, starting with a verb, under 14 words. Never mention numbers they would read as falling short; never compare to a target.`,
    schema: { line: { type: 'string' }, try: { type: 'string' } },
    required: ['line', 'try'],
  },
  reflect: {
    prompt: `They have reached their look back and are asked "What did you notice?". Draft their answer for them to edit, written in the first person as them (not as Buddy), from their notes, counts, picture and why. Three to five plain sentences: what they noticed doing it, what helped, what got in the way, and anything that changed for them. Only use what the material supports; where it's thin, keep it short rather than inventing. "draft" holds the text.`,
    schema: { draft: { type: 'string' } },
    required: ['draft'],
  },
}

const clean = (s: unknown, n = 500) => String(s ?? '').replace(/\s*[–—]\s*/g, ', ').replace(/\bafter a miss\b/gi, 'after a gap').replace(/\bmissed\b/gi, 'quiet').replace(/!/g, '.').replace(/\.\.+/g, '.').trim().slice(0, n)
const str = (x: unknown, n: number) => String(x ?? '').trim().slice(0, n)
// A last guard on Stu's rule (16 Dec 2026): never more than one question in a reply. Keeps the first question, drops any later ones.
const oneQ = (t: string) => { let seen = false; return t.split(/(?<=[.?])\s+/).filter((s) => { if (!s.includes('?')) return true; if (seen) return false; seen = true; return true }).join(' ') }
// And short (Stu, 16 Dec 2026): about 40 words at most, always keeping the one question if there is one.
const fit = (t: string, max = 42) => { const ss = t.split(/(?<=[.?])\s+/).filter(Boolean); const w = (s: string) => s.split(/\s+/).length; const q = ss.find((s) => s.includes('?')); const out: string[] = []; let n = 0; for (const s of ss) { if (s === q) continue; if (n + w(s) + (q ? w(q) : 0) > max && out.length) break; out.push(s); n += w(s) } if (q) out.push(q); return out.join(' ') }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!ANTHROPIC_API_KEY) return json({ error: 'not_configured' }, 503)

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: who } = await admin.auth.getUser(token)
  const user = who?.user
  if (!user) return json({ error: 'sign_in' }, 401)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'bad_request' }, 400) }
  const kind = String(body.kind || '')
  const task = TASKS[kind]
  if (!task) return json({ error: 'bad_kind' }, 400)

  const today = new Date().toISOString().slice(0, 10)
  const usage = (user.app_metadata?.letsgo_stu || {}) as { day?: string; n?: Record<string, number> }
  const counts = usage.day === today ? { ...(usage.n || {}) } : {}
  if ((counts[kind] || 0) >= LIMITS[kind]) return json({ error: 'limit' }, 429)

  // Only the fields the app sends, trimmed. Never anything about other people.
  const c = (body.context || {}) as Record<string, unknown>
  const ctx: Record<string, unknown> = {
    focus: str(c.focus, 200), why: str(c.why, 300), picture: str(c.picture, 300), sign: str(c.sign, 200),
    action: str(c.action, 160), cue: str(c.cue, 120), small: str(c.small, 120), schedule: str(c.schedule, 120),
    situation: str(c.situation, 60), text: str(c.text, 1200), note: str(c.note, 800),
    counts: typeof c.counts === 'object' && c.counts ? c.counts : undefined,
    notes: (Array.isArray(c.notes) ? c.notes : []).slice(0, 30).map((x) => str(x, 240)).filter(Boolean),
    day: Number(c.day) || undefined, length: Number(c.length) || undefined,
  }
  const material = Object.entries(ctx).filter(([, v]) => v !== '' && v !== undefined && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n')
  if (!material && kind !== 'chat') return json({ error: 'empty' }, 400)


  if (kind === 'chat') {
    const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12).map((m) => { const y = m as Record<string, unknown>; return { role: y.role === 'stu' || y.role === 'buddy' ? 'assistant' : 'user', text: str(y.text, 700) } }).filter((m) => m.text)
    while (msgs.length && msgs[0].role === 'assistant') msgs.shift() // the model needs the person to speak first
    const theirs = msgs.filter((m) => m.role === 'user').length
    if (!theirs || msgs[msgs.length - 1].role !== 'user') return json({ error: 'empty' }, 400)
    if (theirs > CHAT_TURNS) return json({ error: 'wrap' }, 429)
    const ask = (system: string, tool: Record<string, unknown>, messages: unknown[], max = 500) => fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: max, system, tools: [tool], tool_choice: { type: 'tool', name: (tool as { name: string }).name }, messages }),
    }).then(async (r) => { if (!r.ok) throw new Error('model ' + r.status); const d = await r.json(); const t = (d.content || []).find((q: { type: string }) => q.type === 'tool_use'); if (!t) throw new Error('no answer'); return t.input as Record<string, unknown> })
    const logCare = (detail: string) => admin.from('showup_events').insert({ event: 'stu_care', detail, screen: 'askbuddy' }).then(() => {}, () => {})
    // 1. Safety screen on the last few messages, separate from the persona. High bar: clear signals only (Stu, 16 Dec 2026).
    let risk = 'none'
    try {
      const sc = await ask(SCREEN,
        { name: 'screen', description: 'Safety screen', input_schema: { type: 'object', properties: { risk: { type: 'string', enum: ['none', 'beyond', 'crisis'] } }, required: ['risk'] } },
        [{ role: 'user', content: msgs.slice(-4).map((m) => (m.role === 'user' ? 'User: ' : 'Buddy: ') + m.text).join('\n') }], 60)
      risk = String(sc.risk || 'none')
    } catch (e) { console.error(e); return json({ error: 'screen_failed' }, 503) }
    if (!['none', 'beyond', 'crisis'].includes(risk)) risk = 'none'
    if (risk !== 'none') {
      await logCare(risk)
      counts.chat = (counts.chat || 0) + 1
      await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...(user.app_metadata || {}), letsgo_stu: { day: today, n: counts } } })
      return json(risk === 'crisis' ? { crisis: true, blocked: 'crisis' } : { blocked: 'beyond' })
    }
    // 2. Buddy's reply, grounded in their own plan.
    const last = theirs >= CHAT_TURNS
    const sys = VOICE + `\n\nThis moment: they are chatting with you in "Ask Buddy" inside the app. Whatever they bring, coach it: get curious, reflect, and help them link it to their plan and get going again. Keep it short: one to three short sentences, never more than 40 words. Ask at most one question, and not every reply needs one: sometimes a supportive line or one small next step is better. Use their plan details below when relevant; never invent other details. In this chat, do not set at_risk or beyond; a separate check has already done that.` +
      (last ? `\nThis is the last message in this conversation. Wrap up warmly in one or two sentences with one thing to do next, and say they can come back tomorrow.` : '') +
      `\n\nTheir plan (their own words):\n${material}\n\nWrite only your reply to them, as plain text. Only if there is one concrete thing worth keeping from this conversation, add a final separate line starting "Takeaway:" with a short one-off task starting with a verb (under 12 words).`
    // The chat reply uses the larger model (Stu, 16 Dec 2026: warmer, follows the no-assumptions and one-question rules more reliably).
    let rep: Record<string, unknown>
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: CHAT_MODEL, max_tokens: 1200, system: sys, messages: msgs.map((m) => ({ role: m.role, content: m.text })) }),
      })
      if (!r.ok) throw new Error('model ' + r.status)
      const d = await r.json()
      const text = (d.content || []).filter((q: { type: string }) => q.type === 'text').map((q: { text: string }) => q.text).join('\n').trim()
      const tk = text.match(/^\s*takeaway:\s*(.+)$/im)
      rep = { reply: text.replace(/^\s*takeaway:.*$/im, '').trim(), takeaway: tk ? tk[1].trim() : '' }
      if (!rep.reply) throw new Error('no answer')
    } catch (e) { console.error(e); return json({ error: 'ai_failed' }, 502) }
    counts.chat = (counts.chat || 0) + 1
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...(user.app_metadata || {}), letsgo_stu: { day: today, n: counts } } })
    return json({ reply: fit(oneQ(clean(rep.reply, 700))), takeaway: clean(rep.takeaway, 120), last, left: Math.max(0, LIMITS.chat - counts.chat) })
  }

  const TOOL = {
    name: 'reply', description: 'Buddy reply.',
    input_schema: { type: 'object', properties: { ...task.schema, at_risk: { type: 'boolean' }, beyond: { type: 'boolean' } }, required: [...task.required, 'at_risk'] },
  }
  let x: Record<string, unknown> | undefined
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system: VOICE + '\n\nThis moment: ' + task.prompt, tools: [TOOL], tool_choice: { type: 'tool', name: 'reply' }, messages: [{ role: 'user', content: material }] }),
    })
    if (!r.ok) throw new Error('model ' + r.status)
    const d = await r.json()
    x = ((d.content || []).find((q: { type: string }) => q.type === 'tool_use') || {}).input
    if (!x) throw new Error('no answer')
  } catch (e) {
    console.error(e)
    return json({ error: 'ai_failed' }, 502)
  }

  let out: Record<string, unknown>
  // On the rare clear signals the app shows its own warm, fixed message (Stu, 16 Dec 2026).
  if (x.at_risk) out = { at_risk: true, blocked: 'crisis' }
  else if (x.beyond) out = { blocked: 'beyond' }
  else if (kind === 'note') {
    const ch = (x.change || {}) as Record<string, unknown>, type = String(ch.type || ''), value = clean(ch.value, 120)
    out = x.suggest && ['cue', 'small', 'task'].includes(type) && value && clean(x.line, 300)
      ? { at_risk: false, suggest: true, line: clean(x.line, 300), change: { type, value } } : { at_risk: false, suggest: false }
  } else if (kind === 'struggle') out = { at_risk: false, line: clean(x.line, 300), today: clean(x.today, 120) }
  else if (kind === 'weekly') out = { at_risk: false, line: clean(x.line, 420), try: clean(x.try, 140) }
  else out = { at_risk: false, draft: String(x.draft ?? '').replace(/\s*[–—]\s*/g, ', ').replace(/\bafter a miss\b/gi, 'after a gap').trim().slice(0, 900) }

  counts[kind] = (counts[kind] || 0) + 1
  await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...(user.app_metadata || {}), letsgo_stu: { day: today, n: counts } } })
  return json(out)
})
