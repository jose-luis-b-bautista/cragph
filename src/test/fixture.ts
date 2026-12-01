import type { Database } from '../types/database'

export type CragRow = Database['public']['Tables']['crags']['Row']
export type SectorRow = Database['public']['Tables']['sectors']['Row']
export type RouteRow = Database['public']['Tables']['routes']['Row']
export type CragSummaryRow = Database['public']['Views']['crag_summary']['Row']
export type ProfileRow = Database['public']['Tables']['profiles']['Row']
export type ReportRow = Database['public']['Tables']['reports']['Row']
export type CragAlertRow = Database['public']['Views']['crag_alerts']['Row']

export const FIXED_NOW = new Date('2026-11-30T12:00:00.000Z')

export function daysAgo(days: number, now: Date = FIXED_NOW): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

export const wawaCrag: CragRow = {
  id: 'crag-wawa',
  slug: 'wawa-dam',
  name: 'Wawa Dam',
  region: 'CALABARZON',
  province: 'Rizal',
  status: 'guide_required',
  access_notes: 'Register at the Wawa Dam gate.',
  fees_info: 'Entry and guide fees at the gate.',
  guide_info: 'A local guide is required.',
  gps_parking: 'Wawa Dam parking, Rodriguez, Rizal',
  gps_base: 'Wawa Dam, Rodriguez, Rizal',
  last_verified_at: daysAgo(3),
  verified_by: null,
  archived_at: null,
  created_at: daysAgo(400),
  created_by: null,
  updated_at: daysAgo(3),
  updated_by: null,
}

export const cantabacoCrag: CragRow = {
  ...wawaCrag,
  id: 'crag-cantabaco',
  slug: 'cantabaco',
  name: 'Cantabaco',
  region: 'Central Visayas',
  province: 'Cebu',
  status: 'open',
  access_notes: 'Ask at the barangay hall.',
  fees_info: 'A small barangay fee may apply.',
  guide_info: 'Not mandatory.',
  gps_parking: 'Barangay Cantabaco, Toledo City',
  gps_base: 'Cantabaco, Toledo City, Cebu',
  last_verified_at: daysAgo(120),
}

export const pansolSector: SectorRow = {
  id: 'sector-pansol',
  crag_id: wawaCrag.id,
  name: 'Pansol',
  approach_minutes: 15,
  aspect: 'West',
  rain_behavior: 'Sheltered from light rain.',
  order_index: 1,
  created_at: daysAgo(400),
  created_by: null,
  updated_at: daysAgo(400),
  updated_by: null,
}

export const caveSector: SectorRow = {
  ...pansolSector,
  id: 'sector-cave',
  name: 'The Cave',
  aspect: 'North',
  order_index: 2,
}

export const warmUpRoute: RouteRow = {
  id: 'route-warmup',
  sector_id: pansolSector.id,
  order_index: 1,
  name: 'Pansol Warm-up',
  grade_yds: '5.8',
  grade_french: '5b',
  style: 'sport',
  height_m: 12,
  draws_count: 5,
  anchor_type: '2-bolt chain anchor',
  bolt_material: 'stainless steel',
  description: 'Friendly edges.',
  fa_info: null,
  created_at: daysAgo(400),
  created_by: null,
  updated_at: daysAgo(400),
  updated_by: null,
}

export const dripstoneRoute: RouteRow = {
  ...warmUpRoute,
  id: 'route-dripstone',
  sector_id: caveSector.id,
  name: 'Dripstone',
  grade_yds: '5.10c',
  grade_french: '6a+',
  style: 'sport',
  description: null,
}

export const boulderRoute: RouteRow = {
  ...warmUpRoute,
  id: 'route-boulder',
  name: 'Lowball',
  style: 'boulder',
  grade_yds: 'V3',
  grade_french: null,
  height_m: null,
  draws_count: null,
  anchor_type: null,
  bolt_material: null,
  description: null,
}

export const wawaSummary: CragSummaryRow = {
  id: wawaCrag.id,
  slug: wawaCrag.slug,
  name: wawaCrag.name,
  region: wawaCrag.region,
  province: wawaCrag.province,
  status: wawaCrag.status,
  last_verified_at: wawaCrag.last_verified_at,
  verified_by: null,
  sector_count: 2,
  route_count: 3,
}

export const cantabacoSummary: CragSummaryRow = {
  id: cantabacoCrag.id,
  slug: cantabacoCrag.slug,
  name: cantabacoCrag.name,
  region: cantabacoCrag.region,
  province: cantabacoCrag.province,
  status: cantabacoCrag.status,
  last_verified_at: cantabacoCrag.last_verified_at,
  verified_by: null,
  sector_count: 1,
  route_count: 2,
}

export const climberProfile: ProfileRow = {
  id: 'user-climber',
  display_name: 'Ana Climber',
  role: 'climber',
  created_at: daysAgo(200),
  updated_at: daysAgo(200),
}

export const stewardProfile: ProfileRow = {
  id: 'user-steward',
  display_name: 'Steward Sam',
  role: 'steward',
  created_at: daysAgo(300),
  updated_at: daysAgo(300),
}

export const accessAlert: CragAlertRow = {
  id: 'alert-1',
  crag_id: wawaCrag.id,
  route_id: null,
  type: 'access_change',
  created_at: daysAgo(3),
}

export const badBoltReport: ReportRow = {
  id: 'report-1',
  crag_id: wawaCrag.id,
  route_id: null,
  user_id: climberProfile.id,
  type: 'access_change',
  message: 'Rockfall is blocking the approach trail.',
  is_resolved: false,
  resolved_by: null,
  resolved_at: null,
  created_at: daysAgo(3),
}
