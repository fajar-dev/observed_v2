import { readTimeZone } from '~~/server/bootstrap/time-zone'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  return { timeZone: readTimeZone() }
})
