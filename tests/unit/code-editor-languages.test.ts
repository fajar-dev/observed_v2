import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Compartment, EditorState } from '@codemirror/state'
import { ensureSyntaxTree } from '@codemirror/language'
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight'
import { codeLanguage } from '~~/app/shared/utils/code-editor-languages'
import type { CodeLanguage } from '~~/app/shared/utils/code-editor-languages'

const highlighter = tagHighlighter([
  {
    tag: tags.keyword,
    class: 'keyword'
  },
  {
    tag: tags.string,
    class: 'string'
  },
  {
    tag: tags.regexp,
    class: 'regexp'
  },
  {
    tag: tags.number,
    class: 'number'
  },
  {
    tag: tags.bool,
    class: 'bool'
  },
  {
    tag: tags.comment,
    class: 'comment'
  },
  {
    tag: tags.function(tags.variableName),
    class: 'function'
  },
  {
    tag: tags.standard(tags.name),
    class: 'builtin'
  },
  {
    tag: tags.special(tags.variableName),
    class: 'variable'
  },
  {
    tag: tags.propertyName,
    class: 'property'
  },
  {
    tag: tags.operator,
    class: 'operator'
  }
])

function tokens(doc: string, language: CodeLanguage) {
  const state = EditorState.create({
    doc,
    extensions: [codeLanguage(language)]
  })
  const tree = ensureSyntaxTree(state, doc.length, 1000)!
  const result: {
    text: string
    style: string
  }[] = []
  highlightTree(tree, highlighter, (from, to, style) =>
    result.push({
      text: doc.slice(from, to),
      style
    })
  )

  return result
}

test('Flux highlights its own keywords, functions, composite durations, timestamps, regexes and variables', () => {
  const source =
    'import "math"\noption start = 2026-12-07T00:00:00Z\nfrom(bucket: "sensors") |> range(start: -1h30m) |> filter(fn: (r) => r._field =~ /strain[\\/a-z]+/ and r.active == true)\nname = ${sensor:regex}'
  const result = tokens(source, 'flux')

  for (const [text, style] of [
    ['import', 'keyword'],
    ['option', 'keyword'],
    ['from', 'function'],
    ['bucket', 'property'],
    ['"sensors"', 'string'],
    ['1h30m', 'number'],
    ['2026-12-07T00:00:00Z', 'number'],
    ['/strain[\\/a-z]+/', 'regexp'],
    ['true', 'bool'],
    ['${sensor:regex}', 'variable']
  ]) {
    assert.ok(
      result.some(token => token.text === text && token.style === style),
      `${text}: ${JSON.stringify(result)}`
    )
  }
})

test('Flux preserves comments inside strings/regexes and distinguishes numeric division', () => {
  const result = tokens(
    'url = "https://sensor//a"\nratio = 10 / 2 // divide\npattern = /[/a-z]+/\nαβ = 3',
    'flux'
  )
  assert.deepEqual(
    result.filter(token => token.style === 'comment').map(token => token.text),
    ['// divide']
  )
  assert.ok(result.some(token => token.text === '/' && token.style === 'operator'))
  assert.ok(result.some(token => token.text === '/[/a-z]+/' && token.style === 'regexp'))
})

test('InfluxQL highlights case-insensitive query keywords, quoted identifiers, strings, functions and time macros', () => {
  const result = tokens(
    'SELECT mean("strain") FROM "sensors" WHERE $timeFilter AND "sensor" = \'S-01\' GROUP BY time($__interval)\nshow field keys -- fields',
    'influxql'
  )

  for (const text of ['SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'show', 'field', 'keys']) {
    assert.ok(
      result.some(
        token => token.text.toLowerCase().includes(text.toLowerCase()) && token.style === 'keyword'
      ),
      JSON.stringify(result)
    )
  }

  assert.ok(result.some(token => token.text === 'mean' && token.style === 'builtin'))
  assert.ok(result.some(token => token.text === '\'S-01\'' && token.style === 'string'))
  assert.ok(!result.some(token => token.text === '"strain"' && token.style === 'string'))
  assert.ok(result.some(token => token.text === '$timeFilter' && token.style === 'variable'))
})

test('JSON stays supported and switching language preserves the document', () => {
  assert.ok(tokens('{"sensor": "SG-01"}', 'json').some(token => token.style === 'property'))
  const language = new Compartment()
  const doc = 'from(bucket: "sensors")'
  const state = EditorState.create({
    doc,
    extensions: [language.of(codeLanguage('flux'))]
  })
  const changed = state.update({ effects: language.reconfigure(codeLanguage('influxql')) }).state
  assert.equal(changed.doc.toString(), doc)
  assert.equal(changed.selection.main.head, state.selection.main.head)
})
