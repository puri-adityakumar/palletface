// Both counters cover the previous seven complete UTC dates.
const day = 86_400_000
const host = 'palletface.palletism.art'

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid count')
  return value
}

async function visits(env, start, until) {
  const report = await env.ANALYTICS.query({
    query: `SELECT COUNT(*) AS visits FROM events.rumPageloadEvents
      WHERE timestamp >= $start AND timestamp < $until
        AND requestHost = $host AND refererHost != $host AND bot = 0`,
    params: { start: start + 'T00:00:00Z', until: until + 'T00:00:00Z', host },
  })
  return count(report.data[0]?.visits)
}

export async function activity(env, now = Date.now()) {
  const midnight = Math.floor(now / day) * day
  const date = (offset) => new Date(midnight + offset * day).toISOString().slice(0, 10)
  const start = date(-7)
  const end = date(-1)
  const downloads = fetch(`https://api.npmjs.org/downloads/point/${start}:${end}/palletface`, { signal: AbortSignal.timeout(5000) })
    .then(response => {
      if (!response.ok) throw new Error('npm report unavailable')
      return response.json()
    })
    .then(report => {
      if (report.package !== 'palletface' || report.start !== start || report.end !== end) throw new Error('Incomplete download report')
      return count(report.downloads)
    })
  const [npmDownloads, siteVisits] = await Promise.all([downloads.catch(() => null), visits(env, start, date(0)).catch(() => null)])
  return { start, end, npmDownloads, siteVisits }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname !== '/api/activity') return env.ASSETS.fetch(request)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })

    // Ignore query strings so each location shares one aggregate report.
    const key = new Request(new URL('/api/activity', url.origin))
    let response = await caches.default.match(key)
    if (!response) {
      const report = await activity(env)
      const complete = report.npmDownloads !== null && report.siteVisits !== null
      response = Response.json(report, { headers: { 'Cache-Control': `public, max-age=${complete ? 3600 : 60}` } })
      ctx.waitUntil(caches.default.put(key, response.clone()))
    }
    return request.method === 'HEAD' ? new Response(null, response) : response
  },
}
