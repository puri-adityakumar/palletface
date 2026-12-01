import assert from 'node:assert/strict'
import test from 'node:test'
import { activity } from './activity-history.mjs'

const now = Date.parse('2026-12-02T12:34:00Z')
function setup(t) {
  const storage = new Map()
  storage.put = storage.set
  const requests = []
  t.mock.method(globalThis, 'fetch', async url => {
    const [start, end] = url.split('/').at(-2).split(':')
    requests.push([start, end])
    const days = 1 + (Date.parse(end) - Date.parse(start)) / 86_400_000
    return Response.json({ package: 'palletface', start, end, downloads: days * 4 })
  })
  const query = async ({ params }) => {
    assert.equal(params.host, 'palletface.palletism.art')
    const days = (Date.parse(params.until) - Date.parse(params.start)) / 86_400_000
    return { data: [{ visits: days * 2 }] }
  }
  return { storage, env: { ANALYTICS: { query } }, requests }
}

test('adds the entire reported history exactly once across retries and date rollovers', async t => {
  const { env, storage, requests } = setup(t)
  const report = await activity(env, storage, now)
  assert.deepEqual(report, { through: '2026-12-01', npmDownloads: 724, siteVisits: 41 })
  assert.deepEqual(requests, [['2026-11-28', '2026-11-28'], ['2026-11-29', '2026-12-01']])
  assert.deepEqual(await activity(env, storage, now), report)
  const later = await activity(env, storage, Date.parse('2027-01-03T00:00:00Z'))
  assert.deepEqual(later, { through: '2027-01-02', npmDownloads: 852, siteVisits: 105 })
  assert.deepEqual(storage.get('siteVisits'), { next: '2026-12-31', total: 99 })
})

test('a failed visit query can recover without losing or re-counting past visits', async t => {
  const { env, storage } = setup(t)
  const failed = await activity({}, storage, now)
  assert.equal(failed.siteVisits, null)
  assert.equal(failed.npmDownloads, 724)
  assert.equal(storage.has('siteVisits'), false)
  assert.equal((await activity(env, storage, now)).siteVisits, 41)
})

test('rejects incomplete npm reports and expired visit history', async t => {
  const { env, storage } = setup(t)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ downloads: 0 }))
  const report = await activity(env, storage, Date.parse('2027-08-02T00:00:00Z'))
  assert.equal(report.npmDownloads, null)
  assert.equal(report.siteVisits, null)
  assert.equal(storage.size, 0)
})
