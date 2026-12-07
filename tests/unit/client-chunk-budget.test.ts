import { expect, test } from 'bun:test'
import { assertClientChunkBudget } from '~~/tooling/release/client-chunk-budget'

test('client budgets permit known standalone vendors without weakening application limits', () => {
  expect(() =>
    assertClientChunkBudget('app.js', 'x'.repeat(500001), ['/project/app/main.ts'])
  ).toThrow('application')
  expect(() =>
    assertClientChunkBudget('vendor.js', 'x'.repeat(1750000), [
      '/project/node_modules/elkjs/lib/elk.bundled.js'
    ])
  ).not.toThrow()
  expect(() =>
    assertClientChunkBudget('swagger.js', 'x'.repeat(1620000), [
      '/project/node_modules/swagger-ui-dist/swagger-ui-bundle.js'
    ])
  ).not.toThrow()
  expect(() =>
    assertClientChunkBudget('mixed.js', 'x'.repeat(600000), [
      '/project/node_modules/elkjs/lib/elk.bundled.js',
      '/project/app/main.ts'
    ])
  ).toThrow('application')
  expect(() =>
    assertClientChunkBudget('vendor.js', 'x'.repeat(2000001), [
      '/project/node_modules/elkjs/lib/elk.bundled.js'
    ])
  ).toThrow('standalone vendor')
})
