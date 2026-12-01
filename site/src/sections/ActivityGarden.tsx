import { useEffect, useRef } from 'react'
import { useInView, useReducedMotion } from '../lib/hooks'

const W = 360
const H = 164
const green = '#536350'
const sage = '#8a9a76'
const ink = '#574870'
const purple = '#9476b6'

const plants = [
  // x, height and flower type, from the front of the left bank to the far right.
  [15, 10, 0], [31, 18, 0], [48, 34, 1], [65, 22, 0], [79, 47, 2],
  [97, 12, 1], [114, 29, 0], [132, 20, 1], [149, 39, 2], [165, 22, 0],
  [182, 15, 1], [200, 26, 0], [217, 44, 1], [236, 19, 0], [251, 33, 2],
  [270, 13, 0], [284, 27, 1], [298, 17, 0], [313, 23, 2], [329, 12, 0], [344, 7, 0],
] as const
const ground = (x: number) => 131 + Math.sin(x / 37) * 4 - Math.sin(x / W * Math.PI) * 7

function paint(ctx: CanvasRenderingContext2D, time: number, stars: number, hover: number, gust: number, origin: number) {
  ctx.clearRect(0, 0, W, H)
  const pixel = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }

  // An open ring of repository stars. Cap the visible marks as the count grows.
  const cx = 220, cy = 53
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.19)
  ctx.strokeStyle = '#a8a0bb'
  ctx.lineWidth = 0.55
  ctx.beginPath()
  ctx.ellipse(0, 0, 83, 19, 0, 0, 2 * Math.PI)
  ctx.stroke()
  const shown = Math.min(stars, 60)
  for (let i = 0; i < shown; i++) {
    const a = time * 0.15 + i * Math.PI * 2 / shown
    const x = 83 * Math.cos(a), y = 19 * Math.sin(a)
    const size = Math.sin(a) > 0 ? 1.6 : 1
    pixel(x - size, y, 3 * size, size, ink)
    pixel(x, y - size, size, 3 * size, ink)
  }
  ctx.restore()
  // A shaded disc on a square pixel grid.
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
    if (x*x + y*y > 52) continue
    const band = x + y * 0.72 + ((x + y) % 2) * 1.3
    pixel(cx + x * 2, cy + y * 2, 2, 2, band < -4 ? '#cab9da' : band < 0 ? '#ba9fcc' : band < 5 ? purple : '#77618f')
  }

  // Sparse ground pixels fade into the site's paper at the sides and below.
  for (let i = 0; i < 660; i++) {
    const x = (i * 137) % W, depth = ((i * 47) % 61) / 61
    const fade = Math.sin(x / W * Math.PI)
    if ((i * 31 % 103) / 104 > fade * (1 - depth)) continue
    pixel(x, ground(x) + depth * 21, depth < 0.28 ? 4 : 2, 1, depth < 0.28 ? '#a8b29e' : '#bfc5b6')
  }

  for (const [x, height, flower] of plants) {
    const y = ground(x)
    const distance = Math.abs(x - origin)
    const wave = Math.max(0, 1 - Math.abs(gust * 190 - distance - 25) / 45)
    const wind = Math.sin(time * 1.7 + x * 0.07) * 1.8 + wave * 9
    const bend = (wind + Math.sign(x - hover) * Math.max(0, 6 - Math.abs(x - hover) / 4)) * height / 34
    const stemX = (h: number) => x + bend * (h / height) ** 2
    for (let h = 0; h <= height; h += 2) {
      const sx = stemX(h)
      pixel(sx, y - h, 2, 2, green)
      if (h > 2 && h < height - 3 && h % 6 === 0) {
        const dir = h % 12 === 0 ? 1 : -1
        const length = flower ? 4 : Math.round((height - h) / 4) + 2
        for (let j = 1; j <= length; j++) pixel(sx + dir * j, y - h - j / 1.6, 2, 2, dir > 0 ? sage : green)
      }
    }
    const sx = stemX(height), sy = y - height
    if (flower === 1) {
      pixel(sx - 4, sy - 1, 10, 3, purple)
      pixel(sx - 1, sy - 4, 4, 9, '#a88ac1')
      pixel(sx, sy - 1, 3, 3, '#e9cf86')
    } else if (flower === 2) {
      for (let j = 0; j < 5; j++) pixel(sx - 2 + j % 2 * 3, sy + j * 2, 3, 3, j % 2 ? ink : purple)
    }
  }
}

export function ActivityGarden({ stars }: { stars: number }) {
  const [canvas, visible] = useInView<HTMLCanvasElement>({ once: false, rootMargin: '40px' })
  const reduced = useReducedMotion()
  const hover = useRef(-1000)
  const gust = useRef({ at: -10000, origin: W / 2 })

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !visible) return
    let frame = 0
    let last = -1000
    const draw = (now: number) => {
      if (now - last >= 40) {
        paint(ctx, reduced ? 0 : now / 1000, stars, reduced ? -1000 : hover.current,
          reduced ? 10 : (now - gust.current.at) / 1000, gust.current.origin)
        last = now
      }
      if (!reduced) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [canvas, reduced, stars, visible])

  return (
    <button type="button" className="activity__garden" aria-label="Send a breeze through the pixel garden"
      onPointerMove={e => {
        const box = e.currentTarget.getBoundingClientRect()
        hover.current = (e.clientX - box.left) * W / box.width
      }}
      onPointerLeave={() => { hover.current = -1000 }}
      onClick={e => {
        const box = e.currentTarget.getBoundingClientRect()
        const origin = e.detail ? (e.clientX - box.left) * W / box.width : W / 2
        gust.current = { at: performance.now(), origin }
        const ctx = canvas.current?.getContext('2d')
        if (reduced && ctx) paint(ctx, 0, stars, -1000, 0.3, origin)
      }}>
      <canvas width={W} height={H} ref={canvas} aria-hidden="true" />
      <span className="activity__breeze">Send a breeze <span aria-hidden="true">↝</span></span>
    </button>
  )
}
