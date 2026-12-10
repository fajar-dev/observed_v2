import type { ChartDataInput, PackedSeries } from '../application/chart-data'
import { prepareChartData, serializableChartInput } from '../application/chart-data'

type Job = {
  owner: symbol
  input: ChartDataInput
  complete: (series: PackedSeries[]) => void
  failed: () => void
}
type Slot = {
  worker: Worker
  job?: Job
}

/** Share a bounded worker fleet across every panel and retain only each owner's newest pending job. */
export class ChartWorkerPool {
  private readonly owners = new Set<symbol>()

  private readonly queue = new Map<symbol, Job>()

  private readonly slots: Slot[] = []

  private unavailable = false

  constructor(
    private readonly createWorker: () => Worker,
    private readonly concurrency = 2
  ) {}

  acquire() {
    const owner = Symbol('chart')
    this.owners.add(owner)

    return {
      submit: (
        input: ChartDataInput,
        complete: Job['complete'],
        failed: Job['failed'] = () => {}
      ) => {
        if (!this.owners.has(owner)) {
          return
        }

        this.queue.set(owner, {
          owner,
          input,
          complete,
          failed
        })
        this.drain()
      },
      cancel: () => this.queue.delete(owner),
      dispose: () => {
        this.queue.delete(owner)
        this.owners.delete(owner)

        if (!this.owners.size) {
          for (const slot of this.slots) {
            slot.worker.terminate()
          }

          this.slots.length = 0
        }
      }
    }
  }

  private drain() {
    while (this.queue.size) {
      const available = this.slots.find(slot => !slot.job)

      if (!available && this.slots.length >= this.concurrency) {
        return
      }

      const job = this.queue.values().next().value!
      this.queue.delete(job.owner)

      if (this.unavailable) {
        this.complete(job)
        continue
      }

      let slot = available

      if (!slot) {
        try {
          slot = { worker: this.createWorker() }
          this.slots.push(slot)
          const current = slot
          current.worker.onmessage = (event: MessageEvent<{ series?: PackedSeries[] }>) => {
            const completed = current.job
            current.job = undefined

            if (completed && this.owners.has(completed.owner)) {
              this.complete(
                completed,
                Array.isArray(event.data?.series) ? event.data.series : undefined
              )
            }

            this.drain()
          }

          current.worker.onerror = (event) => {
            event.preventDefault()
            this.fail(current)
          }

          current.worker.onmessageerror = () => this.fail(current)
        } catch {
          this.unavailable = true
          this.complete(job)
          continue
        }
      }

      slot.job = job

      try {
        slot.worker.postMessage(serializableChartInput(job.input))
      } catch {
        this.fail(slot)
      }
    }
  }

  private complete(job: Job, series?: PackedSeries[]) {
    if (!this.owners.has(job.owner)) {
      return
    }

    try {
      job.complete(series ?? prepareChartData(serializableChartInput(job.input)))
    } catch {
      job.failed()
    }
  }

  private fail(slot: Slot) {
    const index = this.slots.indexOf(slot)

    if (index < 0) {
      return
    }

    this.unavailable = true
    const job = slot.job
    slot.worker.terminate()
    this.slots.splice(index, 1)

    if (job && this.owners.has(job.owner)) {
      this.complete(job)
    }

    this.drain()
  }
}

export const chartWorkerPool = new ChartWorkerPool(
  () => new Worker(new URL('../workers/chart-data.worker.ts', import.meta.url), { type: 'module' })
)
