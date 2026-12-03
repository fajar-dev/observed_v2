import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions } from '#shared/domain/panel'
import { chartLineWidth } from '~~/app/features/queries/utils/chart-line-width'
import { formatAxisMetric, formatMetric } from '~~/app/features/queries/domain/metric-format'

const bounds = {
  min: 0,
  max: 3600
}
const signal = (count: number, interval: number) => [
  {
    label: 'Signal',
    points: Array.from({ length: count }, (_, index) => ({
      x: index * interval,
      y: Math.sin(index)
    }))
  }
]

test('crowded strokes become thinner while sparse and explicitly hidden outlines retain their width', () => {
  assert.equal(defaultPanelOptions().lineWidth, 1)
  assert.equal(chartLineWidth(signal(1000, 0.2), 2, 1200, bounds), 0.75)
  assert.equal(chartLineWidth(signal(30, 120), 3, 1200, bounds), 3)
  assert.equal(chartLineWidth(signal(1000, 0.2), 0, 1200, bounds), 0)
  assert.equal(chartLineWidth(signal(1000, 0.2), 0.5, 1200, bounds), 0.5)
  const data = signal(1000, 0.2)
  const before = structuredClone(data)
  chartLineWidth(data, 2, 320, bounds)
  assert.deepEqual(data, before)
})

test('small positive and negative axis readings stay visible without changing metric precision', () => {
  const options = defaultPanelOptions()
  assert.equal(formatAxisMetric(0.000012, options), '0.000012')
  assert.equal(formatAxisMetric(-0.000012, options), '-0.000012')
  assert.equal(formatAxisMetric(-0, options), '0')
  assert.equal(formatMetric(0.000012, options), '0')
  assert.equal(formatAxisMetric(12.345, options), '12.35')
  assert.equal(
    formatAxisMetric(0.00000012, {
      ...options,
      unit: 'percentRatio'
    }),
    '0.000012%'
  )
  assert.equal(
    formatAxisMetric(0.000012, {
      ...options,
      unit: 'suffix:g'
    }),
    '0.000012 g'
  )
})
