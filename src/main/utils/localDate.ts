// Pure (no Node or DOM APIs): used by the main process and the renderer.

/**
 * The local calendar day as 2026-10-21. `toISOString()` gives the UTC day instead, which in
 * Germany is still yesterday until 1:00 (2:00 in summer).
 */
export function localIsoDate(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
