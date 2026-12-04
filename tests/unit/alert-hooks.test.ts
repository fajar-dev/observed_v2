import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { SMTPServer } from 'smtp-server'
import { MemoryStore } from '../support/memory-application'
import { alertHookSchema } from '#shared/domain/alert-hook'
import { alertRuleSchema, alertPreviewSchema } from '#shared/domain/alert-rule'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { AlertHookService } from '~~/server/features/alert-hooks/application/alert-hook.service'
import { SmtpGateway } from '~~/server/features/alert-hooks/infrastructure/smtp-gateway'
import { formatAlertNotification } from '~~/server/features/alerts/application/format-alert-notification'

const account = alertHookSchema.parse({
  type: 'email',
  recipients: ['analyst@example.test'],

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
    alertHookSchema.safeParse({
      ...account,
      host: 'https://smtp.example.test'
    }).success,
    false
  )
  assert.equal(
    alertHookSchema.safeParse({
      ...account,
      fromName: 'Name\r\nBcc: other@example.test'
    }).success,
    false
  )
  assert.equal(
    alertHookSchema.safeParse({
      ...account,
      port: 0
    }).success,
    false
  )
  assert.deepEqual(
    alertHookSchema.parse({
      ...account,
      recipients: ['Analyst@Example.test', 'owner@example.test']
    }).recipients,
    ['analyst@example.test', 'owner@example.test']
  )

  for (const recipients of [
    [],
    ['bad-email'],
    ['A@example.test', 'a@example.test'],
    Array.from({ length: 51 }, (_, i) => i + '@example.test')
  ]) {
    assert.equal(
      alertHookSchema.safeParse({
        ...account,
        recipients
      }).success,
      false
    )
  }

  const input = {
    name: 'Sensor alert',
    dataSourceId: randomUUID(),
    query: 'reading',
    range: '1h',
    enabled: true,
    interval: 60,
    operator: 'gt',
    reducer: 'last',
    threshold: 1
  }
  assert.equal(
    alertRuleSchema.safeParse({
      ...input,
      delivery: {
        method: 'both',
        emailHookId: randomUUID()
      }
    }).success,
    false
  )
  assert.equal(
    alertPreviewSchema.safeParse({
      ...input,
      delivery: {
        method: 'email',
        emailHookId: ''
      }
    }).success,
    true
  )
})

test('SMTP service encrypts credentials, preserves blank edits, clears relay credentials and protects references', async () => {
  const store = new MemoryStore()
  const vault = new CredentialVault(randomBytes(32).toString('base64'))
  const service = new AlertHookService(
    store,
    vault,
    {
      send: async settings => assert.equal(settings.password, account.password),
      verify: async settings => assert.equal(settings.password, account.password)
    },
    {
      send: async () => {},
      verify: async () => {}
    }
  )
  await assert.rejects(
    service.save({
      ...account,
      password: undefined
    }),
    /password/
  )
  const saved = await service.save(account)
  assert.equal(saved.hasSecret, true)
  assert.equal('password' in saved, false)
  assert.equal('ciphertext' in saved, false)
  assert.notEqual((await store.get('alertHooks', saved.id)).ciphertext, account.password)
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
    ).hasSecret,
    true
  )
  await service.verify(saved.id)
  await service.send(
    (
      await service.targets({
        method: 'email',
        emailHookId: saved.id
      })
    )[0]!,
    {
      subject: 'Test',
      text: 'Test',
      html: '<p>Test</p>'
    }
  )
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
      delivery: {
        method: 'email',
        emailHookId: saved.id
      }
    })
  )
  await assert.rejects(service.deleteHook(saved.id), /Remove this hook/)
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
    ).hasSecret,
    false
  )
  assert.equal((await store.get('alertHooks', saved.id)).ciphertext, undefined)
  await service.deleteHook(saved.id)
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

test('Telegram hook secrets are encrypted, retained on edit, hidden from options, and type-safe', async () => {
  const store = new MemoryStore()
  const vault = new CredentialVault(randomBytes(32).toString('base64'))
  const token = '123456789:EXAMPLE_TOKEN_NOT_VALID_1234567890'
  const calls: string[] = []
  const service = new AlertHookService(
    store,
    vault,
    {
      send: async () => {},
      verify: async () => {}
    },
    {
      verify: async (secret, chats) => {
        assert.equal(secret, token)
        calls.push(...chats)
      },
      send: async (secret, chat) => {
        assert.equal(secret, token)
        calls.push(chat)
      }
    }
  )
  const input = alertHookSchema.parse({
    type: 'telegram',
    name: 'Monitoring',
    botToken: token,
    chatIds: ['-1001234567890', '@EXAMPLE_channel']
  })
  const saved = await service.save(input)
  assert.equal(saved.hasSecret, true)
  assert.equal('botToken' in saved, false)
  assert.equal('ciphertext' in saved, false)
  const stored = await store.get('alertHooks', saved.id)
  assert.notEqual(stored.ciphertext, token)
  assert.equal(vault.decrypt(stored.ciphertext!), token)
  const edited = await service.save(
    {
      ...input,
      botToken: undefined
    },
    saved.id
  )
  assert.equal(edited.hasSecret, true)
  await service.verify(saved.id)
  assert.deepEqual(calls, ['-1001234567890', '@example_channel'])
  const options = await service.options()
  assert.deepEqual(Object.keys(options[0]!).sort(), ['id', 'name', 'recipientCount', 'type'])
  await assert.rejects(
    service.validate({
      method: 'email',
      emailHookId: saved.id
    }),
    /existing email hook/
  )
  await assert.rejects(
    service.save(
      {
        ...account,
        type: 'email'
      },
      saved.id
    ),
    /new hook/
  )
  await service.validate({
    method: 'telegram',
    telegramHookId: saved.id
  })

  for (const chatIds of [
    [],
    ['0'],
    ['https://t.me/example'],
    ['-10012', '-10012'],
    ['@Example', '@example']
  ]) {
    assert.equal(
      alertHookSchema.safeParse({
        ...input,
        chatIds
      }).success,
      false
    )
  }
})

