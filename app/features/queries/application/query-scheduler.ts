/** Bound concurrent panel requests across runners; cancelled queued work never reaches HTTP. */
export class QueryScheduler {
  private active = 0

  private readonly queue: (() => void)[] = []

  constructor(
    private readonly concurrency = 4,
    private readonly limit = 128
  ) {}

  run<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Query cancelled', 'AbortError'))
    }

    if (this.active >= this.concurrency && this.queue.length >= this.limit) {
      return Promise.reject(new Error('Too many pending queries. Try again shortly.'))
    }

    return new Promise<T>((resolve, reject) => {
      let started = false
      const abort = () => {
        if (started) {
          return
        }

        const index = this.queue.indexOf(start)

        if (index >= 0) {
          this.queue.splice(index, 1)
        }

        reject(new DOMException('Query cancelled', 'AbortError'))
      }

      const start = () => {
        started = true
        signal?.removeEventListener('abort', abort)
        this.active++
        Promise.resolve()
          .then(operation)
          .then(resolve, reject)
          .finally(() => {
            this.active--
            this.queue.shift()?.()
          })
      }

      if (this.active < this.concurrency) {
        start()
      } else {
        this.queue.push(start)
        signal?.addEventListener('abort', abort, { once: true })
      }
    })
  }
}

export const queryScheduler = new QueryScheduler()
