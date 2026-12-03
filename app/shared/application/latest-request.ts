/** Cancels superseded work and prevents stale results or failures from reaching consumers. */
export class LatestRequest {
  private generation = 0

  private controller?: AbortController

  get running() {
    return this.controller !== undefined
  }

  cancel() {
    this.generation++
    this.controller?.abort()
    this.controller = undefined
  }

  async run<T>(execute: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    this.cancel()
    const generation = this.generation
    const controller = new AbortController()
    this.controller = controller

    try {
      const value = await execute(controller.signal)

      return generation === this.generation ? value : undefined
    } catch (error) {
      if (generation !== this.generation || controller.signal.aborted) {
        return undefined
      }

      throw error
    } finally {
      if (generation === this.generation) {
        this.controller = undefined
      }
    }
  }
}
