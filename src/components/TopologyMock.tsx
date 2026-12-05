/**
 * Placeholder photo-topo. Image uploads and interactive SVG topos are out of
 * scope for v1, so the sector page ships an accessible mock until a real
 * image pipeline exists.
 */
export function TopologyMock({ sectorName }: { sectorName: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
      <svg
        viewBox="0 0 800 380"
        role="img"
        aria-label={`Mock topology image for ${sectorName}`}
        className="w-full"
      >
        <rect width="800" height="380" className="fill-zinc-200" />
        <path
          d="M0 300 C 120 260 180 320 280 280 C 380 240 470 300 560 250 C 650 200 730 260 800 230 L 800 380 L 0 380 Z"
          className="fill-zinc-300"
        />
        <path
          d="M30 345 C 160 300 250 335 380 295 C 520 250 650 300 780 260"
          fill="none"
          strokeWidth="3"
          className="stroke-zinc-400"
        />

        <g
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-emerald-700"
        >
          <path d="M120 345 C 145 275 130 215 165 150" />
          <path d="M205 340 C 220 265 195 210 240 145" />
          <path d="M295 328 C 315 260 285 200 335 135" />
          <path d="M390 318 C 400 250 380 195 420 120" />
          <path d="M490 300 C 505 235 470 185 515 115" />
          <path d="M590 282 C 610 220 575 170 625 105" />
          <path d="M690 262 C 700 205 675 160 720 100" />
        </g>

        <g className="fill-amber-600">
          <circle cx="139" cy="287" r="4" />
          <circle cx="147" cy="235" r="4" />
          <circle cx="156" cy="190" r="4" />
          <circle cx="221" cy="278" r="4" />
          <circle cx="215" cy="225" r="4" />
          <circle cx="233" cy="175" r="4" />
          <circle cx="315" cy="265" r="4" />
          <circle cx="300" cy="205" r="4" />
          <circle cx="330" cy="160" r="4" />
          <circle cx="395" cy="250" r="4" />
          <circle cx="395" cy="195" r="4" />
          <circle cx="412" cy="148" r="4" />
          <circle cx="498" cy="238" r="4" />
          <circle cx="485" cy="180" r="4" />
          <circle cx="508" cy="138" r="4" />
          <circle cx="600" cy="220" r="4" />
          <circle cx="590" cy="165" r="4" />
          <circle cx="616" cy="125" r="4" />
          <circle cx="696" cy="205" r="4" />
          <circle cx="688" cy="155" r="4" />
          <circle cx="712" cy="118" r="4" />
        </g>

        <g className="fill-emerald-800" fontSize="15" fontWeight="700">
          <text x="160" y="140">1</text>
          <text x="235" y="135">2</text>
          <text x="330" y="125">3</text>
          <text x="415" y="110">4</text>
          <text x="510" y="105">5</text>
          <text x="620" y="95">6</text>
          <text x="715" y="90">7</text>
        </g>
      </svg>
      <figcaption className="border-t border-zinc-200 px-3 py-2 text-xs text-zinc-500">
        Topology preview (mock) — photo topos and image uploads are out of scope
        for v1.
      </figcaption>
    </figure>
  )
}
