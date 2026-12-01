import { useEffect, useState } from 'react'
import { LINKS } from '../lib/content'
import { useGitHubStars } from '../lib/github-stars'
import { ActivityGarden } from './ActivityGarden'
import './activity.css'

type Report = { through: string; npmDownloads: number | null; siteVisits: number | null }

const number = new Intl.NumberFormat('en')

export function Activity() {
  const stars = useGitHubStars()
  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (window.location.hash === '#activity') {
      document.getElementById('activity')?.scrollIntoView({ behavior: 'instant' })
    }
    const ctrl = new AbortController()
    fetch('/api/activity', { signal: ctrl.signal })
      .then(async response => {
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const data: Report = await response.json()
          if (!Number.isNaN(Date.parse(data.through))) setReport(data)
        }
      })
      .catch(() => {})
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false) })
    return () => ctrl.abort()
  }, [])

  const display = (value: number | null | undefined, waiting = loading) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? number.format(value) : waiting ? 'Loading…' : 'Unavailable'

  return (
    <section className="section activity" id="activity" aria-labelledby="activity-title">
      <div className="wrap activity__layout">
        <div className="activity__copy">
          <h2 className="h2" id="activity-title">Project <em>activity.</em></h2>
          <dl className="activity__metrics">
            <div>
              <dt><a href={LINKS.npm}>npm downloads</a></dt>
              <dd data-available={report?.npmDownloads != null}>{display(report?.npmDownloads)}</dd>
            </div>
            <div>
              <dt><a href="https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/">Site visits</a></dt>
              <dd data-available={report?.siteVisits != null}>{display(report?.siteVisits)}</dd>
            </div>
            <div>
              <dt><a href={LINKS.github + '/stargazers'}>GitHub stars</a></dt>
              <dd data-available={stars != null}>{display(stars, stars === undefined)}</dd>
            </div>
          </dl>
        </div>
        <ActivityGarden stars={stars ?? 0} />
      </div>
    </section>
  )
}
