import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildDocument, apiRoutes, root, requestExamples } from './document'
import { inputSchemas } from './schemas'
import { operations } from './operations'

/** Validate coverage and contract examples offline. No API requests or external refs are resolved. */
export function checkOpenApi() {
  const document = buildDocument()
  const committed = Bun.YAML.parse(readFileSync(join(root, 'swagger.yml'), 'utf8'))
  assert.deepEqual(
    committed,
    document,
    'Run bun run openapi:generate after changing API contracts.'
  )
  const actual = apiRoutes()
    .map(route => route.method + ' ' + route.path)
    .sort()
  const described = operations.map(operation => operation.method + ' ' + operation.path).sort()
  assert.deepEqual(described, actual, 'Every HTTP handler needs exactly one OpenAPI operation.')
  assert.equal(
    new Set(operations.map(operation => operation.id)).size,
    operations.length,
    'Duplicate operationId'
  )

  for (const [name, examples] of Object.entries(requestExamples)) {
    const schema = inputSchemas[name as keyof typeof inputSchemas]
    assert.ok(schema, 'Unknown example input schema: ' + name)

    for (const [label, example] of Object.entries(examples)) {
      const result = schema.safeParse(example.value)
      assert.ok(result.success, `${name}/${label}: ${result.success ? '' : result.error.message}`)
    }
  }

  function visit(value: unknown) {
    if (!value || typeof value !== 'object') {
      return
    }

    if ('$ref' in value && typeof value.$ref === 'string') {
      assert.ok(value.$ref.startsWith('#/'), 'External refs are not allowed: ' + value.$ref)
      const target = value.$ref
        .slice(2)
        .split('/')
        .reduce<unknown>(
          (part, key) =>
            part && typeof part === 'object'
              ? Reflect.get(part, key.replaceAll('~1', '/').replaceAll('~0', '~'))
              : undefined,
          document
        )
      assert.ok(target, 'Unresolved reference: ' + value.$ref)
    }

    for (const part of Object.values(value)) {
      visit(part)
    }
  }

  visit(document)

  const declaredTags = new Set(document.tags.map(tag => tag.name))

  for (const entry of operations) {
    const operation = document.paths[entry.path]![entry.method] as {
      responses: Record<string, unknown>
      tags: string[]
    }

    for (const tag of operation.tags) {
      assert.ok(declaredTags.has(tag), 'Undeclared API tag: ' + tag)
    }

    if (!entry.public) {
      assert.ok(operation.responses['401'] && operation.responses['403'])
    }

    if (entry.input) {
      assert.ok(operation.responses['400'] && operation.responses['422'])
    }
  }

  return {
    operations: operations.length,
    schemas: Object.keys(document.components.schemas).length
  }
}

if (import.meta.main) {
  const result = checkOpenApi()
  console.log(
    `OpenAPI checked: ${result.operations} HTTP operations, ${result.schemas} schemas, request examples and local references.`
  )
}
