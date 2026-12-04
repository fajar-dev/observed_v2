import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { AlertHookService } from '~~/server/features/alert-hooks/application/alert-hook.service'
import { migrationFiles } from '~~/server/platform/database/migration-files'
import { PostgresSchemaMigrator } from '~~/server/platform/database/schema-migrator'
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
      (await pool.query('SELECT count(*)::integer AS count FROM observe.drizzle_migrations'))
        .rows[0].count,
      migrationFiles().length
    )
  } finally {
    await restarted?.close()
    await database.close().catch(() => {})
    await pool.end()
  }
})

test('historical adoption and hook migration retain accounts, events, credentials, routes and successful deliveries', async () => {
  const pool = new pg.Pool({ connectionString: connection })

  try {
    for (const version of [1, 2, 3, 15]) {
      await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
      await pool.query('CREATE SCHEMA observe')

      for (const statement of migrationFiles()[0]!.sql) {
        if (statement.trim()) {
          await pool.query(statement)
        }
      }

      const sourceId = randomUUID()
      const senderId = randomUUID()
      const userId = randomUUID()
      const ruleId = randomUUID()
      const secondRuleId = randomUUID()
      const eventId = randomUUID()
      const vault = new CredentialVault(randomBytes(32).toString('base64'))
      const ciphertext = vault.encrypt('synthetic-smtp-secret')
      await pool.query(
        'INSERT INTO observe.users(id,email,name,role) VALUES($1,\'upgrade@example.test\',\'Owner\',\'admin\')',
        [userId]
      )
      await pool.query('INSERT INTO observe.auth_setup(singleton) VALUES(true)')
      await pool.query(
        'INSERT INTO observe.data_sources(id,name,url,query_language,organization,database_name) VALUES($1,\'Sensors\',\'http://influx.example.test\',\'flux\',\'example\',\'sensors\')',
        [sourceId]
      )
      await pool.query(
        'INSERT INTO observe.smtp_accounts(id,name,host,port,security,username,password_ciphertext,from_address) VALUES($1,\'Monitoring\',\'smtp.example.test\',587,\'starttls\',\'fixture\',$2,\'alerts@example.test\')',
        [senderId, ciphertext]
      )
      const config = {
        query: 'readings',
        range: '1h',
        operator: 'gt',
        reducer: 'last',
        field: '',
        threshold: 80,
        emailRecipients: ['first@example.test']
      }
      const runtime = {
        notificationFiring: true,
        notifiedRecipients: ['first@example.test']
      }

      for (const [id, recipients] of [
        [ruleId, ['first@example.test']],
        [secondRuleId, ['second@example.test']]
      ] as const) {
        await pool.query(
          'INSERT INTO observe.alert_rules(id,name,data_source_id,smtp_account_id,enabled,evaluation_interval,configuration,runtime) VALUES($1,$2,$3,$4,true,60,$5,$6)',
          [
            id,
            'Preserved rule',
            sourceId,
            senderId,
            {
              ...config,
              emailRecipients: recipients
            },
            runtime
          ]
        )
      }

      await pool.query(
        'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,now(),$3)',
        [eventId, ruleId, { alertName: 'Preserved event' }]
      )
      await pool.query(`CREATE TABLE observe.schema_migrations(version integer PRIMARY KEY);
        INSERT INTO observe.schema_migrations VALUES(${version});
        CREATE TABLE observe.notification_reads(user_id uuid);
        CREATE TABLE observe.user_dashboard_permissions(user_id uuid);
        CREATE TABLE observe.user_alert_permissions(user_id uuid);
        CREATE TABLE observe.user_access(user_id uuid);
        ALTER TABLE observe.dashboards ADD COLUMN created_by uuid;
        ALTER TABLE observe.alert_rules ADD COLUMN created_by uuid;
        ALTER TABLE observe.users RENAME CONSTRAINT users_email_unique TO users_email_key;
        ALTER TABLE observe.dashboards RENAME CONSTRAINT dashboards_pkey TO dashboards_pkey1;
        ALTER TABLE observe.auth_sessions RENAME CONSTRAINT auth_sessions_user_id_users_id_fk TO auth_sessions_user_id_fkey`)
      const databases = [new PostgresDatabase(connection!), new PostgresDatabase(connection!)]

      try {
        await Promise.all(databases.map(db => db.ready()))
        const repository = createResourceRepository(databases[0]!)
        const hooks = await repository.list('alertHooks')
        assert.equal(hooks.length, 2)

        for (const hook of hooks) {
          assert.equal(vault.decrypt(hook.ciphertext!), 'synthetic-smtp-secret')
        }

        const first = await repository.get('alertRules', ruleId)
        const second = await repository.get('alertRules', secondRuleId)
        assert.equal(first.delivery.method, 'email')
        assert.equal(second.delivery.method, 'email')

        if (first.delivery.method !== 'email' || second.delivery.method !== 'email') {
          throw new Error('Missing migration routes')
        }

        assert.notEqual(first.delivery.emailHookId, second.delivery.emailHookId)
        assert.deepEqual(
          (await repository.get('alertHooks', first.delivery.emailHookId)).recipients,
          ['first@example.test']
        )
        assert.deepEqual(
          (await repository.get('alertHooks', second.delivery.emailHookId)).recipients,
          ['second@example.test']
        )
        const { deliveryTargetKey } =
          await import('~~/server/features/alert-hooks/application/alert-hook.service')
        assert.deepEqual(first.notifiedTargets, [
          deliveryTargetKey(first.delivery.emailHookId, 'email', 'first@example.test')
        ])
        assert.equal('emailRecipients' in first, false)
        assert.equal('notifiedRecipients' in first, false)
        assert.equal(first.notificationFiring, true)
        assert.equal((await pool.query('SELECT id FROM observe.users')).rows[0].id, userId)
        assert.equal(
          (await pool.query('SELECT id FROM observe.alert_notifications')).rows[0].id,
          eventId
        )
        assert.equal(
          (await pool.query('SELECT version FROM observe.schema_migrations')).rows[0].version,
          version
        )
        assert.equal(
          (await pool.query('SELECT count(*)::integer AS count FROM observe.drizzle_migrations'))
            .rows[0].count,
          migrationFiles().length
        )
        assert.equal(
          (await pool.query('SELECT to_regclass(\'observe.smtp_accounts\') AS relation')).rows[0]
            .relation,
          null
        )
        assert.equal(
          (await pool.query('SELECT to_regclass(\'observe.notification_reads\') AS relation')).rows[0]
            .relation,
          null
        )
      } finally {
        await Promise.all(databases.map(db => db.close()))
      }
    }
  } finally {
    await pool.end()
  }
})

