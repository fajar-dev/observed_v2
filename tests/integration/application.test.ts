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
      { version: 3 }
    ])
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
      ['alert_rules', 'smtp_account_id']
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

test('version-1 and version-2 upgrades retire access metadata without losing monitoring or identity data', async () => {
  const pool = new pg.Pool({ connectionString: connection })

  try {
    for (const version of [1, 2]) {
      const baseline = new PostgresDatabase(connection!)
      const upgrades = [new PostgresDatabase(connection!), new PostgresDatabase(connection!)]
      const userId = randomUUID()
      const eventId = randomUUID()
      const payload = {
        alertRuleId: randomUUID(),
        alertName: 'Historical alert',
        sourceName: 'Test source',
        state: 'firing',
        value: 90,
        threshold: 80,
        operator: 'gt',
        occurredAt: new Date().toISOString()
      }

      try {
        await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
        await baseline.ready()
        const repository = createResourceRepository(baseline)
        const dashboard = await repository.create('dashboards', {
          name: 'Preserved dashboard',
          description: '',
          folder: '',
          range: '1h',
          refresh: 0,
          revision: 1,
          panels: []
        })
        await repository.saveDashboard(dashboard.id, {
          ...dashboard,
          name: 'Updated dashboard'
        })
        await pool.query(
          'INSERT INTO observe.users(id,email,name,role) VALUES($1,\'upgrade@example.test\',\'Upgrade owner\',\'viewer\')',
          [userId]
        )
        await pool.query(
          'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,$3,$4)',
          [eventId, payload.alertRuleId, payload.occurredAt, payload]
        )
        await pool.query(`
          DELETE FROM observe.schema_migrations;
          ALTER TABLE observe.dashboards ADD COLUMN created_by uuid REFERENCES observe.users(id);
          ALTER TABLE observe.alert_rules ADD COLUMN created_by uuid REFERENCES observe.users(id);
          CREATE TABLE observe.user_access (user_id uuid PRIMARY KEY REFERENCES observe.users(id), dashboard_scope text DEFAULT 'selected', alert_scope text DEFAULT 'selected');
          CREATE TABLE observe.user_dashboard_permissions (user_id uuid REFERENCES observe.users(id), dashboard_id uuid REFERENCES observe.dashboards(id), access text, PRIMARY KEY(user_id,dashboard_id));
          CREATE TABLE observe.user_alert_permissions (user_id uuid REFERENCES observe.users(id), alert_rule_id uuid REFERENCES observe.alert_rules(id), access text, PRIMARY KEY(user_id,alert_rule_id));
          CREATE TABLE observe.notification_reads (user_id uuid REFERENCES observe.users(id), notification_id uuid REFERENCES observe.alert_notifications(id), read_at timestamptz DEFAULT now(), PRIMARY KEY(user_id,notification_id));
        `)
        await pool.query('INSERT INTO observe.schema_migrations(version) VALUES($1)', [version])
        await pool.query('INSERT INTO observe.user_access(user_id) VALUES($1)', [userId])
        await pool.query(
          'INSERT INTO observe.user_dashboard_permissions(user_id,dashboard_id,access) VALUES($1,$2,\'edit\')',
          [userId, dashboard.id]
        )
        await pool.query(
          'INSERT INTO observe.notification_reads(user_id,notification_id) VALUES($1,$2)',
          [userId, eventId]
        )
        await pool.query(
          'UPDATE observe.dashboards SET created_by=$1::uuid,definition=definition||jsonb_build_object(\'createdBy\',$1::text) WHERE id=$2',
          [userId, dashboard.id]
        )
        await pool.query(
          'UPDATE observe.dashboard_versions SET snapshot=snapshot||jsonb_build_object(\'createdBy\',$1::text) WHERE dashboard_id=$2',
          [userId, dashboard.id]
        )
        await baseline.close()
        await Promise.all(upgrades.map(database => database.ready()))

        for (const table of [
          'notification_reads',
          'user_access',
          'user_dashboard_permissions',
          'user_alert_permissions'
        ]) {
          assert.equal(
            (await pool.query('SELECT to_regclass($1) AS relation', ['observe.' + table])).rows[0]
              .relation,
            null
          )
        }

        assert.deepEqual(
          (await pool.query('SELECT version FROM observe.schema_migrations ORDER BY version')).rows,
          [{ version }, { version: 3 }]
        )
        assert.equal(
          (await pool.query('SELECT role FROM observe.users WHERE id=$1', [userId])).rows[0].role,
          'viewer'
        )
        const records = createResourceRepository(upgrades[0]!)
        const saved = await records.get('dashboards', dashboard.id)
        assert.equal(saved.name, 'Updated dashboard')
        assert.equal(saved.revision, 2)
        assert.equal('createdBy' in saved, false)
        const versions = await records.versions(dashboard.id)
        assert.equal(versions[0]!.snapshot.name, 'Preserved dashboard')
        assert.equal('createdBy' in versions[0]!.snapshot, false)
        assert.equal(
          (
            await pool.query(
              'SELECT count(*)::integer AS count FROM information_schema.columns WHERE table_schema=\'observe\' AND column_name=\'created_by\''
            )
          ).rows[0].count,
          0
        )
        assert.deepEqual(
          (
            await pool.query('SELECT payload FROM observe.alert_notifications WHERE id=$1', [
              eventId
            ])
          ).rows[0].payload,
          payload
        )
      } finally {
        await baseline.close().catch(() => {})
        await Promise.all(upgrades.map(database => database.close()))
      }
    }
  } finally {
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
