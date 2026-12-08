/** Keep Flux package/import declarations ahead of application-supplied option values. */
export function withFluxPrelude(statement: string, prelude: string) {
  let cursor = 0
  let boundary = 0
  let packageAllowed = true

  while (cursor < statement.length) {
    while (/\s/.test(statement[cursor] ?? '') && cursor < statement.length) {
      cursor++
    }

    if (statement.startsWith('//', cursor)) {
      const newline = statement.indexOf('\n', cursor)
      cursor = newline < 0 ? statement.length : newline + 1
      continue
    }

    const remaining = statement.slice(cursor)
    const declaration = (
      packageAllowed
        ? /^(?:package\s+[\p{L}_][\p{L}\p{N}_]*|import\s+(?:[\p{L}_][\p{L}\p{N}_]*\s+)?"(?:[^"\\\r\n]|\\.)*")/u
        : /^import\s+(?:[\p{L}_][\p{L}\p{N}_]*\s+)?"(?:[^"\\\r\n]|\\.)*"/u
    ).exec(remaining)

    if (!declaration) {
      break
    }

    packageAllowed = false
    cursor += declaration[0].length
    boundary = cursor
  }

  const prefix = statement.slice(0, boundary)

  return (prefix ? prefix + '\n' : '') + prelude + '\n' + statement.slice(boundary)
}
