import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { SmtpAccountService } from '~~/server/features/email/application/smtp-account.service'
import { CredentialVault } from '~~/server/platform/security/credential-vault'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to an isolated database ending in _test')
}

const conflict = (error: unknown) => (error as { statusCode: number }).statusCode === 409

test('dashboard metadata migration removes legacy tags while preserving resources and revisions', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  let upgraded: PostgresDatabase | undefined

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const repository = createResourceRepository(database)
    const dashboard = await repository.create('dashboards', {
      name: 'Service metrics',
      description: 'Preserved description',
      folder: 'Operations',
      range: '1h',
      refresh: 15,
      revision: 1,
      panels: []
    })
    const saved = await repository.saveDashboard(dashboard.id, {
      ...dashboard,
      name: 'Updated metrics'
    })
    await pool.query(`
      DELETE FROM observe.schema_migrations WHERE version=15;
      ALTER TABLE observe.dashboards ADD COLUMN tags jsonb NOT NULL DEFAULT '[]';
      UPDATE observe.dashboards SET tags='["legacy"]', definition=definition || '{"tags":["legacy"]}'::jsonb;
      UPDATE observe.dashboard_versions SET snapshot=snapshot || '{"tags":["legacy"]}'::jsonb;
    `)
    await database.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const restored = createResourceRepository(upgraded)
    const current = await restored.get('dashboards', dashboard.id)
    const versions = await restored.versions(dashboard.id)
    assert.deepEqual(current, saved)
    assert.equal(versions.length, 1)
    assert.equal(versions[0]!.snapshot.name, 'Service metrics')
    assert.equal(Object.hasOwn(versions[0]!.snapshot, 'tags'), false)
    assert.equal(
      (
        await pool.query(`SELECT 1 FROM information_schema.columns
      WHERE table_schema='observe' AND table_name='dashboards' AND column_name='tags'`)
      ).rowCount,
      0
    )
    assert.equal(
      (await pool.query('SELECT 1 FROM observe.dashboards WHERE definition ? \'tags\'')).rowCount,
      0
    )
    assert.equal(
      (await pool.query('SELECT version FROM observe.schema_migrations WHERE version=15')).rowCount,
      1
    )
    await upgraded.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const restarted = createResourceRepository(upgraded)
    assert.deepEqual(await restarted.get('dashboards', dashboard.id), current)
    assert.deepEqual(await restarted.versions(dashboard.id), versions)
    const revised = await restarted.saveDashboard(dashboard.id, {
      ...current,
      name: 'After migration'
    })
    assert.equal(revised.revision, 3)
    assert.equal(Object.hasOwn(revised, 'tags'), false)
  } finally {
    await upgraded?.close()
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

test('email migration discards the retired channel while preserving rules, encrypted sources and identity', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  let upgraded: PostgresDatabase | undefined

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const records = createResourceRepository(database)
    const source = await records.create('dataSources', {
      name: 'Metrics',
      url: 'http://influx.example.test',
      queryLanguage: 'flux',
      database: 'metrics',
      ciphertext: 'encrypted-source'
    })
    const rule = await records.create('alertRules', {
      name: 'Latency',
      dataSourceId: source.id,
      query: 'latency',
      range: '1h',
      enabled: false,
      interval: 60,
      smtpAccountId: null,
      emailRecipients: [],
      operator: 'gt',
      reducer: 'last',
      field: '_value',
      threshold: 0.5,
      notificationFiring: true
    })
    const userId = randomUUID()
    await pool.query(
      'INSERT INTO observe.users(id,email,name,role) VALUES($1,\'existing@example.test\',\'Existing\',\'admin\')',
      [userId]
    )
    await pool.query(`DELETE FROM observe.schema_migrations WHERE version=11;
      ALTER TABLE observe.alert_rules DROP COLUMN smtp_account_id;
      CREATE TABLE observe.telegram_destinations(id uuid PRIMARY KEY);
      CREATE TABLE observe.alert_rule_destinations(alert_rule_id uuid REFERENCES observe.alert_rules(id), telegram_destination_id uuid REFERENCES observe.telegram_destinations(id));
      UPDATE observe.alert_rules SET configuration=configuration || '{"telegramDestinationIds":["old-id"]}'::jsonb, runtime=runtime || '{"notifiedDestinations":["old-id"]}'::jsonb;`)
    await database.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const updated = await createResourceRepository(upgraded).get('alertRules', rule.id)
    assert.deepEqual(updated.emailRecipients, [])
    assert.equal(updated.smtpAccountId, null)
    assert.equal(updated.notificationFiring, true)
    assert.equal('telegramDestinationIds' in updated, false)
    assert.equal('notifiedDestinations' in updated, false)
    assert.equal(
      (await pool.query('SELECT to_regclass(\'observe.telegram_destinations\') AS retired')).rows[0]
        .retired,
      null
    )
    assert.equal((await pool.query('SELECT id FROM observe.users')).rows[0].id, userId)
    assert.equal(
      (await createResourceRepository(upgraded).get('dataSources', source.id)).ciphertext,
      'encrypted-source'
    )
  } finally {
    await upgraded?.close()
    await database.close().catch(() => {})
    await pool.end()
  }
})

