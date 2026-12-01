import { LINKS } from '../lib/content'
import { useGitHubStars } from '../lib/github-stars'
import { GitHubMark, StarMark } from './Pixel'

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** The GitHub nav link. The star count only shows once the repo has stars. */
export function GitHubLink() {
  const stars = useGitHubStars()
  const shown = stars != null && stars > 0
  return (
    <a
      className="gh"
      href={LINKS.github}
      target="_blank"
      rel="noreferrer"
      aria-label={shown ? `GitHub, ${stars.toLocaleString('en-US')} stars` : 'GitHub'}
    >
      <GitHubMark />
      <span className="gh__name">GitHub</span>
      {shown && (
        <span className="gh__stars">
          <StarMark />
          {compact.format(stars)}
        </span>
      )}
    </a>
  )
}