test('journaled SMTP baselines with historical constraint names upgrade without resetting records', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE; CREATE SCHEMA observe')
    const first = migrationFiles()[0]!

    for (const statement of first.sql) {
      if (statement.trim()) {
        await pool.query(statement)
      }
    }

    await pool.query(
      'CREATE TABLE observe.drizzle_migrations(id serial PRIMARY KEY,hash text NOT NULL,created_at bigint)'
    )
    await pool.query('INSERT INTO observe.drizzle_migrations(hash,created_at) VALUES($1,$2)', [
      first.hash,
      first.folderMillis
    ])
    await pool.query(
      'ALTER TABLE observe.alert_rules RENAME CONSTRAINT alert_rules_smtp_account_id_smtp_accounts_id_fk TO alert_rules_smtp_account_id_fkey'
    )
    const id = randomUUID()
    await pool.query(
      'INSERT INTO observe.smtp_accounts(id,name,host,port,security,from_address) VALUES($1,\'Unused sender\',\'smtp.example.test\',587,\'starttls\',\'alerts@example.test\')',
      [id]
    )
    await database.ready()
    const hook = await createResourceRepository(database).get('alertHooks', id)
    assert.equal(hook.type, 'email')

    if (hook.type === 'email') {
      assert.deepEqual(hook.recipients, [])
    }

    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.drizzle_migrations'))
        .rows[0].count,
      migrationFiles().length
    )
  } finally {
    await database.close()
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
    assert.equal((await repository.versions(dashboard.id)).length, 0)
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
    folderMillis: migrationFiles()[0]!.folderMillis + 1,
    hash: 'rollback-test',
    bps: true,
    sql: ['CREATE TABLE observe.migration_probe(id integer); SELECT 1/0;']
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

test('incompatible existing schemas fail adoption without changing data or recording a baseline', async () => {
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
      'DROP TABLE observe.drizzle_migrations; ALTER TABLE observe.users RENAME COLUMN email TO address'
    )
    await assert.rejects(database.ready(), { statusCode: 503 })
    assert.equal(
      (await pool.query('SELECT count(*)::integer AS count FROM observe.users WHERE id=$1', [id]))
        .rows[0].count,
      1
    )
    assert.equal(
      (await pool.query('SELECT to_regclass(\'observe.drizzle_migrations\') AS relation')).rows[0]
        .relation,
      null
    )
  } finally {
    await database.close()
    await baseline.close()
    await pool.end()
  }
})
