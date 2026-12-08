import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createAuthenticationRepository } from '~~/server/bootstrap/authentication'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { AlertHookService } from '~~/server/features/alert-hooks/application/alert-hook.service'
import { migrationFiles } from '~~/server/platform/database/migration-files'
import { PostgresSchemaMigrator } from '~~/server/platform/database/schema-migrator'
import { defaultPanelOptions } from '#shared/domain/panel'
import { CredentialVault } from '~~/server/platform/security/credential-vault'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to an isolated database ending in _test')
}

const conflict = (error: unknown) => (error as { statusCode: number }).statusCode === 409

test('fresh schema initializes all current capabilities and restarts without repairs', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  const concurrent = new PostgresDatabase(connection!)
  let restarted: PostgresDatabase | undefined

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await Promise.all([database.ready(), database.ready(), concurrent.ready()])
    assert.equal(
      (await pool.query('SELECT hash FROM observe.drizzle_migrations')).rows[0].hash,
      migrationFiles()[0]!.hash
    )
    assert.equal(
      (await pool.query('SELECT to_regclass(\'observe.notification_reads\') AS relation')).rows[0]
        .relation,
      null
    )
    const columns = (
      await pool.query(
        `SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='observe'`
      )
    ).rows

    for (const [table, column] of [
      ['users', 'mfa_enabled'],
      ['users', 'realtime_alert_toasts'],
      ['auth_sessions', 'remember_me'],
      ['auth_mfa_challenges', 'remember_me'],
      ['alert_rules', 'email_hook_id'],
      ['alert_rules', 'telegram_hook_id'],
      ['alert_hooks', 'credential_ciphertext']
    ]) {
      assert.ok(columns.some(row => row.table_name === table && row.column_name === column))
    }

    assert.ok(
      !columns.some(row =>
        [
          'created_by',
          'tags',
          'query_scope',
          'notification_scope',
          'chat_id',
          'bot_token_ciphertext'
        ].includes(row.column_name)
      )
    )
    const repository = createResourceRepository(database)
    const dashboard = await repository.create('dashboards', {
      name: 'Service metrics',
      description: '',
      folder: '',
      range: '1h',
      refresh: 15,
      revision: 1,
      appearance: {
        theme: 'midnight',
        imageOpacity: 18,
        surface: { style: 'glass' }
      },
      panels: [
        {
          id: randomUUID(),
          title: 'Sensor plan',
          type: 'sensor-map',
          span: 12,
          dataSourceId: null,
          query: '',
          additionalQueries: [],
          options: {
            ...defaultPanelOptions(),
            imageSource: 'https://example.test/bridge.png',
            sensorMarkers: [
              {
                id: randomUUID(),
                series: 'strain',
                label: 'Pier 1',
                x: 25,
                y: 70
              }
            ]
          }
        },
        {
          id: randomUUID(),
          title: 'Geographic sensor map',
          type: 'sensor-map',
          span: 12,
          dataSourceId: null,
          query: '',
          additionalQueries: [],
          options: {
            ...defaultPanelOptions(),
            mapMode: 'openstreetmap',
            mapViewport: {
              latitude: -6.2,
              longitude: 106.8,
              zoom: 15
            },
            sensorMarkers: [
              {
                id: randomUUID(),
                series: 'strain',
                label: 'Pier 2',
                x: 50,
                y: 50,
                latitude: -6.2,
                longitude: 106.8
              }
            ]
          }
        }
      ]
    })
    const saved = await repository.saveDashboard(dashboard.id, {
      ...dashboard,
      name: 'Updated metrics'
    })
    await database.close()
    restarted = new PostgresDatabase(connection!)
    await restarted.ready()
    const records = createResourceRepository(restarted)
    assert.deepEqual(await records.get('dashboards', dashboard.id), saved)
    assert.equal(saved.panels[1]?.options?.mapMode, 'openstreetmap')
    assert.deepEqual(
      (await records.list('dashboardVersions'))[0]?.snapshot.panels[1]?.options?.mapViewport,
      saved.panels[1]?.options?.mapViewport
    )
    assert.equal((await records.list('dashboardVersions'))[0]?.snapshot.name, 'Service metrics')
    assert.deepEqual(
      (await records.get('dashboards', dashboard.id)).appearance,
      dashboard.appearance
    )
    assert.deepEqual(
      (await records.list('dashboardVersions'))[0]?.snapshot.appearance,
      dashboard.appearance
    )
    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.drizzle_migrations'))
        .rows[0].count,
      migrationFiles().length
    )
  } finally {
    await concurrent.close()
    await restarted?.close()
    await database.close().catch(() => {})
    await pool.end()
  }
})

