import { expect, test } from 'bun:test'
import { defaultPanelOptions } from '#shared/domain/panel'
import { gaugePercent, sparklinePoints } from '~~/app/features/queries/utils/metric-geometry'

test('gauge tracks clamp outliers and do not emit non-finite SVG dimensions', () => {
  const options = {
    ...defaultPanelOptions(),
    min: -10,
    max: 30
  }

  expect(gaugePercent(10, options)).toBe(50)
  expect(gaugePercent(-20, options)).toBe(0)
  expect(gaugePercent(40, options)).toBe(100)

  for (const value of [null, undefined, '10', NaN, Infinity, -Infinity]) {
    expect(gaugePercent(value, options)).toBe(0)
  }
})

test('stat sparklines retain irregular sensor intervals and safely render empty or flat readings', () => {
  expect(
    sparklinePoints({
      label: 'Strain',
      points: []
    })
  ).toBe('')
  expect(
    sparklinePoints({
      label: 'Strain',
      points: [
        {
          x: 0,
          y: 10
        },
        {
          x: 10,
          y: 20
        },
        {
          x: 100,
          y: 10
        }
      ]
    })
  ).toBe('0,90 10,20 100,90')
  expect(
    sparklinePoints({
      label: 'Temperature',
      points: [
        {
          x: 0,
          y: 28
        },
        {
          x: 100,
          y: 28
        }
      ]
    })
  ).toBe('0,90 100,90')
  expect(
    sparklinePoints({
      label: 'Temperature',
      points: [
        {
          x: 0,
          y: 28
        }
      ]
    })
  ).toBe('50,90')
})

test('large stat sparklines preserve sensor extremes and endpoints with bounded geometry', () => {
  const points = Array.from({ length: 50000 }, (_, x) => ({
    x,
    y: x === 12345 ? 100 : x === 34567 ? -100 : 0
  }))
  const plotted = sparklinePoints({
    label: 'Strain',
    points
  })
    .split(' ')
    .map(point => point.split(',').map(Number))

  expect(plotted.length).toBeLessThanOrEqual(400)
  expect(plotted[0]![0]).toBe(0)
  expect(plotted.at(-1)![0]).toBe(100)
  expect(Math.min(...plotted.map(point => point[1]!))).toBe(20)
  expect(Math.max(...plotted.map(point => point[1]!))).toBe(90)
})
