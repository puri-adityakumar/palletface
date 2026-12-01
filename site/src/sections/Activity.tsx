import { useEffect, useState } from 'react'
import { LINKS } from '../lib/content'
import './activity.css'

type Report = { start: string; end: string; npmDownloads: number | null; siteVisits: number | null }

const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const number = new Intl.NumberFormat('en')

export function Activity() {
  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/activity', { signal: ctrl.signal })
      .then(async response => {
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const data: Report = await response.json()
          if (!Number.isNaN(Date.parse(data.start)) && !Number.isNaN(Date.parse(data.end))) setReport(data)
        }
      })
      .catch(() => {})
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false) })
    return () => ctrl.abort()
  }, [])

  const display = (value: number | null | undefined) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? number.format(value) : loading ? 'Loading…' : 'Unavailable'

  return (
    <section className="section activity" id="activity" aria-labelledby="activity-title">
      <div className="wrap">
        <div className="section-head">
          <h2 className="h2" id="activity-title">Project <em>activity.</em></h2>
          <p className="note">{report ? date.formatRange(new Date(report.start), new Date(report.end)) + ' (UTC)' : 'Last seven complete days (UTC)'}</p>
        </div>
        <dl className="activity__metrics">
          <div>
            <dt><a href={LINKS.npm}>npm package downloads</a></dt>
            <dd>{display(report?.npmDownloads)}</dd>
          </div>
          <div>
            <dt><a href="https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/">Site visits on Cloudflare</a></dt>
            <dd>{display(report?.siteVisits)}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
