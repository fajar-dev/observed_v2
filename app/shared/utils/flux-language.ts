import { StreamLanguage } from '@codemirror/language'
import type { StringStream } from '@codemirror/language'

const keywords = new Set(
  'and import option if or package builtin then not return testcase else exists'.split(' ')
)

function quoted(stream: StringStream, delimiter: string, characterClass = false) {
  let escaped = false
  let inClass = false

  while (!stream.eol()) {
    const character = stream.next()

    if (!escaped) {
      if (characterClass && character === '[') {
        inClass = true
      }

      if (characterClass && character === ']') {
        inClass = false
      }

      if (character === delimiter && !inClass) {
        break
      }
    }

    escaped = !escaped && character === '\\'
  }
}

/** Lexical highlighting follows the Flux specification; execution validates query semantics. */
export const fluxLanguage = StreamLanguage.define<{ expression: boolean }>({
  name: 'flux',
  startState: () => ({ expression: true }),
  languageData: {
    commentTokens: { line: '//' },
    closeBrackets: { brackets: ['(', '[', '{', '"'] }
  },
  token(stream, state) {
    if (stream.eatSpace()) {
      return null
    }

    if (stream.match('//')) {
      stream.skipToEnd()

      return 'comment'
    }

    if (stream.eat('"')) {
      quoted(stream, '"')
      state.expression = false

      return 'string'
    }

    if (stream.peek() === '/' && state.expression) {
      stream.next()
      quoted(stream, '/', true)
      state.expression = false

      return 'regexp'
    }

    if (stream.match(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?/)) {
      state.expression = false

      return 'number'
    }

    if (stream.match(/^(?:\d+(?:mo|ms|us|µs|ns|y|w|d|h|m|s))+\b/)) {
      state.expression = false

      return 'number'
    }

    if (stream.match(/^(?:\d+(?:\.\d*)?|\.\d+)/)) {
      state.expression = false

      return 'number'
    }

    if (stream.match(/^\$(?:\{[^}\n]*\}|[\w]+)/)) {
      state.expression = false

      return 'variableName.special'
    }

    if (stream.match(/^@[A-Za-z_][\w]*/)) {
      state.expression = false

      return 'meta'
    }

    if (stream.match(/^[\p{L}_][\p{L}\p{N}_]*/u)) {
      const word = stream.current()

      if (keywords.has(word)) {
        state.expression = true

        return 'keyword'
      }

      state.expression = false

      if (word === 'true' || word === 'false') {
        return 'bool'
      }

      if (stream.match(/^\s*:/, false)) {
        return 'propertyName'
      }

      return stream.match(/^\s*\(/, false) ? 'variableName.function' : 'variableName'
    }

    if (stream.match(/^(?:\|>|=>|<-|==|!=|<=|>=|=~|!~|[+\-*/%=<>^?])/)) {
      state.expression = true

      return 'operator'
    }

    const character = stream.next()
    state.expression = ![')', ']', '}'].includes(character ?? '')

    return 'punctuation'
  }
})
