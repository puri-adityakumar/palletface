import assert from 'node:assert/strict'
import test from 'node:test'
import { activity } from './worker.mjs'

const now = Date.parse('2027-01-03T00:01:00Z')
const period = { start: '2026-12-27', end: '2027-01-02' }

function npmResponse(downloads) {
  return Response.json({ package: 'palletface', ...period, downloads })
}

test('both providers cover the same seven complete UTC dates across a year boundary', async t => {
  const npm = t.mock.method(globalThis, 'fetch', async () => npmResponse(0))
  const query = t.mock.fn(async () => ({ data: [{ visits: 0 }] }))

  assert.deepEqual(await activity({ ANALYTICS: { query } }, now), { ...period, npmDownloads: 0, siteVisits: 0 })
  assert.equal(npm.mock.calls[0].arguments[0], 'https://api.npmjs.org/downloads/point/2026-12-27:2027-01-02/palletface')
  assert.deepEqual(query.mock.calls[0].arguments[0].params, {
    start: '2026-12-27T00:00:00Z', until: '2027-01-03T00:00:00Z', host: 'palletface.palletism.art',
  })
})

test('a failed visit query preserves the download total', async t => {
  t.mock.method(globalThis, 'fetch', async () => npmResponse(24))
  const query = async () => { throw new Error('Unavailable') }
  assert.deepEqual(await activity({ ANALYTICS: { query } }, now), { ...period, npmDownloads: 24, siteVisits: null })
})

test('a download report for different dates preserves the visit total', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ package: 'palletface', ...period, start: '2026-12-28', downloads: 42 }))
  const query = async () => ({ data: [{ visits: 17 }] })
  assert.deepEqual(await activity({ ANALYTICS: { query } }, now), { ...period, npmDownloads: null, siteVisits: 17 })
})
