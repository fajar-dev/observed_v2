import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, relative, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function* outputFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name)

    if (entry.isSymbolicLink()) {
      throw new Error('Unexpected symbolic link in release output: ' + file)
    }

    if (entry.isDirectory()) {
      yield* outputFiles(file)
    } else {
      yield file
    }
  }
}

/** Validate release files without altering generated code or third-party notices. */
export function verifyOutput(directory) {
  const root = resolve(directory)

  if (!existsSync(join(root, 'server/index.mjs')) || !existsSync(join(root, 'public'))) {
    throw new Error('Build the application before checking release output.')
  }

  const issues = []
  let scripts = 0

  for (const file of outputFiles(root)) {
    if (/\.map(?:\.(?:gz|br))?$/.test(file)) {
      issues.push(relative(root, file) + ': source map file')
    }

    if (!/\.(?:[cm]?js|css|html)$/.test(file)) {
      continue
    }

    const content = readFileSync(file, 'utf8')

    if (/\.(?:[cm]?js)$/.test(file)) {
      scripts++
    }

    if (/\/\/[#@]\s*sourceMappingURL\s*=|\/\*[#@]\s*sourceMappingURL\s*=/.test(content)) {
      issues.push(relative(root, file) + ': source map directive')
    }
  }

  if (!scripts) {
    issues.push('No runtime JavaScript was found')
  }

  if (issues.length) {
    throw new Error('Release output verification failed:\n' + issues.join('\n'))
  }

  return { scripts }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = process.argv[2] || '.output'
  const { scripts } = verifyOutput(directory)
  const folder = join(resolve(directory), 'server/migrations')
  const journal = JSON.parse(readFileSync(join(folder, 'meta/_journal.json'), 'utf8'))

  for (const entry of journal.entries) {
    if (!existsSync(join(folder, entry.tag + '.sql'))) {
      throw new Error('Missing database migration asset')
    }
  }

  console.log(
    `Release output verified: ${scripts} JavaScript files; no source map files or directives.`
  )
}
