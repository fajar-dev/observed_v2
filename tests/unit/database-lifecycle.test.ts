import { test } from 'node:test'
import assert from 'node:assert/strict'
import type pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { databaseFailure } from '~~/server/platform/database/database-error'
import { ApplicationError } from '~~/server/domain/application-error'

function harness() {
  const releases: boolean[] = []
  const calls: string[] = []
  let query: (sql: string) => Promise<unknown> = async () => ({
    rows: []
  })
  const client = {
    query: async (statement: string | { text: string }) => {
      const sql = typeof statement === 'string' ? statement : statement.text
      calls.push(sql)

      return query(sql)
    },
    release: (discard: boolean) => {
      releases.push(discard)
    }
  }
  const pool = {
    connect: async () => client,
    on: () => {},
    end: async () => {}
  } as unknown as pg.Pool

  return {
    database: new PostgresDatabase('postgresql://unused.test/observed_test', () => pool),
    calls,
    releases,
    setQuery: (handler: typeof query) => {
      query = handler
    }
  }
}

test('failed rollback preserves the application failure and discards the connection', async () => {
  const fixture = harness()
  const original = new ApplicationError({
    statusCode: 409,
    statusMessage: 'The dashboard changed'
  })
  fixture.setQuery(async (sql) => {
    if (sql === 'ROLLBACK') {
      throw new Error('Connection lost')
    }

    return { rows: [] }
  })
  await assert.rejects(
    fixture.database.transaction(async () => {
      throw original
    }, false),
    error => error === original
  )
  assert.deepEqual(fixture.releases, [true])
  await fixture.database.close()
})

test('failed advisory unlock discards the connection without losing the completed action', async () => {
  const fixture = harness()
  await fixture.database.ready()
  fixture.releases.length = 0
  fixture.setQuery(async (sql) => {
    if (sql.includes('pg_advisory_unlock')) {
      throw new Error('Connection lost')
    }

    return { rows: [{ locked: true }] }
  })
  assert.equal(await fixture.database.withLock('alert:test', async () => 'saved'), 'saved')
  assert.deepEqual(fixture.releases, [true])
  await fixture.database.close()
})

test('lock contention never runs the action and a successful unlock permits connection reuse', async () => {
  const fixture = harness()
  await fixture.database.ready()
  fixture.releases.length = 0
  fixture.setQuery(async () => ({ rows: [{ locked: false }] }))
  assert.equal(
    await fixture.database.withLock('alert:test', async () => assert.fail('Locked elsewhere')),
    undefined
  )
  assert.deepEqual(fixture.releases, [false])
  fixture.setQuery(async () => ({
    rows: [
      {
        locked: true,
        unlocked: true
      }
    ]
  }))
  assert.equal(await fixture.database.withLock('alert:test', async () => 42), 42)
  assert.deepEqual(fixture.releases, [false, false])
  await fixture.database.close()
})

test('database error mapping handles absent errors and never exposes driver messages', () => {
  assert.equal((databaseFailure(null) as ApplicationError).statusCode, 503)
  const mapped = databaseFailure({
    code: '23505',
    message: 'private database detail'
  }) as ApplicationError
  const wrapped = databaseFailure({
    cause: {
      code: '23503',
      message: 'private SQL and parameters'
    }
  }) as ApplicationError
  assert.equal(wrapped.statusCode, 409)
  assert.doesNotMatch(wrapped.message, /private SQL|parameters/)
  assert.equal(mapped.statusCode, 409)
  assert.doesNotMatch(mapped.message, /private database detail/)
})
