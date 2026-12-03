import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import * as prettier from 'prettier'
import { parse } from '@vue/compiler-sfc'

const root = fileURLToPath(new URL('../../', import.meta.url))
const check = process.argv.includes('--check')
const directories = ['app', 'server', 'shared', 'tests', 'tooling']
const sourceExtension = /\.(?:ts|js|mjs|cjs|vue|css)$/

async function sourceFiles(directory) {
  const entries = await fs.readdir(path.join(root, directory), { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const relative = path.join(directory, entry.name)

    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(relative)))
    } else if (sourceExtension.test(entry.name)) {
      files.push(relative)
    }
  }

  return files
}

async function formatSource(source, filePath, configuration) {
  if (filePath.endsWith('.vue')) {
    const { descriptor } = parse(source, { filename: filePath })
    const blocks = [descriptor.script, descriptor.scriptSetup, ...descriptor.styles]
      .filter(block => block && !block.src)
      .sort((first, second) => second.loc.start.offset - first.loc.start.offset)

    for (const block of blocks) {
      const parser =
        block.type === 'style' ? block.lang || 'css' : block.lang === 'ts' ? 'typescript' : 'babel'
      const content = await prettier.format(block.content, {
        ...configuration,
        parser
      })
      source =
        source.slice(0, block.loc.start.offset)
        + '\n'
        + content
        + source.slice(block.loc.end.offset)
    }
  }

  return prettier.format(source, {
    ...configuration,
    filepath: filePath
  })
}

const files = (await Promise.all(directories.map(sourceFiles))).flat()
const rootEntries = await fs.readdir(root, { withFileTypes: true })

files.push(
  ...rootEntries
    .filter(entry => entry.isFile() && sourceExtension.test(entry.name))
    .map(entry => entry.name)
)
files.sort()

const eslint = new ESLint({
  cwd: root,
  fix: true
})
const changed = []
const failures = []

for (const file of files) {
  const filePath = path.join(root, file)
  const original = await fs.readFile(filePath, 'utf8')
  const ignored = await eslint.isPathIgnored(filePath)
  const lint = async source =>
    ignored
      ? {
          output: source,
          errorCount: 0,
          warningCount: 0
        }
      : (await eslint.lintText(source, { filePath }))[0]
  const linted = await lint(original)
  const configuration = await prettier.resolveConfig(filePath)
  const formatted = await formatSource(linted.output ?? original, filePath, configuration)
  const result = await lint(formatted)
  const output = result.output ?? formatted

  if (result.errorCount || result.warningCount) {
    failures.push(result)
  }

  if (output !== original) {
    changed.push(file)

    if (!check) {
      await fs.writeFile(filePath, output)
    }
  }
}

if (failures.length) {
  const formatter = await eslint.loadFormatter('stylish')
  console.error(formatter.format(failures))
}

if (check && changed.length) {
  console.error('Run bun run format to update:\n' + changed.join('\n'))
}

console.log(
  `${check ? 'Checked' : 'Formatted'} ${files.length} source files; ${changed.length} ${check ? 'need formatting' : 'updated'}.`
)

if (failures.length || (check && changed.length)) {
  process.exitCode = 1
}
