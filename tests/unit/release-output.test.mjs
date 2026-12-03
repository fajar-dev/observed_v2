import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { verifyOutput } from '../../tooling/release/verify-output.mjs'

test('release verification rejects emitted maps, compressed maps, and inline maps in browser and server code', () => {
  const directory = mkdtempSync(join(tmpdir(), 'observed-release-test-'))

  try {
    mkdirSync(join(directory, 'server'))
    mkdirSync(join(directory, 'public'))
    writeFileSync(join(directory, 'server/index.mjs'), 'export const runtime = true;')
    assert.equal(verifyOutput(directory).scripts, 1)

    for (const name of [
      'server/index.mjs.map',
      'public/client.js.map',
      'public/client.js.map.br',
      'public/client.js.map.gz'
    ]) {
      const file = join(directory, name)
      writeFileSync(file, '{}')
      assert.throws(() => verifyOutput(directory), /source map file/)
      rmSync(file)
    }

    for (const [name, source] of [
      ['server/index.mjs', 'export const runtime=true;\n//# sourceMappingURL=index.mjs.map'],
      ['public/client.js', 'const a=1;\n//# sourceMappingURL=data:application/json;base64,e30='],
      ['public/client.js', 'const a=1;//# sourceMappingURL=data:application/json;base64,e30='],
      ['public/styles.css', 'body{}/*# sourceMappingURL=styles.css.map */']
    ]) {
      writeFileSync(join(directory, name), source)
      assert.throws(() => verifyOutput(directory), /source map directive/)

      if (name === 'server/index.mjs') {
        writeFileSync(join(directory, name), 'export const runtime=true;')
      } else {
        rmSync(join(directory, name))
      }
    }

    // Ordinary strings containing this term are not debug directives.
    writeFileSync(join(directory, 'public/client.js'), 'const label="sourceMappingURL";')
    assert.equal(verifyOutput(directory).scripts, 2)
    assert.throws(() => verifyOutput(join(directory, 'absent')), /Build the application/)
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    })
  }
})

test('release preparation removes debug artifacts while preserving code and license comments', async () => {
  const { prepareOutput } = await import('../../tooling/release/prepare-output.mjs')
  const directory = mkdtempSync(join(tmpdir(), 'observed-release-cleanup-'))

  try {
    mkdirSync(join(directory, 'server'))
    mkdirSync(join(directory, 'public'))
    const code = '/*! Third-party license notice */\nexport const label="sourceMappingURL";'
    writeFileSync(
      join(directory, 'server/index.mjs'),
      code + '\n//# sourceMappingURL=index.mjs.map\n'
    )
    writeFileSync(join(directory, 'server/index.mjs.map'), '{"sourcesContent":["original code"]}')
    writeFileSync(
      join(directory, 'public/styles.css'),
      '/*! Styles license */\nbody{}/*# sourceMappingURL=data:application/json;base64,e30= */'
    )
    const result = prepareOutput(directory)
    assert.equal(result.maps, 1)
    assert.equal(result.directives, 2)
    const { readFileSync, existsSync } = await import('node:fs')
    assert.equal(readFileSync(join(directory, 'server/index.mjs'), 'utf8'), code)
    assert.equal(
      readFileSync(join(directory, 'public/styles.css'), 'utf8'),
      '/*! Styles license */\nbody{}'
    )
    assert.equal(existsSync(join(directory, 'server/index.mjs.map')), false)
    assert.equal(prepareOutput(directory).directives, 0)
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    })
  }
})
