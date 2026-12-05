import { mockImageVariant } from '../lib/mockImage'

type Scene = {
  sun: { cx: number; cy: number; r: number; className: string }
  scrubClassName: string
  far: string
  mid: string
  cliff: string
  scrub: string
}

/**
 * Four hand-tuned ridgelines, picked from the crag name so Wawa Dam always
 * looks like Wawa Dam. Only theme tokens are used (fill-zinc-400,
 * fill-emerald-300, …), which means one illustration reads correctly in light
 * and dark mode without a single `dark:` class.
 *
 * The viewBox is deliberately wide (400×150) and every subject — sun, peaks,
 * rock — sits between y=42 and y=126. Cards crop this with `slice`, and a
 * panoramic hero only keeps that middle band, so nothing important is ever
 * sliced by an edge.
 */
const SCENES: readonly [Scene, ...Scene[]] = [
  {
    sun: { cx: 226, cy: 54, r: 12, className: 'fill-amber-300' },
    scrubClassName: 'fill-emerald-300',
    far: 'M0 104 L 44 76 L 92 100 L 148 62 L 204 98 L 260 70 L 316 96 L 360 78 L 400 92 L 400 150 L 0 150 Z',
    mid: 'M0 118 L 52 98 L 108 118 L 164 92 L 222 116 L 278 96 L 336 114 L 400 100 L 400 150 L 0 150 Z',
    cliff:
      'M0 150 L 0 126 L 56 112 L 116 130 L 176 108 L 238 128 L 300 110 L 360 126 L 400 116 L 400 150 Z',
    scrub:
      'M0 150 L 0 138 C 70 130 130 142 196 134 C 262 126 326 140 400 132 L 400 150 Z',
  },
  {
    sun: { cx: 168, cy: 50, r: 11, className: 'fill-amber-400' },
    scrubClassName: 'fill-emerald-400',
    far: 'M0 96 L 56 68 L 112 94 L 176 58 L 240 94 L 300 72 L 356 96 L 400 82 L 400 150 L 0 150 Z',
    mid: 'M0 116 L 64 94 L 128 116 L 192 90 L 256 114 L 320 94 L 400 112 L 400 150 L 0 150 Z',
    cliff:
      'M0 150 L 0 122 L 62 134 L 128 112 L 194 132 L 258 110 L 322 130 L 400 118 L 400 150 Z',
    scrub:
      'M0 150 L 0 136 C 64 128 132 140 200 132 C 268 124 336 138 400 130 L 400 150 Z',
  },
  {
    sun: { cx: 200, cy: 46, r: 13, className: 'fill-amber-300' },
    scrubClassName: 'fill-emerald-300',
    far: 'M0 100 L 60 78 L 124 100 L 188 72 L 252 98 L 316 76 L 376 98 L 400 88 L 400 150 L 0 150 Z',
    mid: 'M0 116 L 68 100 L 136 118 L 204 98 L 272 116 L 340 100 L 400 114 L 400 150 L 0 150 Z',
    cliff:
      'M0 150 L 0 128 L 72 122 L 144 138 L 216 120 L 288 136 L 356 122 L 400 130 L 400 150 Z',
    scrub:
      'M0 150 L 0 140 C 72 134 144 144 216 137 C 288 130 350 141 400 136 L 400 150 Z',
  },
  {
    sun: { cx: 232, cy: 58, r: 12, className: 'fill-amber-500' },
    scrubClassName: 'fill-emerald-300',
    far: 'M0 102 L 48 84 L 104 100 L 162 76 L 220 98 L 276 80 L 332 100 L 400 86 L 400 150 L 0 150 Z',
    mid: 'M0 118 L 56 102 L 116 118 L 176 100 L 236 118 L 296 102 L 356 118 L 400 106 L 400 150 L 0 150 Z',
    cliff:
      'M0 150 L 0 120 L 48 132 L 104 112 L 160 130 L 216 110 L 272 130 L 328 114 L 400 128 L 400 150 Z',
    scrub:
      'M0 150 L 0 136 C 52 130 108 142 164 134 C 220 126 276 140 332 132 C 360 129 380 133 400 131 L 400 150 Z',
  },
]

/**
 * A stand-in crag photo. `slice` keeps the framing when a card crops it into a
 * thumbnail, exactly like `object-cover` on a real image.
 */
export function MockCragImage({
  name,
  className = 'h-full w-full',
}: {
  name: string
  className?: string
}) {
  const scene = mockImageVariant(name, SCENES)
  return (
    <svg
      viewBox="0 0 400 150"
      role="img"
      aria-label={`Mock crag photo for ${name}`}
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <rect width="400" height="150" className="fill-sky-100" />
      <circle
        cx={scene.sun.cx}
        cy={scene.sun.cy}
        r={scene.sun.r}
        className={scene.sun.className}
      />
      <path d={scene.far} className="fill-sky-200" />
      <path d={scene.mid} className="fill-zinc-300" />
      <path d={scene.cliff} className="fill-zinc-400" />
      <path d={scene.scrub} className={scene.scrubClassName} />
    </svg>
  )
}