test('relational application CRUD, foreign keys, snapshots and concurrent revision protection', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  const repository = createResourceRepository(database)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    const vault = new CredentialVault(randomBytes(32).toString('base64'))
    const sources = new DataSourceService(repository, vault, {
      query: async () => ({
        rows: [{ value: 42 }],
        columns: ['value'],
        duration: 1,
        truncated: false
      })
    })
    const email = new AlertHookService(
      repository,
      vault,
      {
        send: async () => {},
        verify: async () => {}
      },
      {
        send: async () => {},
        verify: async () => {}
      }
    )
    const source = await sources.saveSource({
      name: 'Metrics',
      url: 'http://influx.example.test:8086',
      queryLanguage: 'flux',
      organization: 'test',
      database: 'metrics',
      secret: 'private-source-token'
    })
    const destination = await email.save({
      type: 'email',
      recipients: ['analyst@example.test'],

      name: 'Operations',
      host: 'smtp.example.test',
      port: 587,
      security: 'starttls',
      username: 'alerts@example.test',
      password: 'private-smtp-password',
      fromAddress: 'alerts@example.test',
      fromName: 'Observed'
    })
    const telegramDestination = await email.save({
      type: 'telegram',
      name: 'Monitoring bot',
      botToken: '123456789:EXAMPLE_TOKEN_NOT_VALID_1234567890',
      chatIds: ['-1001234567890', '@example_channel']
    })
    assert.equal(telegramDestination.hasSecret, true)
    assert.equal('botToken' in telegramDestination, false)
    await email.validate({
      method: 'both',
      emailHookId: destination.id,
      telegramHookId: telegramDestination.id
    })
    assert.equal(source.hasSecret, true)
    assert.equal(destination.hasSecret, true)
    assert.equal('ciphertext' in source, false)
    const stored = await pool.query('SELECT credential_ciphertext FROM observe.data_sources')
    assert.notEqual(stored.rows[0].credential_ciphertext, 'private-source-token')
    const sectionId = randomUUID()
    const dashboard = await repository.create('dashboards', {
      name: 'Overview',
      description: '',
      folder: 'Infrastructure',
      range: '1h',
      refresh: 15,
      revision: 1,
      sections: [
        {
          id: sectionId,
          title: 'Hosts',
          y: 0,
          collapsed: true
        }
      ],
      panels: [
        {
          id: randomUUID(),
          title: 'CPU',
          type: 'line',
          span: 6,
          sectionId,
          y: 1,
          dataSourceId: source.id,
          query: 'cpu',
          additionalQueries: []
        }
      ]
    })
    const storedDashboard = await repository.get('dashboards', dashboard.id)
    assert.equal(storedDashboard.sections?.[0]?.collapsed, true)
    assert.equal(storedDashboard.panels[0]?.sectionId, sectionId)
    assert.equal((await repository.list('dashboardFolders'))[0]?.name, 'Infrastructure')
    assert.equal(await repository.isReferenced('dataSources', source.id), true)
    await assert.rejects(repository.delete('dataSources', source.id), conflict)
    const revised = await repository.saveDashboard(dashboard.id, {
      ...dashboard,
      name: 'Updated'
    })
    assert.equal(revised.revision, 2)
    assert.equal((await repository.list('dashboardVersions'))[0]?.snapshot.name, 'Overview')
    await assert.rejects(
      repository.saveDashboard(dashboard.id, {
        ...dashboard,
        name: 'Stale'
      }),
      conflict
    )
    const writes = await Promise.allSettled([
      repository.saveDashboard(dashboard.id, {
        ...revised,
        name: 'First write'
      }),
      repository.saveDashboard(dashboard.id, {
        ...revised,
        name: 'Second write'
      })
    ])
    assert.equal(writes.filter(result => result.status === 'fulfilled').length, 1)
    assert.equal(
      writes.filter(result => result.status === 'rejected' && conflict(result.reason)).length,
      1
    )
    const rule = await repository.create('alertRules', {
      name: 'CPU above 80',
      dataSourceId: source.id,
      query: 'cpu',
      range: '5m',
      enabled: true,
      interval: 60,
      threshold: 80,
      operator: 'gt',
      reducer: 'last',
      field: 'value',
      delivery: {
        method: 'both',
        emailHookId: destination.id,
        telegramHookId: telegramDestination.id
      }
    })
    assert.equal((await repository.dueAlerts(new Date(Date.now() + 1000))).length, 1)
    await assert.rejects(repository.delete('alertHooks', destination.id), conflict)
    await assert.rejects(repository.delete('alertHooks', telegramDestination.id), conflict)
    await repository.update('alertRules', rule.id, {
      evaluation: {
        state: 'normal',
        value: 10,
        time: new Date().toISOString()
      }
    })
    assert.equal((await repository.dueAlerts(new Date())).length, 0)
    const folders = await repository.list('dashboardFolders')
    await assert.rejects(repository.delete('dashboardFolders', folders[0]!.id), conflict)
    await repository.delete('alertRules', rule.id)
    await repository.delete('dashboards', dashboard.id)
    assert.equal((await repository.list('dashboardVersions')).length, 0)
    await repository.delete('dataSources', source.id)
    await repository.delete('alertHooks', destination.id)
    await repository.delete('alertHooks', telegramDestination.id)
    await repository.delete('dashboardFolders', folders[0]!.id)
    assert.deepEqual(await repository.list('dataSources'), [])
  } finally {
    await database.close()
    await pool.end()
  }
})

