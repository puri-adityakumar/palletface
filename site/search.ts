import type { Plugin } from 'vite'
import { basename } from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import { RELEASES } from './src/lib/releases.ts'

const origin = pkg.homepage

const pages = [
  {
    path: '/',
    title: 'palletface · Deterministic SVG avatar generator',
    description: 'Generate a pixel-art avatar or geometric identicon from a user ID. palletface runs locally in Node and browsers with zero runtime dependencies.',
  },
  {
    path: '/playground',
    title: 'SVG avatar generator playground · palletface',
    description: 'Try a seed, compare avatar styles, adjust the size, and download the SVG or copy the JavaScript that generates it.',
  },
  {
    path: '/changelog',
    title: 'Release notes and avatar compatibility · palletface',
    description: 'Read palletface release notes and find out which avatar styles, package features, and compatibility guarantees changed.',
  },
]

export const appEntries = pages.map(({ path }) => path === '/' ? 'index.html' : path.slice(1) + '.html')

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export function metadata(path: string, title: string, description: string) {
  const url = origin + path
  return `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${escape(title)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:image" content="${origin}/og.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="palletface avatars in twelve pixel, dither, and geometric styles">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="${origin}/og.png">
    <meta name="twitter:image:alt" content="palletface avatars in twelve pixel, dither, and geometric styles">`
}

export function siteSearch(docsPaths: string[]): Plugin {
  return {
    name: 'palletface-search',
    transformIndexHtml(html, { filename }) {
      if (!html.includes('<!-- app metadata -->')) return
      const entry = basename(filename)
      const page = pages[appEntries.indexOf(entry)]
      if (!page) throw new Error(`Unknown site entry: ${entry}`)
      const project = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareSourceCode',
        name: 'palletface',
        url: origin + '/',
        description: page.description,
        codeRepository: pkg.repository.url.replace('git+', '').replace(/\.git$/, ''),
        programmingLanguage: 'TypeScript',
        runtimePlatform: ['Node.js', 'Web browser'],
        license: 'https://spdx.org/licenses/MIT.html',
        sameAs: ['https://www.npmjs.com/package/palletface'],
      }
      const schema = page.path === '/' ? `<script type="application/ld+json">${JSON.stringify(project)}</script>` : ''
      const document = html.replace('<!-- app metadata -->', () => metadata(page.path, page.title, page.description) + schema)
      if (page.path !== '/changelog') return document
      const releases = RELEASES.map(release =>
        `<li><a href="${escape(release.html_url)}">${escape(release.tag_name)}</a> · ${escape(release.published_at.slice(0, 10))}</li>`,
      ).join('')
      return document.replace('<!-- releases -->', () => `<ul>${releases}</ul>`)
    },
    generateBundle() {
      const paths = [...pages.map(page => page.path), ...docsPaths]
      const urls = paths.map(path => `  <url><loc>${origin}${path}</loc></url>`).join('\n')
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
    },
  }
}
