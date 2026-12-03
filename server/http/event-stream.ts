import { sendStream, setResponseHeaders } from 'h3'
import type { H3Event } from 'h3'

/** HTTP lifecycle and backpressure stay outside feature controllers and application services. */
export function sendEventStream<T>(
  event: H3Event,
  read: () => Promise<T>,
  options: {
    event: string
    interval: number
  }
) {
  const encoder = new TextEncoder()
  let closed = false
  let running = false
  let signature = ''
  let controller: ReadableStreamDefaultController<Uint8Array>

  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no'
  })

  function stop() {
    if (closed) {
      return
    }

    closed = true
    clearInterval(timer)
    event.node.res.off('close', stop)

    try {
      controller.close()
    } catch {
      /* The reader may already have cancelled the response. */
    }
  }

  async function tick() {
    if (closed || running || (controller.desiredSize ?? 0) <= 0) {
      return
    }

    running = true

    try {
      const update = await read()

      if (closed) {
        return
      }

      const next = JSON.stringify(update)
      const frame =
        next !== signature ? `event: ${options.event}\ndata: ${next}\n\n` : ': heartbeat\n\n'
      controller.enqueue(encoder.encode(frame))
      signature = next
    } catch {
      stop()
    } finally {
      running = false
    }
  }

  const stream = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value
    },
    cancel() {
      stop()
    }
  })
  event.node.res.on('close', stop)
  const timer = setInterval(() => {
    void tick()
  }, options.interval)
  void tick()

  return sendStream(event, stream).catch((error: unknown) => {
    stop()

    if ((error as { name?: string }).name !== 'AbortError') {
      throw error
    }
  })
}
