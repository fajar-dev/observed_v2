import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresSchemaMigrator } from '~~/server/platform/database/schema-migrator'
import { migrationFiles } from '~~/server/platform/database/migration-files'
import { PostgresAuthProviderRepository } from '~~/server/features/auth-providers/infrastructure/auth-provider.repository'
import { PostgresExpiringAuthStore } from '~~/server/features/auth-providers/infrastructure/expiring-auth-store'
import { PostgresIdentityRepository } from '~~/server/features/auth/infrastructure/identity.repository'
import { AuthProviderService } from '~~/server/features/auth-providers/application/auth-provider.service'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { authProviderInputSchema, authProviderInputFromDetail } from '#shared/domain/auth-provider'
import { collectionQuerySchema } from '#shared/domain/collection'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Set TEST_DATABASE_URL to an isolated database ending in _test')
}

test('provider migration retains existing identities; fixed settings and namespaces persist without revealing credentials', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const legacy = new PostgresDatabase(
    connection!,
    undefined,
    undefined,
    new PostgresSchemaMigrator(migrationFiles().slice(0, 4))
  )
  const database = new PostgresDatabase(connection!)
  const accountId = randomUUID()

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await legacy.ready()
    await pool.query('INSERT INTO observe.users(id,email,name,role) VALUES($1,$2,$3,$4)', [
      accountId,
      'existing@example.test',
      'Existing administrator',
      'admin'
    ])
    await pool.query(
      'INSERT INTO observe.auth_identities(provider,subject,user_id) VALUES($1,$2,$3)',
      ['google', 'existing-google-subject', accountId]
    )
    await database.ready()
    const vault = new CredentialVault(randomBytes(32).toString('base64'))
    const repository = new PostgresAuthProviderRepository(database)
    const service = new AuthProviderService(
      repository,
      vault,
      { now: () => new Date() },
      'https://observed.example.test'
    )
    const identities = new PostgresIdentityRepository(database)
    const summaries = await service.list(
      collectionQuerySchema.parse({
        sort: 'name',
        order: 'asc'
      })
    )
    assert.equal(summaries.pagination.total, 4)
    assert.ok(summaries.items.every(row => !row.enabled))
    assert.equal(
      (await service.list(collectionQuerySchema.parse({ q: 'Google' }))).pagination.total,
      1
    )
    assert.equal((await service.list(collectionQuerySchema.parse({ q: '%' }))).pagination.total, 0)
    await assert.rejects(
      pool.query(
        'INSERT INTO observe.auth_providers(id,audit_id,kind,revision,identity_scope) VALUES(\'another-oidc\',$1,\'oidc\',$2,\'\')',
        [randomUUID(), randomUUID()]
      )
    )
    const input = authProviderInputSchema.parse({
      kind: 'google',
      enabled: true,
      settings: {
        clientId: 'synthetic-client',
        clientSecret: 'synthetic-client-secret'
      }
    })
    const saved = await service.save(input, 'google')
    const configured = await service.get('google')
    assert.equal(saved.hasClientSecret, true)
    assert.ok(!JSON.stringify(saved).includes('synthetic-client-secret'))
    assert.deepEqual(await identities.linkedProviders(accountId), ['google'])
    const original = await identities.federatedUser({
      provider: 'google',
      subject: 'existing-google-subject',
      email: 'existing@example.test',
      name: 'Existing',
      allowSignup: false,
      identityScope: configured.identityScope,
      providerRevision: configured.revision
    })
    assert.equal(original.id, accountId)
    const oidc = authProviderInputSchema.parse({
      ...input,
      kind: 'oidc',
      allowSignup: true,
      settings: {
        ...input.settings,
        issuer: 'https://one.identity.example.test'
      }
    })
    await service.save(oidc, 'oidc')
    const first = await service.get('oidc')
    const user = await identities.federatedUser({
      provider: 'oidc',
      subject: 'same-subject',
      email: 'first@example.test',
      name: 'First',
      allowSignup: true,
      identityScope: first.identityScope,
      providerRevision: first.revision
    })
    await service.save(
      {
        ...oidc,
        settings: {
          ...oidc.settings,
          issuer: 'https://two.identity.example.test'
        }
      },
      'oidc'
    )
    const second = await service.get('oidc')
    assert.notEqual(first.identityScope, second.identityScope)
    assert.deepEqual(await identities.linkedProviders(user.id), [])
    const other = await identities.federatedUser({
      provider: 'oidc',
      subject: 'same-subject',
      email: 'second@example.test',
      name: 'Second',
      allowSignup: true,
      identityScope: second.identityScope,
      providerRevision: second.revision
    })
    assert.notEqual(other.id, user.id)
    await assert.rejects(
      identities.federatedUser({
        provider: 'oidc',
        subject: 'unknown',
        email: 'first@example.test',
        name: 'Impostor',
        allowSignup: true,
        identityScope: second.identityScope,
        providerRevision: second.revision
      })
    )
    await assert.rejects(
      identities.federatedUser({
        provider: 'oidc',
        subject: 'same-subject',
        email: 'first@example.test',
        name: 'Old provider',
        allowSignup: true,
        identityScope: first.identityScope,
        providerRevision: first.revision
      })
    )
    const current = await service.detail('google')
    await service.save(
      authProviderInputSchema.parse({
        ...authProviderInputFromDetail(current),
        enabled: false
      }),
      'google'
    )
    await assert.rejects(
      service.save(
        authProviderInputSchema.parse({
          ...authProviderInputFromDetail(current),
          allowSignup: true
        }),
        'google'
      )
    )
    await assert.rejects(
      identities.federatedUser({
        provider: 'google',
        subject: 'existing-google-subject',
        email: 'existing@example.test',
        name: 'Existing',
        allowSignup: false,
        identityScope: configured.identityScope,
        providerRevision: configured.revision
      })
    )
    const store = new PostgresExpiringAuthStore(database)
    assert.equal(
      await store.put('test-flow', 'encrypted-value', new Date(Date.now() + 60000)),
      true
    )
    const consumed = await Promise.all([store.consume('test-flow'), store.consume('test-flow')])
    assert.equal(consumed.filter(value => value === 'encrypted-value').length, 1)
    assert.equal(await store.put('expired', 'unused', new Date(Date.now() - 1)), true)
    assert.equal(await store.get('expired'), null)
    await store.put('cleanup', 'new', new Date(Date.now() + 60000))
    assert.equal(
      (await pool.query('SELECT key FROM observe.auth_transient WHERE key=\'expired\'')).rowCount,
      0
    )
    assert.equal(
      (
        await pool.query('SELECT count(*)::int AS count FROM observe.users WHERE id=$1', [
          accountId
        ])
      ).rows[0].count,
      1
    )
  } finally {
    await legacy.close()
    await database.close()
    await pool.end()
  }
})
