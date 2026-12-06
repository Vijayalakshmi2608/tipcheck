/** Number and date formatting, kept pure so the wording is testable. */

const MISSING = '—'

export function toNumber(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * USD. Amounts under a million keep their exact digits: a value of $49,999
 * must never render as "$50K" next to a rule that says it is under $50,000.
 */
export function formatUsd(value: number | undefined): string {
  if (value === undefined) return MISSING
  if (value === 0) return '$0'
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `$${trim(value / 1_000_000_000)}B`
  if (abs >= 1_000_000) return `$${trim(value / 1_000_000)}M`
  if (abs >= 1_000) return `$${group(Math.round(value))}`
  if (abs >= 1) return `$${value.toFixed(2)}`
  if (abs >= 0.01) return `$${value.toFixed(4)}`
  return `$${value.toPrecision(4)}`
}

function group(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function trim(value: number): string {
  const rounded = value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)
  return rounded.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

/** A signed percentage, using a real minus sign so it is not mistaken for a hyphen. */
export function formatPct(value: number | undefined): string {
  if (value === undefined) return MISSING
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${Math.abs(value).toFixed(1)}%`
}

/** Coarse, human ages: nobody needs "23.87 hours". */
export function formatAge(hours: number | undefined): string {
  if (hours === undefined) return MISSING
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`
  if (hours < 48) return `${Math.round(hours)} hours`
  const days = Math.round(hours / 24)
  return `${days} days`
}

/** ISO timestamp as a short UTC stamp, for evidence rows. */
export function formatTimestamp(iso: string | undefined): string {
  if (!iso) return MISSING
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export function shortAddress(address: string, keep = 4): string {
  return address.length <= keep * 2 + 1 ? address : `${address.slice(0, keep)}…${address.slice(-keep)}`
}
