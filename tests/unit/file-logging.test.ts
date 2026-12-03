import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtemp, readFile, readdir, rm, writeFile, stat, symlink
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DailyFileLogger } from '~~/server/platform/logging/daily-file-logger'
import { readLoggingConfiguration } from '~~/server/bootstrap/logging-configuration'
import { sanitizeLogData } from '~~/server/platform/logging/log-sanitizer'

async function fixture(run: (directory: string) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), 'observed-logging-test-'))

  try {
    await run(directory)
  } finally {
    await rm(directory, {
      recursive: true,
      force: true
    })
  }
}

const settings = (directory: string, overrides = {}) => ({
  enabled: true,
  directory,
  timeZone: 'UTC',
  retentionDays: 30,
  level: 'info' as const,
  ...overrides
})

test('daily file logging is off by default and disabled configuration never touches disk', async () => {
  assert.equal(readLoggingConfiguration({}).enabled, false)
  assert.equal(
    readLoggingConfiguration({
      OBSERVE_LOG_ENABLED: 'false',
      OBSERVE_LOG_LEVEL: 'invalid'
    }).enabled,
    false
  )
  assert.throws(() =>
    readLoggingConfiguration({
      OBSERVE_LOG_ENABLED: 'true',
      OBSERVE_LOG_LEVEL: 'invalid'
    })
  )
  assert.throws(() =>
    readLoggingConfiguration({
      OBSERVE_LOG_ENABLED: 'true',
      OBSERVE_LOG_RETENTION_DAYS: '-1'
    })
  )
  await fixture(async (directory) => {
    const logger = new DailyFileLogger({
      ...settings(join(directory, 'disabled')),
      enabled: false
    })
    logger.write('error', 'disabled.test', { secret: 'never-log' })
    await logger.close()
    assert.deepEqual(await readdir(directory), [])
  })
})

test('daily JSON records append across restarts, rotate by application zone and respect level', async () => {
  await fixture(async (directory) => {
    let time = new Date('2026-11-29T16:59:59Z')
    const config = settings(directory, { timeZone: 'Asia/Jakarta' })
    let logger = new DailyFileLogger(config, () => time)
    logger.write('debug', 'filtered')
    logger.write('info', 'request.completed', {
      text: 'line one\nline two',
      cursor: 123n
    })
    await logger.close()
    logger = new DailyFileLogger(config, () => time)
    logger.write('warn', 'restart.test')
    time = new Date('2026-11-29T17:00:00Z')
    logger.write('info', 'next.day')
    await logger.close()
    assert.deepEqual((await readdir(directory)).sort(), [
      'observed-2026-11-29.log',
      'observed-2026-11-30.log'
    ])
    const rows = (await readFile(join(directory, 'observed-2026-11-29.log'), 'utf8'))
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
    assert.equal(rows.length, 2)
    assert.equal(rows[0].timestamp, '2026-11-29T16:59:59.000Z')
    assert.equal(rows[0].data.text, 'line one\nline two')
    assert.equal(rows[0].data.cursor, '123')
    assert.equal(rows[1].level, 'warn')
    assert.equal((await stat(join(directory, 'observed-2026-11-29.log'))).mode & 0o007, 0)
  })
})

test('retention only removes old owned daily files and zero disables pruning', async () => {
  await fixture(async (directory) => {
    for (const name of [
      'observed-2026-11-01.log',
      'observed-2026-11-28.log',
      'observed-2026-11-29.log',
      'other-2026-11-01.log',
      'observed-2026-99-99.log'
    ]) {
      await writeFile(join(directory, name), '')
    }

    const logger = new DailyFileLogger(
      settings(directory, { retentionDays: 2 }),
      () => new Date('2026-11-29T12:00Z')
    )
    logger.write('info', 'retention.test')
    await logger.close()
    assert.ok(!(await readdir(directory)).includes('observed-2026-11-01.log'))
    assert.ok((await readdir(directory)).includes('observed-2026-11-28.log'))
    assert.ok((await readdir(directory)).includes('other-2026-11-01.log'))
    assert.ok((await readdir(directory)).includes('observed-2026-99-99.log'))
    await writeFile(join(directory, 'observed-2020-01-01.log'), '')
    const keep = new DailyFileLogger(
      settings(directory, { retentionDays: 0 }),
      () => new Date('2026-11-29T12:00Z')
    )
    keep.write('info', 'keep.test')
    await keep.close()
    assert.ok((await readdir(directory)).includes('observed-2020-01-01.log'))
  })
})

test('nested credentials and Error messages never enter file records', async () => {
  await fixture(async (directory) => {
    const logger = new DailyFileLogger(settings(directory), () => new Date('2026-11-29T12:00Z'))
    const error = Object.assign(
      new Error(
        'password=raw-error-password query=private-query\n    at private-message-frame-secret (/tmp/fake:1:1)'
      ),
      {
        code: '28P01'
      }
    )
    logger.write('error', 'failure.test', {
      password: 'secret-pass',
      nested: {
        authorization: 'Bearer secret-token',
        recoveryCodes: ['secret-recovery'],
        body: { mfaCode: '123456' },
        query: 'private-query'
      },
      error
    })
    await logger.close()
    const text = await readFile(join(directory, 'observed-2026-11-29.log'), 'utf8')

    for (const forbidden of [
      'secret-pass',
      'secret-token',
      'secret-recovery',
      'private-query',
      'raw-error-password',
      'private-message-frame-secret',
      '123456'
    ]) {
      assert.ok(!text.includes(forbidden), forbidden)
    }

    assert.equal(JSON.parse(text).data.error.code, '28P01')
    const circular: Record<string, unknown> = {}
    circular.self = circular
    assert.doesNotThrow(() => JSON.stringify(sanitizeLogData(circular)))
  })
})

test('write failures are contained, symlink destinations are not followed, and pending writes flush on shutdown', async () => {
  await fixture(async (directory) => {
    const target = join(directory, 'protected.txt')
    await writeFile(target, 'unchanged')
    await symlink(target, join(directory, 'observed-2026-11-29.log'))
    const failures: string[] = []
    const logger = new DailyFileLogger(
      settings(directory),
      () => new Date('2026-11-29T12:00Z'),
      code => failures.push(code)
    )
    logger.write('error', 'blocked.test')
    await logger.close()
    assert.equal(failures.length, 1)
    assert.equal(await readFile(target, 'utf8'), 'unchanged')
    const working = new DailyFileLogger(
      settings(join(directory, 'working')),
      () => new Date('2026-11-29T12:00Z')
    )

    for (let index = 0; index < 100; index++) {
      working.write('info', 'concurrent.test', { index })
    }

    await working.close()
    const records = (await readFile(join(directory, 'working/observed-2026-11-29.log'), 'utf8'))
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
    assert.deepEqual(
      records.map(record => record.data.index),
      Array.from({ length: 100 }, (_, index) => index)
    )
  })
})

test('queue pressure is bounded and the next successful record reports dropped entries', async () => {
  await fixture(async (directory) => {
    const logger = new DailyFileLogger(settings(directory), () => new Date('2026-11-29T12:00Z'))

    for (let index = 0; index < 5020; index++) {
      logger.write('info', 'queue.test', { index })
    }

    await logger.flush()
    logger.write('info', 'queue.recovered')
    await logger.close()
    const entries = (await readFile(join(directory, 'observed-2026-11-29.log'), 'utf8'))
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
    assert.ok(entries.length <= 5002)
    assert.ok(entries.at(-1).droppedRecords > 0)
  })
})
