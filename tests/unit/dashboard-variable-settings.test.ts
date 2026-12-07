import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { variableSchema } from '#shared/domain/variable'
import { variableWithType } from '#shared/utils/dashboard-variable-settings'

const original = {
  name: 'sensor',
  label: 'Sensor',
  type: 'custom' as const,
  values: ['Sensor-01'],
  current: 'Sensor-01',
  multi: true,
  includeAll: true
}

test('switching a multi-value sensor filter to a source selector clears hidden incompatible options', () => {
  const sourceId = randomUUID()
  const result = variableWithType(original, 'datasource', [sourceId])
  assert.equal(variableSchema.safeParse(result).success, true)
  assert.deepEqual(result.values, [sourceId])
  assert.equal(result.current, sourceId)
  assert.equal(result.multi, false)
  assert.equal(result.includeAll, false)
  assert.equal(original.multi, true)
})

test('query filter selection initializes Influx metadata choices without replacing authored queries', () => {
  const sourceId = randomUUID()
  const result = variableWithType(original, 'query', [sourceId])
  assert.equal(result.query, '@buckets')
  assert.equal(result.dataSourceId, sourceId)
  assert.equal(variableSchema.safeParse(result).success, true)
  const authored = variableWithType(
    {
      ...result,
      query: '@measurements',
      current: 'deck'
    },
    'query',
    []
  )
  assert.equal(authored.query, '@measurements')
  assert.equal(authored.dataSourceId, sourceId)
  assert.equal(authored.current, 'deck')
})
