/** Short local chime; audio is unlocked only by interaction and never queued for later playback. */
export class NotificationSound {
  private context?: AudioContext

  private lastPlayed = -Infinity

  private readonly voices = new Set<{
    oscillator: OscillatorNode
    gain: GainNode
  }>()

  constructor(private readonly createContext: () => AudioContext | undefined) {}

  async unlock(): Promise<boolean> {
    try {
      const context = (this.context ??= this.createContext())

      if (!context) {
        return false
      }

      if (context.state !== 'running') {
        await context.resume()
      }

      return this.context === context && context.state === 'running'
    } catch {
      return false
    }
  }

  play(): boolean {
    const context = this.context

    if (!context || context.state !== 'running' || context.currentTime - this.lastPlayed < 0.8) {
      return false
    }

    try {
      this.lastPlayed = context.currentTime

      for (const [frequency, offset] of [
        [660, 0],
        [880, 0.14]
      ] as const) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const voice = {
          oscillator,
          gain
        }
        const start = context.currentTime + 0.01 + offset
        this.voices.add(voice)
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.09, start + 0.015)
        gain.gain.linearRampToValueAtTime(0, start + 0.2)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.onended = () => {
          oscillator.disconnect()
          gain.disconnect()
          this.voices.delete(voice)
        }

        oscillator.start(start)
        oscillator.stop(start + 0.21)
      }

      return true
    } catch {
      this.stop()

      return false
    }
  }

  async preview(): Promise<boolean> {
    return (await this.unlock()) && this.play()
  }

  stop() {
    for (const { oscillator, gain } of this.voices) {
      oscillator.onended = null

      try {
        oscillator.stop()
      } catch {
        // A completed oscillator may already be stopped.
      }

      oscillator.disconnect()
      gain.disconnect()
    }

    this.voices.clear()
    this.lastPlayed = -Infinity
  }

  dispose() {
    this.stop()
    const context = this.context
    this.context = undefined
    void context?.close().catch(() => {})
  }
}
