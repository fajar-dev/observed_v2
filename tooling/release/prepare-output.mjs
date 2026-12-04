import {
  cpSync, existsSync, readFileSync, rmSync, writeFileSync
} from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { outputFiles, verifyOutput } from './verify-output.mjs'

/** Remove debug artifacts and trailing debug comments, preserving executable code and license notices. */
export function prepareOutput(directory) {
  const root = resolve(directory)

  if (!existsSync(join(root, 'server/index.mjs'))) {
    throw new Error('Build the application before preparing release output.')
  }

  let maps = 0
  let directives = 0

  for (const file of outputFiles(root)) {
    if (/\.map(?:\.(?:gz|br))?$/.test(file)) {
      rmSync(file)
      maps++
      continue
    }

    if (!/\.(?:[cm]?js|css)$/.test(file)) {
      continue
    }

    const original = readFileSync(file, 'utf8')
    const content = original
      .replace(/(?:^|[\r\n])[ \t]*\/\/[#@][ \t]*sourceMappingURL[ \t]*=[^\r\n]*[\r\n \t]*$/, '')
      .replace(/\/\*[#@][ \t]*sourceMappingURL[ \t]*=[^*]*\*\/[\r\n \t]*$/, '')

    if (content !== original) {
      writeFileSync(file, content)
      directives++
    }
  }

  return {
    ...verifyOutput(root),
    maps,
    directives
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = process.argv[2] || '.output'
  cpSync(
    fileURLToPath(new URL('../../server/platform/database/migrations/', import.meta.url)),
    join(resolve(directory), 'server/migrations'),
    { recursive: true }
  )
  const result = prepareOutput(directory)
  console.log(
    `Release output prepared: ${result.scripts} JavaScript files; removed ${result.maps} maps and ${result.directives} debug comments.`
  )
}
