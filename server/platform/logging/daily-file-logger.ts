import { constants } from 'node:fs'
import { mkdir, open, readdir, unlink } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { join } from 'node:path'
import { hostname } from 'node:os'
import type { ApplicationLogger, LogLevel, LoggingConfiguration } from '~~/server/domain/logging'
import { sanitizeLogData } from './log-sanitizer'

const priority: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
}
const maxQueue = 5000

type Entry = {
  day: string
  line: string
}

export class DailyFileLogger implements ApplicationLogger {
  private readonly queue: Entry[] = []

  private pending?: Promise<void>

  private handle?: FileHandle

  private day = ''

  private closed = false

  private initialized = false

  private retryAfter = 0

  private dropped = 0

  private readonly calendar: Intl.DateTimeFormat

  constructor(
    readonly configuration: LoggingConfiguration,
    private readonly now: () => Date = () => new Date(),
    private readonly reportFailure: (code: string) => void = code =>
      console.error(
        'Observed file logging unavailable (' + code + '); check log storage and permissions.'
      )
  ) {
    this.calendar = new Intl.DateTimeFormat('en-CA', {
      timeZone: configuration.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  }

  get enabled() {
    return this.configuration.enabled
  }

  write(level: LogLevel, event: string, data: Record<string, unknown> = {}) {
    if (!this.enabled || this.closed || priority[level] < priority[this.configuration.level]) {
      return
    }

    const time = this.now()

    if (this.queue.length >= maxQueue || time.getTime() < this.retryAfter) {
      this.dropped++

      return
    }

    const parts = Object.fromEntries(
      this.calendar.formatToParts(time).map(part => [part.type, part.value])
    )
    const day = parts.year + '-' + parts.month + '-' + parts.day
    const line =
      JSON.stringify({
        timestamp: time.toISOString(),
        level,
        service: 'observed',
        event,
        pid: process.pid,
        instance: hostname(),
        ...(this.dropped ? { droppedRecords: this.dropped } : {}),
        data: sanitizeLogData(data)
      }) + '\n'
    this.dropped = 0
    this.queue.push({
      day,
      line
    })
    this.startDrain()
  }

  private startDrain() {
    this.pending ??= this.drain().finally(() => {
      this.pending = undefined

      if (this.queue.length) {
        this.startDrain()
      }
    })
  }

  private async drain() {
    while (this.queue.length) {
      const entry = this.queue.shift()!

      try {
        if (!this.initialized) {
          await mkdir(this.configuration.directory, {
            recursive: true,
            mode: 0o750
          })
          this.initialized = true
        }

        if (this.day !== entry.day || !this.handle) {
          await this.handle?.close()
          this.handle = undefined
          this.handle = await open(
            join(this.configuration.directory, 'observed-' + entry.day + '.log'),
            constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | constants.O_NOFOLLOW,
            0o640
          )
          this.day = entry.day
          await this.prune(entry.day)
        }

        await this.handle.writeFile(entry.line, 'utf8')
      } catch (error) {
        this.dropped += this.queue.length + 1
        this.queue.length = 0
        this.retryAfter = this.now().getTime() + 30000
        await this.handle?.close().catch(() => {})
        this.handle = undefined
        const code = (error as NodeJS.ErrnoException)?.code
        this.reportFailure(
          typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : 'WRITE_FAILED'
        )
      }
    }
  }

  private async prune(day: string) {
    if (!this.configuration.retentionDays) {
      return
    }

    const cutoff = new Date(
      Date.parse(day + 'T00:00:00Z') - (this.configuration.retentionDays - 1) * 86400000
    )
      .toISOString()
      .slice(0, 10)

    for (const entry of await readdir(this.configuration.directory, { withFileTypes: true })) {
      const match = /^observed-(\d{4}-\d{2}-\d{2})\.log$/.exec(entry.name)

      if (
        entry.isFile()
        && match
        && Number.isFinite(Date.parse(match[1]! + 'T00:00:00Z'))
        && new Date(match[1]! + 'T00:00:00Z').toISOString().slice(0, 10) === match[1]
        && match[1]! < cutoff
      ) {
        await unlink(join(this.configuration.directory, entry.name)).catch(
          (error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') {
              throw error
            }
          }
        )
      }
    }
  }

  async flush() {
    while (this.pending) {
      await this.pending
    }
  }

  async close() {
    this.closed = true
    await this.flush()
    await this.handle?.close().catch(() => {})
    this.handle = undefined
  }
}
