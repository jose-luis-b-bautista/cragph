import { Link } from 'react-router'
import type { Route, Sector } from '../hooks/useCrag'
import { useTableSort } from '../hooks/useTableSort'
import { SortableHeader } from './SortableHeader'

/**
 * Crag-level overview: one row per sector instead of one row per route. The
 * route table (grade toggle, style, ascents) lives on each sector page; this
 * table is the map of the walls you can open from the crag.
 */
export function SectorTable({
  sectors,
  routes,
  cragSlug,
}: {
  sectors: Sector[]
  routes: Route[]
  cragSlug: string
}) {
  const routeCounts = new Map<string, number>()
  for (const route of routes) {
    routeCounts.set(route.sector_id, (routeCounts.get(route.sector_id) ?? 0) + 1)
  }

  const getSectorValue = (sector: Sector, key: string) => {
    switch (key) {
      case 'order_index':
        return sector.order_index
      case 'name':
        return sector.name
      case 'routes':
        return routeCounts.get(sector.id) ?? 0
      case 'height':
        return sector.max_height_m
      case 'approach':
        return sector.approach_minutes
      case 'aspect':
        return sector.aspect
      case 'rain':
        return sector.rain_behavior
    }
    return undefined
  }

  const { sorted: ordered, sortKey, direction, setSortKey } = useTableSort({
    data: sectors,
    initialKey: 'order_index',
    getValue: getSectorValue,
  })

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <SortableHeader label="#" column="order_index" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Sector" column="name" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Routes" column="routes" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Height" column="height" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Approach" column="approach" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Aspect" column="aspect" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Rain" column="rain" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {ordered.map((sector, index) => {
            const routeCount = routeCounts.get(sector.id) ?? 0
            return (
              <tr key={sector.id} className="border-t border-zinc-200">
                <td className="px-3 py-2 text-zinc-500">{index + 1}</td>
                <td className="px-3 py-2">
                  <Link
                    to={`/crags/${cragSlug}/sectors/${sector.id}`}
                    className="font-medium text-sky-700 hover:underline"
                  >
                    {sector.name}
                  </Link>
                </td>
                <td className="px-3 py-2">{routeCount}</td>
                <td className="px-3 py-2">
                  {sector.max_height_m === null
                    ? '—'
                    : `${sector.max_height_m} m`}
                </td>
                <td className="px-3 py-2">
                  {sector.approach_minutes === null
                    ? '—'
                    : `${sector.approach_minutes} min`}
                </td>
                <td className="px-3 py-2">{sector.aspect ?? '—'}</td>
                <td className="px-3 py-2">{sector.rain_behavior ?? '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
