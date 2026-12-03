import specification from 'raw:../../swagger.yml'

/** Serve the committed contract without reading deployment files or initializing application services. */
export default defineEventHandler((event) => {
  setResponseHeaders(event, {
    'Content-Type': 'application/yaml; charset=utf-8',
    'Content-Disposition': 'inline; filename="swagger.yml"',
    'Cache-Control': 'no-cache'
  })

  return specification
})
