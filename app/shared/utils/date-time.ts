import { ref } from 'vue'
import { resolveTimeZone } from '#shared/utils/time-zone'

let applicationTimeZone = 'UTC'
const formattingLocale = ref('en')

export function configureFormattingLocale(value: 'en' | 'id') {
  formattingLocale.value = value
}

export function getFormattingLocale() {
  return formattingLocale.value
}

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
  return new Date(value).toLocaleString(getFormattingLocale(), {
    ...options,
    timeZone: applicationTimeZone
  })
}

export function formatDate(
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Date(value).toLocaleDateString(getFormattingLocale(), {
    ...options,
    timeZone: applicationTimeZone
  })
}

export function formatTime(
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  return new Date(value).toLocaleTimeString(getFormattingLocale(), {
    ...options,
    timeZone: applicationTimeZone
  })
}
