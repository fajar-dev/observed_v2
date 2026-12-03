import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { SMTPServer } from 'smtp-server'
import { MemoryStore } from '../support/memory-application'
import { smtpAccountSchema } from '#shared/domain/smtp-account'
import { alertRuleSchema, alertPreviewSchema } from '#shared/domain/alert-rule'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { SmtpAccountService } from '~~/server/features/smtp-accounts/application/smtp-account.service'
import { SmtpGateway } from '~~/server/features/smtp-accounts/infrastructure/smtp-gateway'
import { formatAlertNotification } from '~~/server/features/alerts/application/format-alert-notification'

const account = smtpAccountSchema.parse({
  name: 'Operations',
  host: 'smtp.example.test',
  port: 587,
  security: 'starttls',
  username: 'alerts@example.test',
  password: 'synthetic-password',
  fromAddress: 'alerts@example.test',
  fromName: 'Observed'
})

test('SMTP settings and recipient lists validate and normalize without header injection', () => {
  assert.equal(
    smtpAccountSchema.safeParse({
      ...account,
      host: 'https://smtp.example.test'
    }).success,
    false
  )
  assert.equal(
    smtpAccountSchema.safeParse({
      ...account,
      fromName: 'Name\r\nBcc: other@example.test'
    }).success,
    false
  )
  assert.equal(
    smtpAccountSchema.safeParse({
      ...account,
      port: 0
    }).success,
    false
  )
  const input = {
    name: 'Latency',
    dataSourceId: randomUUID(),
    query: 'latency',
    range: '1h',
    enabled: true,
    interval: 60,
    operator: 'gt',
    reducer: 'last',
    threshold: 1,
    smtpAccountId: randomUUID(),
    emailRecipients: ['Analyst@Example.test', 'owner@example.test']
  }
  assert.deepEqual(alertRuleSchema.parse(input).emailRecipients, [
    'analyst@example.test',
    'owner@example.test'
  ])

  for (const patch of [
    { smtpAccountId: null },
    { emailRecipients: [] },
    { emailRecipients: ['bad-email'] },
    { emailRecipients: ['A@example.test', 'a@example.test'] },
    { emailRecipients: Array.from({ length: 51 }, (_, index) => index + '@example.test') }
  ]) {
    assert.equal(
      alertRuleSchema.safeParse({
        ...input,
        ...patch
      }).success,
      false
    )
  }

  assert.equal(
    alertPreviewSchema.safeParse({
      ...input,
      smtpAccountId: null,
      emailRecipients: ['unfinished']
    }).success,
    true
  )
})

test('SMTP service encrypts credentials, preserves blank edits, clears relay credentials and protects references', async () => {
  const store = new MemoryStore()
  const vault = new CredentialVault(randomBytes(32).toString('base64'))
  const service = new SmtpAccountService(store, vault, {
    send: async settings => assert.equal(settings.password, account.password),
    verify: async settings => assert.equal(settings.password, account.password)
  })
  await assert.rejects(
    service.save({
      ...account,
      password: undefined
    }),
    /password/
  )
  const saved = await service.save(account)
  assert.equal(saved.hasPassword, true)
  assert.equal('password' in saved, false)
  assert.equal('ciphertext' in saved, false)
  assert.notEqual((await store.get('smtpAccounts', saved.id)).ciphertext, account.password)
  assert.equal(
    (
      await service.save(
        {
          ...account,
          password: undefined,
          name: 'Edited'
        },
        saved.id
      )
    ).hasPassword,
    true
  )
  await service.verify(saved.id)
  await service.send(saved.id, 'analyst@example.test', {
    subject: 'Test',
    text: 'Test',
    html: '<p>Test</p>'
  })
  const rule = await store.create(
    'alertRules',
    alertRuleSchema.parse({
      name: 'Latency',
      dataSourceId: randomUUID(),
      query: 'latency',
      range: '1h',
      enabled: false,
      interval: 60,
      operator: 'gt',
      reducer: 'last',
      threshold: 1,
      smtpAccountId: saved.id,
      emailRecipients: ['analyst@example.test']
    })
  )
  await assert.rejects(service.deleteAccount(saved.id), /Remove this SMTP account/)
  await store.delete('alertRules', rule.id)
  assert.equal(
    (
      await service.save(
        {
          ...account,
          username: '',
          password: undefined
        },
        saved.id
      )
    ).hasPassword,
    false
  )
  assert.equal((await store.get('smtpAccounts', saved.id)).ciphertext, undefined)
  await service.deleteAccount(saved.id)
  assert.deepEqual(await service.list(), [])
})

test('SMTP gateway verifies and delivers multipart email to a local capture server without relaying', async () => {
  const received: {
    recipients: string[]
    body: string
  }[] = []
  const server = new SMTPServer({
    disabledCommands: ['STARTTLS'],
    allowInsecureAuth: true,
    onAuth(auth, _session, callback) {
      callback(
        auth.username === 'test-user' && auth.password === 'test-password'
          ? null
          : new Error('Invalid credentials'),
        { user: 'test-user' }
      )
    },
    onData(stream, session, callback) {
      let body = ''
      stream.on('data', (chunk) => {
        body += chunk.toString()
      })
      stream.on('end', () => {
        received.push({
          recipients: session.envelope.rcptTo.map(item => item.address),
          body
        })
        callback()
      })
    }
  })
  server.on('error', () => {})
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))

  try {
    const address = server.server.address()
    assert.ok(address && typeof address !== 'string')
    const settings = {
      ...account,
      host: '127.0.0.1',
      port: address.port,
      security: 'none' as const,
      username: 'test-user',
      password: 'test-password'
    }
    const gateway = new SmtpGateway()
    await gateway.verify(settings)
    assert.equal(received.length, 0)

    for (const state of ['firing', 'normal'] as const) {
      await gateway.send(
        settings,
        'analyst@example.test',
        formatAlertNotification(
          {
            name: 'Latency',
            operator: 'gt',
            threshold: 1
          },
          {
            state,
            value: 2,
            time: '2026-11-24T00:00:00Z'
          },
          'Metrics'
        )
      )
    }

    assert.equal(received.length, 2)
    assert.deepEqual(received[0]!.recipients, ['analyst@example.test'])
    assert.match(received[0]!.body, /multipart\/alternative/)
    assert.match(received[0]!.body, /Subject: \[Observed\] Firing: Latency/)
    assert.match(received[1]!.body, /Subject: \[Observed\] Recovered: Latency/)
    assert.match(received[0]!.body, /Content-Type: text\/plain/)
    assert.match(received[0]!.body, /Content-Type: text\/html/)
    await assert.rejects(
      gateway.verify({
        ...settings,
        password: 'invalid-secret'
      }),
      error =>
        error instanceof Error
        && !error.message.includes('invalid-secret')
        && /SMTP connection failed/.test(error.message)
    )
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