test('Telegram gateway verifies without posting and sanitizes failures and bounded plain-text messages', async () => {
  const { TelegramGateway } =
    await import('~~/server/features/alert-hooks/infrastructure/telegram-gateway')
  const token = '123456789:EXAMPLE_TOKEN_NOT_VALID_1234567890'
  const calls: {
    method: string
    body: Record<string, unknown>
  }[] = []
  const gateway = new TelegramGateway((async (url, options) => {
    assert.equal(options?.redirect, 'error')
    assert.ok(options?.signal)
    calls.push({
      method: String(url).split('/').at(-1)!,
      body: JSON.parse(String(options?.body))
    })

    return new Response(
      JSON.stringify({
        ok: true,
        result: {}
      }),
      { status: 200 }
    )
  }) as typeof fetch)
  await gateway.verify(token, ['-1001234567890', '@example_channel'])
  assert.deepEqual(
    calls.map(call => call.method),
    ['getMe', 'getChat', 'getChat']
  )
  await gateway.send(token, '-1001234567890', '🌡'.repeat(5000))
  assert.equal(calls.at(-1)!.method, 'sendMessage')
  assert.equal(Array.from(calls.at(-1)!.body.text as string).length, 4096)
  assert.equal('parse_mode' in calls.at(-1)!.body, false)
  const failed = new TelegramGateway((async () => {
    throw new Error('https://api.telegram.org/bot' + token)
  }) as typeof fetch)
  await assert.rejects(
    failed.verify(token, []),
    error =>
      error instanceof Error
      && !error.message.includes(token)
      && /Telegram request failed/.test(error.message)
  )
  const rateLimited = new TelegramGateway(
    (async () =>
      new Response(
        JSON.stringify({
          ok: false,
          parameters: { retry_after: 10 }
        }),
        { status: 429 }
      )) as typeof fetch
  )
  await assert.rejects(rateLimited.send(token, '-10012', 'alert'), /Telegram request failed/)
})

test('mixed hook delivery retries only failed destinations and recovers only successful firing destinations', async () => {
  const { deliverAlertNotifications } =
    await import('~~/server/features/alerts/application/alert-delivery')
  const { deliveryTargetKey } =
    await import('~~/server/features/alert-hooks/application/alert-hook.service')
  const emailHookId = randomUUID()
  const telegramHookId = randomUUID()
  const destinations = [
    {
      hookId: emailHookId,
      type: 'email' as const,
      recipient: 'a@example.test'
    },
    {
      hookId: emailHookId,
      type: 'email' as const,
      recipient: 'b@example.test'
    },
    {
      hookId: telegramHookId,
      type: 'telegram' as const,
      recipient: '-10012'
    },
    {
      hookId: telegramHookId,
      type: 'telegram' as const,
      recipient: '-10013'
    }
  ].map(target => ({
    ...target,
    key: deliveryTargetKey(target.hookId, target.type, target.recipient)
  }))
  const sent: string[] = []
  let fail = true
  const hooks = {
    validate: async () => {},
    targets: async (delivery: import('#shared/domain/alert-hook').AlertDelivery) =>
      destinations.filter(target => target.type === delivery.method),
    send: async (
      target: import('~~/server/domain/ports').AlertDeliveryTarget,
      message: import('~~/server/domain/ports').AlertMessage
    ) => {
      if (target.recipient === '-10012' && fail) {
        throw new Error('temporary Telegram failure')
      }

      if (target.type === 'telegram') {
        assert.ok(!message.text.includes('Sent to '))

        if (target.type === 'telegram') {
          assert.ok(!message.text.includes('reply to this email'))
        }
      }

      sent.push(
        target.recipient + ':' + (message.subject.includes('Firing') ? 'firing' : 'recovery')
      )
    }
  }
  const rule = {
    ...alertRuleSchema.parse({
      name: 'Sensor condition',
      dataSourceId: randomUUID(),
      query: 'reading',
      range: '1h',
      enabled: true,
      interval: 60,
      operator: 'gt',
      reducer: 'last',
      threshold: 80,
      delivery: {
        method: 'both',
        emailHookId,
        telegramHookId
      }
    }),
    id: randomUUID()
  }
  const firing = {
    state: 'firing' as const,
    value: 90,
    time: new Date().toISOString()
  }
  let receipt = await deliverAlertNotifications(rule, firing, 'Sensors', hooks)
  assert.equal(receipt.notifiedTargets.length, 3)
  assert.ok(receipt.deliveryError)
  fail = false
  receipt = await deliverAlertNotifications(
    {
      ...rule,
      ...receipt
    },
    firing,
    'Sensors',
    hooks
  )
  assert.equal(receipt.notifiedTargets.length, 4)
  assert.equal(sent.length, 4)
  await deliverAlertNotifications(
    {
      ...rule,
      ...receipt
    },
    firing,
    'Sensors',
    hooks
  )
  assert.equal(sent.length, 4)
  receipt = await deliverAlertNotifications(
    {
      ...rule,
      ...receipt
    },
    {
      ...firing,
      state: 'normal',
      value: 10
    },
    'Sensors',
    hooks
  )
  assert.equal(sent.length, 8)
  assert.deepEqual(receipt.notifiedTargets, [])
  await deliverAlertNotifications(
    {
      ...rule,
      delivery: { method: 'in-app' }
    },
    firing,
    'Sensors',
    hooks
  )
  assert.equal(sent.length, 8)
})
