// tlr-founding/index.ts
// The Living Room (TLR) founding places, counted live from Stripe (Stu, 18 Dec 2026).
// Rule (Stu's choice): the first 50 people who have ever paid the £69.99 founding rate take the 50 places.
// A place stays taken when someone leaves, pauses or cancels. One person is counted once, by email, even if
// they have more than one Stripe customer record. Subscriptions that never started (incomplete) don't count.
// When all 50 are taken, the website and the Let's Go! app switch to the £99 standard rate and its link.
// Public read-only GET (no sign-in), cached for a few minutes. Returns no names or emails.
// Secret: STRIPE_SECRET_KEY (restricted: customers and subscriptions read) lives in Supabase secrets.

const STRIPE_KEY = Deno.env.get('STRIPE_SECRET_KEY') || ''
const LIMIT = 50
const FOUNDING_PRICE = 'price_1T2rq6H2z4Erszkx4hO9DFTA' // The Living Room - Founding Member Rate, £69.99 a month
const FOUNDING = { price: '£69.99', url: 'https://buy.stripe.com/aFa8wPfHmeDW9NIg1rebu01' }
const STANDARD = { price: '£99', url: 'https://buy.stripe.com/4gMdR966MgM41hcdTjebu00' }
const COUNTS = ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'canceled']
const CACHE_MS = 5 * 60 * 1000

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}
let cache: { at: number; body: Record<string, unknown> } | null = null

async function stripe(path: string, params: URLSearchParams) {
  const r = await fetch('https://api.stripe.com/v1/' + path + '?' + params, { headers: { Authorization: 'Bearer ' + STRIPE_KEY } })
  const j = await r.json()
  if (!r.ok) throw new Error('stripe ' + path + ' ' + r.status + ' ' + (j?.error?.message || ''))
  return j
}

async function countTaken(): Promise<number> {
  const people = new Set<string>()
  let after = ''
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ price: FOUNDING_PRICE, status: 'all', limit: '100' })
    q.append('expand[]', 'data.customer')
    if (after) q.set('starting_after', after)
    const res = await stripe('subscriptions', q)
    for (const s of res.data || []) {
      if (!COUNTS.includes(s.status)) continue
      const c = s.customer || {}
      const key = String((c.email || '').trim().toLowerCase() || c.id || s.id)
      people.add(key)
    }
    if (!res.has_more || !res.data?.length) break
    after = res.data[res.data.length - 1].id
  }
  return people.size
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const send = (body: unknown, status = 200, maxAge = 300) => new Response(JSON.stringify(body), {
    status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + maxAge },
  })
  if (!STRIPE_KEY) return send({ error: 'not_ready' }, 503, 0)
  if (cache && Date.now() - cache.at < CACHE_MS) return send(cache.body)
  try {
    const taken = await countTaken()
    const left = Math.max(0, LIMIT - taken)
    const open = left > 0
    const body = { limit: LIMIT, taken, left, open, price: open ? FOUNDING.price : STANDARD.price, url: open ? FOUNDING.url : STANDARD.url, founding: FOUNDING, standard: STANDARD, checked: new Date().toISOString() }
    cache = { at: Date.now(), body }
    return send(body)
  } catch (e) {
    console.error(String(e))
    if (cache) return send(cache.body)
    return send({ error: 'unavailable' }, 503, 0)
  }
})
