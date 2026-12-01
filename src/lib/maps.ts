/**
 * Google Maps **link** builder — v1 deliberately ships no maps SDK (§1).
 * `encodeURIComponent` handles spaces (`%20`), `&` (`%26`) and `#` (`%23`) so a
 * pin label such as "Wawa & gate #2" cannot break the query string.
 */
export function googleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
