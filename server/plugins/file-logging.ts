import { externalPrincipal } from '~~/server/http/authentication'
import { randomUUID } from 'node:crypto'
import { getMethod, getRequestURL, getResponseStatus, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import { getApplicationLogger } from '~~/server/bootstrap/logging'

/** Route templates avoid storing query parameters, identifiers in unknown URLs, or OAuth codes. */
function routeName(event: H3Event) {
  const route = event.context.matchedRoute?.path

  if (typeof route === 'string') {
    return route
  }

  const path = getRequestURL(event).pathname

  if (path === '/health') {
    return path
  }

  return path.startsWith('/api/') ? '/api/[unmatched]' : '/[unmatched]'
}

export default defineNitroPlugin((app) => {
  const logger = getApplicationLogger()

  if (!logger.enabled) {
    return
  }

  const requests = new WeakMap<
    H3Event,
    {
      id: string
      started: number
    }
  >()
  logger.write('info', 'application.started')

  // The installed Bun preset does not install Nitro's Node shutdown handler.
  if (process.versions.bun && !import.meta.dev) {
    let stopping = false
    const stop = () => {
      if (stopping) {
        return
      }

      stopping = true
      const timeout = setTimeout(() => {
        console.error('Observed logging shutdown timed out.')
        process.exit(1)
      }, 25000)
      timeout.unref()
      void (async () => {
        let code = 0

        try {
          await app.hooks.callHook('close')
        } catch (error) {
          code = 1
          logger.write('error', 'application.shutdown_failed', { error })
        } finally {
          logger.write('info', 'application.stopped')
          await logger.close()
          clearTimeout(timeout)
          process.exit(code)
        }
      })()
    }

    process.on('SIGTERM', stop)
    process.on('SIGINT', stop)
  }

  const completed = new WeakSet<H3Event>()

  function complete(event: H3Event, aborted = false) {
    if (completed.has(event)) {
      return
    }

    completed.add(event)
    const request = requests.get(event)
    const status = getResponseStatus(event)
    const principal = event.context.principal
    const id = event.context.params?.id
    logger.write(
      status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
      'http.request.completed',
      {
        requestId: request?.id,
        method: getMethod(event),
        route: routeName(event),
        status,
        durationMs: Math.max(
          0,
          Math.round((performance.now() - (request?.started ?? performance.now())) * 100) / 100
        ),
        userId: principal?.user.id,
        role: externalPrincipal(event) ? 'admin' : principal?.user.role,
        ...(externalPrincipal(event)
          ? {
              authentication: 'apiKey',
              actor: 'External System'
            }
          : {}),
        resourceId:
          typeof id === 'string'
          && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
            ? id
            : undefined,
        ...(aborted ? { aborted: true } : {})
      }
    )
  }

  app.hooks.hook('request', (event) => {
    const request = {
      id: randomUUID(),
      started: performance.now()
    }
    requests.set(event, request)
    setResponseHeader(event, 'X-Request-ID', request.id)
    // Nitro's error handler can finish the response without its afterResponse hook.
    event.node.res.once('finish', () => complete(event))
    event.node.res.once('close', () => complete(event, !event.node.res.writableFinished))
    logger.write('debug', 'http.request.started', {
      requestId: request.id,
      method: getMethod(event)
    })
  })
  app.hooks.hook('afterResponse', event => complete(event))
  app.hooks.hook('error', (error, context) => {
    const status = (error as { statusCode?: number }).statusCode
    logger.write(status && status < 500 ? 'warn' : 'error', 'application.error', {
      requestId: context.event ? requests.get(context.event)?.id : undefined,
      route: context.event ? routeName(context.event) : undefined,
      error
    })
  })
})
