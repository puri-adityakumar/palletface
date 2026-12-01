import { DurableObject } from 'cloudflare:workers'
import { activity } from './activity-history.mjs'

export class ActivityHistory extends DurableObject {
  // Alarm and request handlers can overlap across upstream awaits.
  report() {
    this.pending ??= this.refresh().finally(() => { this.pending = undefined })
    return this.pending
  }

  async refresh() {
    const storage = this.ctx.storage
    if (await storage.getAlarm() === null) await storage.setAlarm(Date.now() + 86_400_000)
    const cached = await storage.get('report')
    if (cached && Date.now() < cached.expires) return cached.value
    const value = await activity(this.env, storage)
    const complete = value.npmDownloads !== null && value.siteVisits !== null
    await storage.put('report', { value, expires: Date.now() + (complete ? 3_600_000 : 60_000) })
    return value
  }

  async alarm() {
    await this.ctx.storage.setAlarm(Date.now() + 86_400_000)
    await this.report()
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname !== '/api/activity') return env.ASSETS.fetch(request)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })

    // Ignore query strings so each location shares one aggregate report.
    const key = new Request(new URL('/api/activity?scope=lifetime', url.origin))
    let response = await caches.default.match(key)
    if (!response) {
      const report = await env.ACTIVITY_HISTORY.getByName('palletface').report()
      const complete = report.npmDownloads !== null && report.siteVisits !== null
      response = Response.json(report, { headers: { 'Cache-Control': `public, max-age=${complete ? 3600 : 60}` } })
      ctx.waitUntil(caches.default.put(key, response.clone()))
    }
    return request.method === 'HEAD' ? new Response(null, response) : response
  },
}
