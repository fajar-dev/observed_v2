import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dependencyIssues, protectedLayer } from '../../tooling/audit/dependency-policy.mjs'
import { displayQuerySchema, queryResultRequestSchema } from '#shared/domain/query'

test('architecture boundaries exclude network, files, framework and adapter imports from business layers', () => {
  for (const file of [
    'shared/utils/example.ts',
    'server/features/queries/application/example.ts',
    'app/features/queries/domain/example.ts'
  ]) {
    assert.equal(protectedLayer(file), true)

    for (const source of ['node:fs/promises', 'node:http', 'pg', 'h3', 'vue']) {
      assert.ok(dependencyIssues(file, source).length, `${file}: ${source}`)
    }
  }

  assert.deepEqual(
    dependencyIssues('server/features/auth/application/auth.service.ts', 'node:crypto'),
    []
  )
  assert.deepEqual(
    dependencyIssues('server/features/queries/infrastructure/client.ts', 'node:fs/promises'),
    []
  )
  assert.ok(
    dependencyIssues('app/features/queries/domain/example.ts', '~~/server/domain/ports').length
  )
  assert.ok(
    dependencyIssues('server/api/example.get.ts', '~~/server/platform/database/database').length
  )
  assert.deepEqual(
    dependencyIssues(
      'server/api/example.get.ts',
      '~~/server/features/queries/application/query-presentation.service'
    ),
    []
  )
})

test('display and stored-result contracts reject partial and reversed time ranges before execution', () => {
  const input = {
    dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    query: 'read',
    range: '1h'
  }
  const early = '2026-01-01T00:00:00Z'
  const late = '2026-01-01T01:00:00Z'

  for (const time of [
    { from: early },
    { to: late },
    {
      from: late,
      to: early
    },
    {
      from: early,
      to: early
    }
  ]) {
    assert.equal(
      displayQuerySchema.safeParse({
        ...input,
        ...time
      }).success,
      false
    )
    assert.equal(queryResultRequestSchema.safeParse(time).success, false)
  }

  assert.equal(displayQuerySchema.safeParse(input).success, true)
  assert.equal(
    displayQuerySchema.safeParse({
      ...input,
      from: early,
      to: late
    }).success,
    true
  )
  assert.equal(
    queryResultRequestSchema.safeParse({
      from: early,
      to: late
    }).success,
    true
  )
})
