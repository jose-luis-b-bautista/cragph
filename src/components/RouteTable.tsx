import type { AscentWithAuthor } from '../hooks/useAscents'
import { formatDate } from '../lib/date'
import { displayGrade, type GradeSystem } from '../lib/grades'
import type { Database } from '../types/database'
import { RouteTopologyMock } from './RouteTopologyMock'
import { SortableHeader } from './SortableHeader'
import { useTableSort } from '../hooks/useTableSort'

export type RouteTableRow = Database['public']['Tables']['routes']['Row']
export type RouteStyle = Database['public']['Enums']['route_style']

export const STYLE_LABELS: Record<RouteStyle, string> = {
  sport: 'Sport',
  boulder: 'Boulder',
  trad: 'Trad',
  dws: 'DWS',
  top_rope: 'Top rope',
}

/**
 * The Style column is optional. Most Philippine lines are sport, so when every
 * visible route is sport (or unspecified) the column is noise — hide it. It
 * appears only when the data actually distinguishes styles.
 */
export function RouteTable({
  routes,
  gradeSystem,
  sectorNames,
  showSector = false,
  ascentCounts,
  ascentsByRoute,
  onLogAscent,
}: {
  routes: RouteTableRow[]
  gradeSystem: GradeSystem
  sectorNames?: Map<string, string>
  showSector?: boolean
  ascentCounts?: Map<string, number>
  ascentsByRoute?: Map<string, AscentWithAuthor[]>
  onLogAscent?: (route: RouteTableRow) => void
}) {
  const showStyle = routes.some(
    (route) => route.style !== null && route.style !== 'sport',
  )

  const getRouteValue = (route: RouteTableRow, key: string) => {
    switch (key) {
      case 'order_index':
        return route.order_index
      case 'name':
        return route.name
      case 'grade':
        return displayGrade(route, gradeSystem)
      case 'style':
        return route.style ?? 'Sport'
      case 'height':
        return route.height_m
      case 'draws':
        return route.draws_count
      case 'ascents':
        return ascentCounts?.get(route.id) ?? 0
      case 'anchor':
        return (
          [route.anchor_type, route.bolt_material]
            .filter(Boolean)
            .join(' · ') || '—'
        )
    }
    return undefined
  }

  const { sorted: sortedRoutes, sortKey, direction, setSortKey } =
    useTableSort({
      data: routes,
      initialKey: 'order_index',
      getValue: getRouteValue,
    })

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
      <table
        className={`w-full ${showStyle ? 'min-w-[1040px]' : 'min-w-[940px]'} text-left text-sm`}
      >
        <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <SortableHeader label="#" column="order_index" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Name" column="name" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <th scope="col" className="px-3 py-2">Topology</th>
            <SortableHeader label="Grade" column="grade" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            {showStyle && (
              <SortableHeader label="Style" column="style" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            )}
            <SortableHeader label="Height" column="height" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Draws" column="draws" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Ascents" column="ascents" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <SortableHeader label="Anchor / Bolts" column="anchor" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
            <th scope="col" className="px-3 py-2">Beta / FA</th>
          </tr>
        </thead>
        <tbody>
          {sortedRoutes.map((route, index) => {
            const anchor =
              [route.anchor_type, route.bolt_material]
                .filter(Boolean)
                .join(' · ') || '—'
            const beta =
              [route.description, route.fa_info]
                .filter(Boolean)
                .join(' · ') || '—'
            const ascentCount = ascentCounts?.get(route.id) ?? 0
            const routeAscents = ascentsByRoute?.get(route.id) ?? []
            return (
              <tr key={route.id} className="border-t border-zinc-200">
                <td className="px-3 py-2 text-zinc-500">{index + 1}</td>
                <td className="px-3 py-2">
                  <span className="font-medium text-zinc-900">{route.name}</span>
                  {showSector && sectorNames && (
                    <span className="block text-xs text-zinc-500">
                      {sectorNames.get(route.sector_id)}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <details>
                    <summary
                      aria-label={`View topology for ${route.name}`}
                      className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-sky-700"
                    >
                      Topo
                    </summary>
                    <RouteTopologyMock routeName={route.name} />
                  </details>
                </td>
                <td className="px-3 py-2 font-semibold">
                  {displayGrade(route, gradeSystem)}
                </td>
                {showStyle && (
                  <td className="px-3 py-2">
                    {/* NULL is the sport default, not an unknown value. */}
                    {route.style === null ? 'Sport' : STYLE_LABELS[route.style]}
                  </td>
                )}
                <td className="px-3 py-2">
                  {route.height_m === null ? '—' : `${route.height_m} m`}
                </td>
                <td className="px-3 py-2">{route.draws_count ?? '—'}</td>
                <td className="px-3 py-2">
                  {routeAscents.length > 0 ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer text-xs font-semibold text-sky-700">
                        {ascentCount} ascent{ascentCount === 1 ? '' : 's'}
                      </summary>
                      <ul className="mt-1 space-y-0.5 text-xs text-zinc-600">
                        {routeAscents.map((ascent) => (
                          <li key={ascent.id}>
                            {ascent.author_name ?? 'a climber'} ·{' '}
                            {formatDate(ascent.climbed_on)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <span className="text-xs text-zinc-600">
                      {ascentCount} ascent{ascentCount === 1 ? '' : 's'}
                    </span>
                  )}
                  {onLogAscent && (
                    <button
                      type="button"
                      aria-label={`Log ascent for ${route.name}`}
                      onClick={() => onLogAscent(route)}
                      className="mt-1 flex min-h-11 items-center text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Log ascent
                    </button>
                  )}
                </td>
                <td className="px-3 py-2">{anchor}</td>
                <td className="px-3 py-2">{beta}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
