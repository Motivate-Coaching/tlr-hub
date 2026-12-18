// letsgo-checkout/index.ts
// Opens a Stripe checkout for Let's Go! for the signed-in person (Stu, 16 Dec 2026).
// Member price (£4.99 a month or £39 a year, a month free) only for members of The Living Room (TLR):
//   a founding member on the invite list (lg_invites kind 'founder'), or anyone whose email has an active
//   Stripe subscription to a TLR membership product. Everyone else gets the standard price and the 14-day trial.
// A founding member already in their free month keeps it: the paid plan starts when that month ends.
// Body: { plan: 'monthly' | 'yearly', member: boolean }. Returns { url } or { member: false } when a member
// price was asked for but the email isn't a member, so the app can offer the other choices.
// Secret: STRIPE_SECRET_KEY (a restricted key) lives in Supabase secrets, never in this file.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const STRIPE_KEY = Deno.env.get('STRIPE_SECRET_KEY') || ''
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP = 'https://letsgo.motivate-coaching.com/'
const PRICES: Record<string, string> = {
  monthly: 'letsgo_monthly', yearly: 'letsgo_yearly',
  member_monthly: 'letsgo_member_monthly', member_yearly: 'letsgo_member_yearly',
}
// The Living Room's membership products in Stripe (founding rate and the earlier membership).
const TLR_PRODUCTS = ['prod_U0tdoKKBbUTs41', 'prod_Tx7sAS8GGfm44w']
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

async function stripe(path: string, params?: URLSearchParams, method = 'GET') {
  const url = 'https://api.stripe.com/v1/' + path + (method === 'GET' && params ? '?' + params : '')
  const r = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + STRIPE_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : params,
  })
  const j = await r.json()
  if (!r.ok) throw new Error('stripe ' + path + ' ' + r.status + ' ' + (j?.error?.message || ''))
  return j
}

// Does this email pay for The Living Room in Stripe right now?
async function paysForTLR(email: string): Promise<boolean> {
  const q = new URLSearchParams({ query: `email:'${email.replace(/'/g, '')}'`, limit: '10' })
  const custs = await stripe('customers/search', q)
  for (const c of custs.data || []) {
    const subs = await stripe('subscriptions', new URLSearchParams({ customer: c.id, status: 'all', limit: '20' }))
    for (const s of subs.data || []) {
      if (!['active', 'trialing', 'past_due'].includes(s.status)) continue
      if ((s.items?.data || []).some((it: any) => TLR_PRODUCTS.includes(it.price?.product))) return true
    }
  }
  return false
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!STRIPE_KEY) return json({ error: 'not_ready' }, 503)

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const admin = createClient(SUPABASE_URL, SERVICE_KEY)
  const { data: u } = await admin.auth.getUser(token)
  const user = u?.user
  if (!user || user.is_anonymous || !user.email) return json({ error: 'sign_in' }, 401)
  const email = user.email.toLowerCase()

  let body: any = {}
  try { body = await req.json() } catch (_) { /* empty */ }
  const plan = body.plan === 'yearly' ? 'yearly' : 'monthly'
  const wantsMember = body.member === true

  try {
    let member = false, freeUntil: string | null = null
    if (wantsMember) {
      const { data: inv } = await admin.from('lg_invites').select('kind, free_until').eq('email', email).maybeSingle()
      if (inv && inv.kind === 'founder') { member = true; freeUntil = inv.free_until }
      if (!member) member = await paysForTLR(email)
      if (!member) return json({ member: false })
    }

    const prices = await stripe('prices', new URLSearchParams({ 'lookup_keys[]': PRICES[(member ? 'member_' : '') + plan], active: 'true' }))
    const price = prices.data?.[0]?.id
    if (!price) return json({ error: 'price' }, 500)

    const p = new URLSearchParams()
    p.set('mode', 'subscription')
    p.set('line_items[0][price]', price)
    p.set('line_items[0][quantity]', '1')
    p.set('customer_email', email)
    p.set('client_reference_id', user.id)
    p.set('payment_method_collection', 'always')
    p.set('success_url', APP + '?from=checkout&plan=' + plan + (member ? '&member=1' : ''))
    p.set('cancel_url', APP + '?from=checkout_cancel')
    p.set('subscription_data[metadata][user_id]', user.id)
    p.set('subscription_data[metadata][plan]', (member ? 'member_' : '') + plan)
    p.set('metadata[user_id]', user.id)
    p.set('subscription_data[trial_settings][end_behavior][missing_payment_method]', 'cancel')
    // Free time: a founding member keeps the rest of their free month; other members get a month; everyone else 14 days.
    const day = 86400
    const now = Math.floor(Date.now() / 1000)
    let trialEnd = now + (member ? 30 : 14) * day
    if (member && freeUntil) {
      const fu = Math.floor(new Date(freeUntil + 'T23:59:00Z').getTime() / 1000)
      if (fu > now + 2 * day) trialEnd = fu
    }
    p.set('subscription_data[trial_end]', String(trialEnd))

    // Let's Go! look on the Stripe page (17 Dec 2026), so it doesn't show the TLR checkout style.
    // If Stripe ever refuses these, pay without them rather than fail.
    const plain = new URLSearchParams(p)
    p.set('branding_settings[display_name]', "Let's Go!")
    p.set('branding_settings[background_color]', '#f6f7f2')
    p.set('branding_settings[button_color]', '#22684f')
    p.set('branding_settings[border_style]', 'rounded')
    p.set('branding_settings[logo][type]', 'url')
    p.set('branding_settings[logo][url]', 'https://letsgo.motivate-coaching.com/brand/Lets-Go-wordmark-TM-dark.png')
    p.set('branding_settings[icon][type]', 'url')
    p.set('branding_settings[icon][url]', 'https://letsgo.motivate-coaching.com/icons/icon-512.png')
    let session
    try { session = await stripe('checkout/sessions', p, 'POST') }
    catch (e) {
      if (!/branding/i.test(String(e))) throw e
      console.error('branding refused, paying without it', String(e))
      session = await stripe('checkout/sessions', plain, 'POST')
    }
    return json({ url: session.url, member })
  } catch (e) {
    console.error(String(e))
    return json({ error: 'stripe' }, 502)
  }
})