test('failed migrations roll back their DDL and marker and can be retried without losing records', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const baseline = new PostgresDatabase(connection!)
  const pending = {
    folderMillis: migrationFiles().at(-1)!.folderMillis + 1,
    hash: 'rollback-test',
    bps: true,
    sql: ['-- Custom SQL migration file, put your code below! --']
  }
  const database = new PostgresDatabase(
    connection!,
    undefined,
    undefined,
    new PostgresSchemaMigrator([...migrationFiles(), pending])
  )

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await baseline.ready()
    const repository = createResourceRepository(baseline)
    const dashboard = await repository.create('dashboards', {
      name: 'Retained through failed migration',
      description: '',
      folder: '',
      range: '1h',
      refresh: 0,
      revision: 1,
      panels: []
    })
    await assert.rejects(database.ready(), { statusCode: 503 })
    assert.deepEqual(await repository.get('dashboards', dashboard.id), dashboard)
    pending.sql = ['CREATE TABLE observe.migration_probe(id integer); SELECT 1/0;']
    await assert.rejects(database.ready(), { statusCode: 503 })
    assert.equal(
      (await pool.query('SELECT to_regclass(\'observe.migration_probe\') AS relation')).rows[0]
        .relation,
      null
    )
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::integer AS count FROM observe.drizzle_migrations WHERE created_at=$1',
          [pending.folderMillis]
        )
      ).rows[0].count,
      0
    )
    assert.deepEqual(await repository.get('dashboards', dashboard.id), dashboard)
    pending.sql = ['CREATE TABLE observe.migration_probe(id integer);']
    await database.ready()
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::integer AS count FROM observe.drizzle_migrations WHERE created_at=$1',
          [pending.folderMillis]
        )
      ).rows[0].count,
      1
    )
    assert.deepEqual(await repository.get('dashboards', dashboard.id), dashboard)
  } finally {
    await database.close()
    await baseline.close()
    await pool.end()
  }
})

test('unknown migration history fails without changing application records', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const baseline = new PostgresDatabase(connection!)
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await baseline.ready()
    const id = randomUUID()
    await pool.query(
      'INSERT INTO observe.users(id,email,name,role) VALUES($1,\'retained@example.test\',\'Retained\',\'viewer\')',
      [id]
    )
    await pool.query(
      'INSERT INTO observe.drizzle_migrations(hash,created_at) VALUES (\'unknown-release\',9999999999999)'
    )
    await assert.rejects(database.ready(), { statusCode: 503 })
    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.users WHERE id=$1', [id]))
        .rows[0].count,
      1
    )
    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.drizzle_migrations'))
        .rows[0].count,
      migrationFiles().length + 1
    )
  } finally {
    await database.close()
    await baseline.close()
    await pool.end()
  }
})

test('session lifetime migration preserves existing sessions and revocations without an age deadline', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const previous = new PostgresDatabase(
    connection!,
    undefined,
    undefined,
    new PostgresSchemaMigrator(migrationFiles().slice(0, 1))
  )
  const current = new PostgresDatabase(connection!)
  const userId = randomUUID()
  const activeId = randomUUID()
  const expiredId = randomUUID()
  const revokedId = randomUUID()

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await previous.ready()
    await pool.query(
      'INSERT INTO observe.users(id,email,name,role) VALUES($1,\'migration@example.test\',\'Migration user\',\'viewer\')',
      [userId]
    )
    await pool.query(
      `INSERT INTO observe.auth_sessions(id,user_id,created_at,expires_at,revoked_at,user_agent)
       VALUES($1,$4,now()-interval '29 days',now()+interval '1 day',null,'Active'),
             ($2,$4,now()-interval '31 days',now()-interval '1 day',null,'Expired'),
             ($3,$4,now(),now()+interval '30 days','2026-01-01T00:00:00Z','Revoked')`,
      [activeId, expiredId, revokedId, userId]
    )
    await pool.query(
      'INSERT INTO observe.auth_refresh_tokens(token_hash,session_id) VALUES(\'retained-token-hash\',$1)',
      [activeId]
    )
    await current.ready()
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS total FROM information_schema.columns WHERE table_schema=\'observe\' AND table_name=\'auth_sessions\' AND column_name=\'expires_at\''
        )
      ).rows[0].total,
      0
    )
    const rows = (await pool.query('SELECT id,revoked_at FROM observe.auth_sessions')).rows
    assert.equal(rows.length, 3)
    assert.equal(rows.find(row => row.id === activeId).revoked_at, null)
    assert.equal(rows.find(row => row.id === expiredId).revoked_at, null)
    assert.equal(
      rows.find(row => row.id === revokedId).revoked_at.toISOString(),
      '2026-01-01T00:00:00.000Z'
    )
    assert.equal(
      (await pool.query('SELECT token_hash FROM observe.auth_refresh_tokens')).rows[0].token_hash,
      'retained-token-hash'
    )
    const sessions = createAuthenticationRepository(current)
    assert.equal((await sessions.sessionUser(userId, activeId))?.id, userId)
    assert.equal((await sessions.sessionUser(userId, expiredId))?.id, userId)
    assert.equal(await sessions.sessionUser(userId, revokedId), undefined)
  } finally {
    await previous.close()
    await current.close()
    await pool.end()
  }
})
