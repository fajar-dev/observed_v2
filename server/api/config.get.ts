import { readPublicConfiguration } from '~~/server/bootstrap/public-configuration'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  return readPublicConfiguration()
})
