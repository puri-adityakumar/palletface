import { useEffect, useState } from 'react'
import { REPO_API } from './content'

const key = 'palletface:stars'
type Cached = { at: number; stars: number | null }
let pending: Promise<number | null> | undefined

function cached(): number | null | undefined {
  try {
    const value: Cached | null = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (value && Date.now() - value.at < 3_600_000) return value.stars
  } catch {
    // The public API still works when browser storage is disabled.
  }
}

async function load() {
  let stars: number | null = null
  try {
    const response = await fetch(REPO_API, { signal: AbortSignal.timeout(6000) })
    if (response.ok) {
      const count = (await response.json()).stargazers_count
      if (Number.isSafeInteger(count) && count >= 0) stars = count
    }
  } catch {
    // Rate limits and offline clients still get the rest of the page.
  }
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), stars }))
  } catch {
    // Return the result to the current page.
  }
  return stars
}

export function useGitHubStars() {
  const [stars, setStars] = useState(cached)
  useEffect(() => {
    const hit = cached()
    if (hit !== undefined) {
      setStars(hit)
      return
    }
    let active = true
    pending ??= load().finally(() => { pending = undefined })
    pending.then(n => { if (active) setStars(n) })
    return () => { active = false }
  }, [])
  return stars
}
