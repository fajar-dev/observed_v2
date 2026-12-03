/** Application display zones never change stored instants or query durations. */
export function resolveTimeZone(value?: string): string {
  const zone = value?.trim() || 'UTC'

  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    throw new Error('Set OBSERVE_TIMEZONE to a valid IANA time zone, such as UTC or Asia/Jakarta.')
  }
}

export function zonedDateTimeInput(value: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(value))
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === name)!.value

  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}`
}

/** Reject skipped DST times; repeated times resolve to the earlier instant. */
export function parseZonedDateTime(value: string, timeZone: string): number {
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? value + ':00' : value

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(normalized)) {
    return NaN
  }

  const wall = Date.parse(normalized + 'Z')

  if (!Number.isFinite(wall)) {
    return NaN
  }

  const offsets = new Set<number>()

  for (let hours = -36; hours <= 36; hours += 6) {
    const instant = wall + hours * 3600000
    offsets.add(
      Date.parse(zonedDateTimeInput(new Date(instant).toISOString(), timeZone) + 'Z') - instant
    )
  }

  const matches = [...offsets]
    .map(offset => wall - offset)
    .filter(instant => zonedDateTimeInput(new Date(instant).toISOString(), timeZone) === normalized)

  return matches.length ? Math.min(...matches) : NaN
}
