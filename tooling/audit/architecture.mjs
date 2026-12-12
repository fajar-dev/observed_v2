import { dependencyIssues, protectedLayer } from './dependency-policy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const root = process.cwd()

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) {
      return []
    }

    const relative = path.posix.join(directory, entry.name)

    return entry.isDirectory() ? sourceFiles(relative) : entry.isFile() ? [relative] : []
  })
}

const files = ['app', 'server', 'shared'].flatMap(sourceFiles).sort()
const runtimeFiles = files.filter(file => /\.(ts|vue)$/.test(file) && !file.endsWith('.d.ts'))
const source = new Map(files.map(file => [file, fs.readFileSync(file, 'utf8')]))
const autoImports = new Map()
const components = new Map()
const issues = []
const graph = new Map(runtimeFiles.map(file => [file, new Set()]))

function resolveImport(from, specifier) {
  const target = specifier.startsWith('~~/')
    ? specifier.slice(3)
    : specifier.startsWith('~/')
      ? 'app/' + specifier.slice(2)
      : specifier.startsWith('#shared/')
        ? 'shared/' + specifier.slice(8)
        : specifier.startsWith('.')
          ? path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier))
          : undefined

  if (!target) {
    return undefined
  }

  return [target, target + '.ts', target + '.vue', target + '/index.ts'].find(file =>
    source.has(file)
  )
}

for (const match of fs
  .readFileSync('.nuxt/imports.d.ts', 'utf8')
  .matchAll(/export \{([^}]+)\} from ['"]([^'"]+)['"]/g)) {
  const resolved = resolveImport('.nuxt/imports.d.ts', match[2])

  if (resolved) {
    for (const item of match[1].split(',')) {
      autoImports.set(
        item
          .trim()
          .split(/\s+as\s+/)
          .at(-1),
        resolved
      )
    }
  }
}

for (const match of fs
  .readFileSync('.nuxt/components.d.ts', 'utf8')
  .matchAll(/export const (\w+):[^\n]*?import\("([^"]+)"\)/g)) {
  const resolved = resolveImport('.nuxt/components.d.ts', match[2])

  if (resolved) {
    components.set(match[1], resolved)
  }
}

for (const file of runtimeFiles) {
  const text = source.get(file)
  const script = file.endsWith('.vue')
    ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n')
    : text
  const ast = ts.createSourceFile(file, script, ts.ScriptTarget.Latest, true)
  const edges = graph.get(file)
  const addImport = (specifier) => {
    const resolved = resolveImport(file, specifier)

    if (resolved) {
      edges.add(resolved)
    }

    if (
      (specifier.startsWith('~~/server/')
        || specifier.startsWith('~/')
        || specifier.startsWith('#shared/')
        || specifier.startsWith('.'))
      && !resolved
      && !specifier.includes('node_modules')
    ) {
      issues.push(file + ': unresolved import ' + specifier)
    }

    issues.push(...dependencyIssues(file, specifier).map(issue => file + ': ' + issue))
  }

  const visit = (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      && node.moduleSpecifier
      && ts.isStringLiteral(node.moduleSpecifier)
    ) {
      addImport(node.moduleSpecifier.text)
    }

    if (
      ts.isCallExpression(node)
      && node.expression.kind === ts.SyntaxKind.ImportKeyword
      && ts.isStringLiteral(node.arguments[0])
    ) {
      addImport(node.arguments[0].text)
    }

    if (
      ts.isImportTypeNode(node)
      && ts.isLiteralTypeNode(node.argument)
      && ts.isStringLiteral(node.argument.literal)
    ) {
      addImport(node.argument.literal.text)
    }

    if (
      protectedLayer(file)
      && ts.isCallExpression(node)
      && ts.isIdentifier(node.expression)
      && ['fetch', '$fetch', 'useFetch'].includes(node.expression.text)
    ) {
      issues.push(file + ': domain/application performs HTTP access directly')
    }

    // Vite bundles module workers referenced through a static URL relative to this module.
    if (
      ts.isNewExpression(node)
      && ts.isIdentifier(node.expression)
      && node.expression.text === 'URL'
      && node.arguments?.length === 2
      && ts.isStringLiteral(node.arguments[0])
      && /\.worker\.ts$/.test(node.arguments[0].text)
      && node.arguments[1].getText(ast) === 'import.meta.url'
    ) {
      addImport(node.arguments[0].text)
    }

    if (ts.isIdentifier(node) && autoImports.has(node.text)) {
      edges.add(autoImports.get(node.text))
    }

    ts.forEachChild(node, visit)
  }

  visit(ast)

  for (const match of text.matchAll(/<(\w+)\b/g)) {
    if (components.has(match[1])) {
      edges.add(components.get(match[1]))
    }
  }

  if (/<UAlert\b|<RequestError\b/.test(text)) {
    issues.push(file + ': deprecated inline notification')
  }
}

const entries = runtimeFiles.filter(
  file =>
    /^app\/(pages|layouts|plugins|middleware)\//.test(file)
    || /^server\/(api|routes|middleware|plugins)\//.test(file)
    || ['app/app.vue', 'app/error.vue', 'app/app.config.ts'].includes(file)
)

// Nitro loads its configured error handler by filename rather than a runtime import.
for (const match of fs
  .readFileSync('nuxt.config.ts', 'utf8')
  .matchAll(/errorHandler:\s*['"]([^'"]+)['"]/g)) {
  const entry = resolveImport('nuxt.config.ts', match[1])

  if (entry) {
    entries.push(entry)
  } else {
    issues.push('nuxt.config.ts: unresolved error handler ' + match[1])
  }
}

const reachable = new Set()

function visit(file) {
  if (reachable.has(file)) {
    return
  }

  reachable.add(file)

  for (const dependency of graph.get(file) || []) {
    visit(dependency)
  }
}

entries.forEach(visit)
const unreachable = runtimeFiles.filter(file => !reachable.has(file))
issues.push(...unreachable.map(file => file + ': unreachable runtime module'))
const summary = {
  runtimeModules: runtimeFiles.length,
  styleSheets: files.filter(file => file.endsWith('.css')).length,
  featureModules: [
    ...new Set(
      runtimeFiles
        .filter(file => file.includes('/features/'))
        .map(file => file.split('/features/')[1].split('/')[0])
    )
  ].sort(),
  unresolvedOrInvalid: issues
}

if (process.argv.includes('--inventory')) {
  fs.mkdirSync(path.join(root, 'docs/reference'), { recursive: true })
  fs.writeFileSync(
    'docs/reference/source-inventory.json',
    JSON.stringify(
      {
        ...summary,
        files: files.map(file => ({
          path: file,
          lines: source.get(file).split('\n').length - 1,
          reachable: graph.has(file) ? reachable.has(file) : null
        }))
      },
      null,
      2
    ) + '\n'
  )
}

console.log(JSON.stringify(summary, null, 2))

if (issues.length) {
  process.exitCode = 1
}
