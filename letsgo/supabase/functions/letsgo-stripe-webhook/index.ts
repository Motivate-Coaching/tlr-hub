// letsgo-stripe-webhook/index.ts
// Lets anyone who pays for Let's Go! into the app (Stu, 17 Dec 2026).
// Stripe calls this when a checkout finishes or a subscription changes. A Let's Go! subscription adds the payer's
// email to lg_invites (kind 'paid'; founders and testers keep their kind) with the subscription id, plan and status.
// lg_my_access() lets a paid person in while the status is trialing, active or past_due.
// Only Let's Go! subscriptions count (product metadata product_type = letsgo_subscription), never TLR or coaching ones.
// Secrets in Supabase: STRIPE_WEBHOOK_SECRET (the endpoint's signing secret) and STRIPE_SECRET_KEY. Never in this file.
// Deploy with verify_jwt false: Stripe doesn't send a Supabase token, so the Stripe signature is the check.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const WH_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET') || ''
const STRIPE_KEY = Deno.env.get('STRIPE_SECRET_KEY') || ''
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const LETSGO_PRODUCT = 'prod_VoveZCLTTbLf3H'

const enc = new TextEncoder()
function hex(buf: ArrayBuffer) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('') }
function same(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0 }

// Stripe's signature: t=<time>,v1=<hmac of "time.body">. Reject anything older than 5 minutes.
async function verified(body: string, header: string) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = Number(parts.t)
  const sigs = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false
  const key = await crypto.subtle.importKey('raw', enc.encode(WH_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = hex(await crypto.subtle.sign('HMAC', key, enc.encode(t + '.' + body)))
  return sigs.some((s) => same(s, mac))
}

async function stripe(path: string) {
  const r = await fetch('https://api.stripe.com/v1/' + path, { headers: { Authorization: 'Bearer ' + STRIPE_KEY } })
  if (!r.ok) throw new Error('stripe ' + path + ' ' + r.status)
  return r.json()
}

function isLetsGo(sub: any) { return (sub?.items?.data || []).some((it: any) => it.price?.product === LETSGO_PRODUCT) }
function planOf(sub: any) { const it = (sub?.items?.data || [])[0]; return it?.price?.lookup_key || sub?.metadata?.plan || null }

async function record(email: string, sub: any) {
  email = email.toLowerCase().trim()
  const { data: have } = await db.from('lg_invites').select('email, kind').eq('email', email).maybeSingle()
  const fields = { stripe_customer: sub.customer, stripe_subscription: sub.id, plan: planOf(sub), status: sub.status, updated_at: new Date().toISOString() }
  if (have) await db.from('lg_invites').update(fields).eq('email', email)
  else await db.from('lg_invites').insert({ email, kind: 'paid', ...fields })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  if (!WH_SECRET || !STRIPE_KEY) return new Response('not ready', { status: 503 })
  const body = await req.text()
  if (!(await verified(body, req.headers.get('stripe-signature') || ''))) return new Response('bad signature', { status: 400 })
  const ev = JSON.parse(body)
  try {
    if (ev.type === 'checkout.session.completed' && ev.data.object.mode === 'subscription') {
      const s = ev.data.object
      const sub = await stripe('subscriptions/' + s.subscription)
      const email = s.customer_details?.email || s.customer_email
      if (isLetsGo(sub) && email) await record(email, sub)
    } else if (ev.type === 'customer.subscription.updated' || ev.type === 'customer.subscription.deleted') {
      const sub = ev.data.object
      if (isLetsGo(sub)) {
        await db.from('lg_invites').update({ status: sub.status, plan: planOf(sub), updated_at: new Date().toISOString() }).eq('stripe_subscription', sub.id)
      }
    }
  } catch (e) {
    console.error(String(e))
    return new Response('error', { status: 500 }) // Stripe retries
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } })
})