test('SMTP accounts recover from the intermediate schema even when migration 11 is already applied', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  let upgraded: PostgresDatabase | undefined

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const records = createResourceRepository(database)
    const source = await records.create('dataSources', {
      name: 'Metrics',
      url: 'http://influx.example.test',
      queryLanguage: 'flux',
      database: 'metrics',
      ciphertext: 'encrypted-source'
    })
    await pool.query(`DELETE FROM observe.schema_migrations WHERE version=12;
      ALTER TABLE observe.smtp_accounts
        DROP COLUMN host, DROP COLUMN port, DROP COLUMN security, DROP COLUMN username,
        DROP COLUMN password_ciphertext, DROP COLUMN from_address, DROP COLUMN from_name,
        ADD COLUMN chat_id text NOT NULL DEFAULT '-100123',
        ADD COLUMN bot_token_ciphertext text NOT NULL DEFAULT 'retired-test-ciphertext';`)
    const invalidAccountId = randomUUID()
    await pool.query('INSERT INTO observe.smtp_accounts(id,name) VALUES($1,\'Incomplete sender\')', [
      invalidAccountId
    ])
    const rule = await records.create('alertRules', {
      name: 'Latency',
      dataSourceId: source.id,
      query: 'latency',
      range: '1h',
      enabled: false,
      interval: 60,
      smtpAccountId: invalidAccountId,
      emailRecipients: ['analyst@example.test'],
      operator: 'gt',
      reducer: 'last',
      field: '_value',
      threshold: 0.5,
      notificationFiring: true,
      notifiedRecipients: ['analyst@example.test']
    })
    await database.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const restored = createResourceRepository(upgraded)
    const alert = await restored.get('alertRules', rule.id)
    assert.equal(alert.smtpAccountId, null)
    assert.deepEqual(alert.emailRecipients, [])
    assert.equal(alert.notificationFiring, true)
    assert.equal((await restored.get('dataSources', source.id)).ciphertext, 'encrypted-source')
    assert.equal(
      (await pool.query('SELECT version FROM observe.schema_migrations WHERE version=11')).rowCount,
      1
    )
    const columns = (
      await pool.query(
        'SELECT column_name FROM information_schema.columns WHERE table_schema=\'observe\' AND table_name=\'smtp_accounts\''
      )
    ).rows.map(row => row.column_name)

    for (const name of [
      'host',
      'port',
      'security',
      'username',
      'password_ciphertext',
      'from_address',
      'from_name'
    ]) {
      assert.ok(columns.includes(name), name)
    }

    assert.equal(columns.includes('chat_id'), false)
    assert.equal(columns.includes('bot_token_ciphertext'), false)
    const email = new SmtpAccountService(
      restored,
      new CredentialVault(randomBytes(32).toString('base64')),
      {
        send: async () => {},
        verify: async () => {}
      }
    )
    const account = await email.save({
      name: 'Working sender',
      host: 'smtp.example.test',
      port: 587,
      security: 'starttls',
      username: 'alerts@example.test',
      password: 'test-password',
      fromAddress: 'alerts@example.test',
      fromName: 'Observed'
    })
    assert.equal((await email.list())[0]?.id, account.id)
    assert.equal(account.hasPassword, true)
    await email.save(
      {
        name: 'Edited sender',
        host: 'smtp.example.test',
        port: 465,
        security: 'tls',
        username: 'alerts@example.test',
        fromAddress: 'alerts@example.test',
        fromName: 'Observed'
      },
      account.id
    )
    assert.equal((await email.list())[0]?.port, 465)
    await restored.update('alertRules', rule.id, {
      smtpAccountId: account.id,
      emailRecipients: ['owner@example.test']
    })
    await pool.query('DELETE FROM observe.schema_migrations WHERE version=12')
    await upgraded.close()
    upgraded = new PostgresDatabase(connection!)
    await upgraded.ready()
    const restarted = createResourceRepository(upgraded)
    assert.equal(
      (await restarted.get('smtpAccounts', account.id)).port,
      465,
      'Migration must preserve working SMTP accounts on restart'
    )
    assert.deepEqual((await restarted.get('alertRules', rule.id)).emailRecipients, [
      'owner@example.test'
    ])
    assert.equal((await restarted.get('alertRules', rule.id)).smtpAccountId, account.id)
  } finally {
    await upgraded?.close()
    await database.close().catch(() => {})
    await pool.end()
  }
})
