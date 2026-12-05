/**
 * Per-route placeholder topo, shown inside the route row. Same constraint as
 * the sector image: no uploads in v1, just an accessible mock.
 */
export function RouteTopologyMock({ routeName }: { routeName: string }) {
  return (
    <figure className="mt-2 w-64 max-w-full">
      <svg
        viewBox="0 0 320 170"
        role="img"
        aria-label={`Mock route topology for ${routeName}`}
        className="w-full rounded-lg border border-zinc-300"
      >
        <rect width="320" height="170" className="fill-zinc-200" />
        <path
          d="M0 145 C 60 120 90 150 150 125 C 210 100 260 130 320 105 L 320 170 L 0 170 Z"
          className="fill-zinc-300"
        />
        <path
          d="M40 160 C 55 120 48 85 75 35"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-emerald-700"
        />
        <g className="fill-amber-600">
          <circle cx="50" cy="132" r="3" />
          <circle cx="49" cy="105" r="3" />
          <circle cx="56" cy="78" r="3" />
          <circle cx="65" cy="52" r="3" />
        </g>
        <g className="fill-zinc-500" fontSize="10">
          <text x="190" y="65">anchors</text>
          <text x="190" y="80">route line</text>
        </g>
        <path
          d="M230 130 L 270 130"
          className="stroke-emerald-700"
          strokeWidth="3"
        />
        <path
          d="M230 140 L 270 140"
          className="stroke-amber-600"
          strokeWidth="3"
        />
      </svg>
      <figcaption className="mt-1 text-[10px] text-zinc-500">
        Route topology (mock)
      </figcaption>
    </figure>
  )
}
