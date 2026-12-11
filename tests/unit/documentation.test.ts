import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createDocumentationCatalog,
  documentationPath,
  resolveDocumentationLink,
  resolveDocumentationImage
} from '~~/app/features/documentation/domain/catalog'
import { parseMarkdown } from '@comark/vue/parse'
import security from '@comark/vue/plugins/security'

const catalog = createDocumentationCatalog({
  'README.md': '# Observed documentation\n\nRead the guides.',
  'guides/alerts.md':
    '# Alerts\n\nCreate **threshold rules**.\n\n## States\n\nFiring and recovery.',
  'installation/local.md': '# Local installation\n\nRun Observed locally.',
  'examples/query.json': '{"query":"SELECT value"}',
  'ai/README.md': '# AI coding agent guide\n\nRepository context.'
})

test('documentation catalog preserves content, groups pages and gives index files stable URLs', () => {
  assert.equal(documentationPath('README.md'), '/docs')
  assert.equal(documentationPath('ai/README.md'), '/docs/ai')
  const page = catalog.find(item => item.path === '/docs/guides/alerts')!
  assert.equal(page.section, 'User guides')
  assert.equal(page.title, 'Alerts')
  assert.equal(page.description, 'Create threshold rules.')
  assert.ok(page.body.includes('## States'))
  assert.ok(!page.body.startsWith('# Alerts'))
  assert.ok(page.searchable.includes('firing and recovery'))
  const example = catalog.find(item => item.file === 'examples/query.json')!
  assert.equal(example.markdown, false)
  assert.ok(example.body.startsWith('````json'))
})

test('documentation follows the reading workflow rather than alphabetical titles', () => {
  const ordered = createDocumentationCatalog({
    'guides/alerts.md': '# Alerts\n',
    'guides/panels/image.md': '# Image panels\n',
    'guides/panels/time-series.md': '# Time-series panels\n',
    'guides/getting-started.md': '# Getting started\n',
    'security.md': '# Security\n',
    'guides/dashboards.md': '# Dashboards\n'
  })
  assert.deepEqual(
    ordered.map(page => page.file),
    [
      'guides/getting-started.md',
      'guides/dashboards.md',
      'guides/alerts.md',
      'guides/panels/time-series.md',
      'guides/panels/image.md',
      'security.md'
    ]
  )
  assert.equal(ordered[3].section, 'Panel guides')
  assert.equal(ordered[5].section, 'Operations')
})

test('documentation links resolve relative guides, indexes, anchors and examples without filesystem access', () => {
  const link = (href: string) => resolveDocumentationLink(href, 'guides/alerts.md', catalog)
  assert.equal(link('../installation/local.md#updates'), '/docs/installation/local#updates')
  assert.equal(link('../README.md'), '/docs')
  assert.equal(link('../ai/README.md'), '/docs/ai')
  assert.equal(link('../examples/query.json'), '/docs/examples/query')
  assert.equal(link('#states'), '#states')
  assert.equal(link('/docs/guides/alerts#states'), '/docs/guides/alerts#states')
  assert.equal(
    link('../../server/domain/ports.ts'),
    'https://github.com/fajar-dev/observed_v2/blob/main/server/domain/ports.ts'
  )
  assert.equal(link('https://amti.co.id/'), 'https://amti.co.id/')

  for (const href of [
    'javascript:alert(1)',
    'java\nscript:alert(1)',
    '\u0000javascript:alert(1)',
    'data:text/html,test',
    '//unsafe.test',
    '../%E0%A4%A.md'
  ]) {
    assert.equal(link(href), undefined)
  }
})

test('Markdown security drops executable tags and properties while preserving literal code examples', async () => {
  const parsed = await parseMarkdown(
    '<script>alert(1)</script>\n\n<img src="x" onerror="alert(1)">\n\n[unsafe](javascript:alert(1))\n\n```html\n<script>example</script>\n```',
    {
      plugins: [security({ allowedTags: ['p', 'img', 'a', 'pre', 'code', 'span'] })]
    }
  )
  const nodes = JSON.stringify(parsed.nodes)
  assert.doesNotMatch(nodes, /"script"|"onerror"|"href":"javascript:/i)
  assert.ok(nodes.includes('<script>example</script>'))
})

test('public documentation matching never includes application or API routes', async () => {
  const { isDocumentationRoute } = await import('~~/app/shared/utils/documentation-route')

  for (const path of ['/docs', '/docs/', '/docs/guides/alerts', '/swagger', '/swagger/']) {
    assert.equal(isDocumentationRoute(path), true)
  }

  for (const path of ['/', '/docs-other', '/api/docs', '/dashboards', '/users']) {
    assert.equal(isDocumentationRoute(path), false)
  }
})

test('documentation parser builds nested table-of-contents entries for article headings', async () => {
  const { parseDocumentationMarkdown } =
    await import('~~/app/features/documentation/infrastructure/markdown')
  const { flattenDocumentationHeadings } =
    await import('~~/app/features/documentation/domain/catalog')
  const document = await parseDocumentationMarkdown('## Install\n\n### Local\n\n## Use\n')
  assert.deepEqual(
    flattenDocumentationHeadings(document.meta.toc.links).map(heading => heading.id),
    ['install', 'local', 'use']
  )
})

test('documentation screenshots resolve only bundled assets for nested articles', () => {
  const assets = { 'assets/screenshots/overview.png': '/_nuxt/overview.hash.png' }
  const image = (src: string) => resolveDocumentationImage(src, 'guides/getting-started.md', assets)
  assert.equal(image('../assets/screenshots/overview.png'), '/_nuxt/overview.hash.png')
  assert.equal(image('/docs/assets/screenshots/overview.png'), '/_nuxt/overview.hash.png')

  for (const src of [
    '../../secret.png',
    '../assets/missing.png',
    'https://example.test/image.png',
    '//example.test/image.png',
    'javascript:alert(1)',
    '../assets/%ZZ.png'
  ]) {
    assert.equal(image(src), undefined)
  }
})
