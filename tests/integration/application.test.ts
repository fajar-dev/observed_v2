import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { SmtpAccountService } from '~~/server/features/smtp-accounts/application/smtp-account.service'
import { CredentialVault } from '~~/server/platform/security/credential-vault'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to an isolated database ending in _test')
}

const conflict = (error: unknown) => (error as { statusCode: number }).statusCode === 409

test('fresh schema initializes all current capabilities and restarts without repairs', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  let restarted: PostgresDatabase | undefined

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await Promise.all([database.ready(), database.ready()])
    assert.deepEqual((await pool.query('SELECT version FROM observe.schema_migrations')).rows, [
      { version: 1 }
    ])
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
      ['dashboards', 'created_by'],
      ['alert_rules', 'smtp_account_id']
    ]) {
      assert.ok(columns.some(row => row.table_name === table && row.column_name === column))
    }

    assert.ok(
      !columns.some(row =>
        ['tags', 'query_scope', 'notification_scope', 'chat_id', 'bot_token_ciphertext'].includes(
          row.column_name
        )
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
      panels: []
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
    assert.equal((await records.versions(dashboard.id))[0]?.snapshot.name, 'Service metrics')
    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.schema_migrations')).rows[0]
        .count,
      1
    )
  } finally {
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
    const email = new SmtpAccountService(repository, vault, {
      send: async () => {},
      verify: async () => {}
    })
    const source = await sources.saveSource({
      name: 'Metrics',
      url: 'http://influx.example.test:8086',
      queryLanguage: 'flux',
      organization: 'test',
      database: 'metrics',
      secret: 'private-source-token'
    })
    const destination = await email.save({
      name: 'Operations',
      host: 'smtp.example.test',
      port: 587,
      security: 'starttls',
      username: 'alerts@example.test',
      password: 'private-smtp-password',
      fromAddress: 'alerts@example.test',
      fromName: 'Observed'
    })
    assert.equal(source.hasSecret, true)
    assert.equal(destination.hasPassword, true)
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
    assert.equal((await repository.versions(dashboard.id))[0]?.snapshot.name, 'Overview')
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
      smtpAccountId: destination.id,
      emailRecipients: ['analyst@example.test']
    })
    assert.equal((await repository.dueAlerts(new Date(Date.now() + 1000))).length, 1)
    await assert.rejects(repository.delete('smtpAccounts', destination.id), conflict)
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
    assert.equal((await repository.versions(dashboard.id)).length, 0)
    await repository.delete('dataSources', source.id)
    await repository.delete('smtpAccounts', destination.id)
    await repository.delete('dashboardFolders', folders[0]!.id)
    assert.deepEqual(await repository.list('dataSources'), [])
  } finally {
    await database.close()
    await pool.end()
  }
})
