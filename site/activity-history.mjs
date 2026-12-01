// Verified against npm and production Cloudflare Web Analytics from project creation
// through Nov 27. "next" is always the first UTC date missing from the saved total.
const baseline = { next: '2026-11-28', npmDownloads: 708, siteVisits: 33 }
const day = 86_400_000
const isoDay = time => new Date(time).toISOString().slice(0, 10)

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid activity count')
  return value
}

async function downloads(start, until) {
  const end = isoDay(Date.parse(until) - day)
  const response = await fetch(`https://api.npmjs.org/downloads/point/${start}:${end}/palletface`, { signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Error('npm report unavailable')
  const report = await response.json()
  if (report.package !== 'palletface' || report.start !== start || report.end !== end) throw new Error('Incomplete npm report')
  return count(report.downloads)
}

async function visits(env, start, until) {
  const report = await env.ANALYTICS.query({
    query: `SELECT COUNT(*) AS visits FROM events.rumPageloadEvents
      WHERE timestamp >= $start AND timestamp < $until
        AND requestHost = $host AND refererHost != $host AND bot = 0`,
    params: { start: start + 'T00:00:00Z', until: until + 'T00:00:00Z', host: 'palletface.palletism.art' },
  })
  return count(report.data[0]?.visits)
}

async function lifetime(storage, key, query, midnight) {
  const saved = await storage.get(key) ?? { next: baseline.next, total: baseline[key] }
  let next = Date.parse(saved.next)
  let total = saved.total
  // RUM retains 184 days on this account. Never silently bridge an expired gap.
  if (key === 'siteVisits' && midnight - next >= 184 * day) throw new Error('Visit history needs backfilling')
  // Re-read the three most recent complete dates so late source updates can settle.
  const settled = midnight - 3 * day
  while (next < settled) {
    const until = Math.min(next + 28 * day, settled)
    total = count(total + await query(isoDay(next), isoDay(until)))
    next = until
    await storage.put(key, { total, next: isoDay(next) })
  }
  return next < midnight ? count(total + await query(isoDay(next), isoDay(midnight))) : total
}

export async function activity(env, storage, now = Date.now()) {
  const midnight = Math.floor(now / day) * day
  const [npmDownloads, siteVisits] = await Promise.all([
    lifetime(storage, 'npmDownloads', downloads, midnight).catch(() => null),
    lifetime(storage, 'siteVisits', (start, until) => visits(env, start, until), midnight).catch(() => null),
  ])
  return { through: isoDay(midnight - day), npmDownloads, siteVisits }
}
