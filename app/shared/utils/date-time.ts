import { resolveTimeZone } from '#shared/utils/time-zone'

let applicationTimeZone = 'UTC'

/** Initialized from the server before application views mount. */
export function configureTimeZone(value: string) {
  applicationTimeZone = resolveTimeZone(value)
}

export function getTimeZone() {
  return applicationTimeZone
}

export function formatDateTime(
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Date(value).toLocaleString('en', {
    ...options,
    timeZone: applicationTimeZone
  })
}

export function formatDate(
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Date(value).toLocaleDateString('en', {
    ...options,
    timeZone: applicationTimeZone
  })
}

export function formatTime(
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Date(value).toLocaleTimeString('en', {
    ...options,
    timeZone: applicationTimeZone
  })
}
