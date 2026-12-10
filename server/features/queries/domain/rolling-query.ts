import type { QueryRequest } from '#shared/domain/query'
import { queryWindow } from '#shared/utils/query-interpolation'

export interface RollingPolicy {
  intervalMs: number
  aggregated: boolean
  version?: string
  windowEnd?: boolean
}

/** Mask non-executable text before checking a conservative, stateless pipeline subset. */
function executable(query: string) {
  let code = ''

  for (let i = 0; i < query.length;) {
    if (query.startsWith('//', i) || query.startsWith('--', i)) {
      const end = query.indexOf('\n', i)
      i = end < 0 ? query.length : end
      code += ' '
      continue
    }

    if (query.startsWith('/*', i)) {
      const end = query.indexOf('*/', i + 2)

      if (end < 0) {
        return ''
      }

      i = end + 2
      code += ' '
      continue
    }

    const quote = query[i]

    if (
      quote === '"'
      || quote === '\''
      || quote === '`'
      || (quote === '/' && /[=!]~\s*$/.test(code))
    ) {
      let end = i + 1

      for (; end < query.length; end++) {
        if (query[end] === '\\') {
          end++
          continue
        }

        if (query[end] === quote) {
          break
        }
      }

      if (end === query.length) {
        return ''
      }

      code += ' '.repeat(end - i + 1)
      i = end + 1
      continue
    }

    code += query[i++]
  }

  return code
}

function milliseconds(interval: string) {
  const match = /^(\d+)(ms|s|m|h|d|w)$/.exec(interval)

  return match
    ? Number(match[1])
    * ({
      ms: 1,
      s: 1000,
      m: 60000,
      h: 3600000,
      d: 86400000,
      w: 604800000
    }[match[2]!] ?? 0)
    : 0
}

export function rollingPolicy(
  input: QueryRequest,
  language: 'flux' | 'influxql'
): RollingPolicy | undefined {
  const code = executable(input.query).trim()

  if (
    /r\s*\.\s*_(?:start|stop)\b/.test(code)
    || /r\s*\[\s*["']_(?:start|stop)["']\s*\]/.test(input.query)
  ) {
    return
  }

  // Range-dependent expressions, selectors and stateful transforms need a full evaluation.
  if (
    /\$__(?!interval\b|interval_ms\b|timeFilter\b)|v\.(?!timeRangeStart\b|timeRangeStop\b|windowPeriod\b|defaultBucket\b)/.test(
      code
    )
  ) {
    return
  }

  if (
    [...code.matchAll(/\$\{(__[A-Za-z0-9_]+)(?::[^}]*)?\}/g)].some(
      match => !['__interval', '__interval_ms'].includes(match[1]!)
    )
  ) {
    return
  }

  // Computed record indexing could read range metadata without naming it literally.
  if (
    [...input.query.matchAll(/\br\s*\[([^\]]*)\]/g)].some(
      match => !/^\s*"[^"\\]*"\s*$/.test(match[1]!)
    )
  ) {
    return
  }

  const macro = milliseconds(queryWindow(input).interval)

  if (language === 'flux') {
    if (!/^from\s*\(/.test(code) || /;|\byield\s*\(.*\)\s*\S/.test(code)) {
      return
    }

    const names = [...code.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].map(match => match[1]!)

    if (
      names.some(
        name =>
          ![
            'from',
            'range',
            'filter',
            'keep',
            'drop',
            'group',
            'yield',
            'contains',
            'aggregateWindow'
          ].includes(name)
      )
    ) {
      return
    }

    if (
      names.filter(name => name === 'from').length !== 1
      || names.filter(name => name === 'range').length !== 1
      || names.filter(name => name === 'aggregateWindow').length > 1
    ) {
      return
    }

    if (
      [...code.matchAll(/v\.timeRangeStart\b/g)].length !== 1
      || [...code.matchAll(/v\.timeRangeStop\b/g)].length !== 1
    ) {
      return
    }

    if (
      !/range\s*\(\s*start\s*:\s*v\.timeRangeStart\s*,\s*stop\s*:\s*v\.timeRangeStop\s*\)/.test(
        code
      )
    ) {
      return
    }

    for (const match of input.query.matchAll(
      /\b(keep|drop)\s*\(\s*columns\s*:\s*(\[[^\]]*\])\s*\)/g
    )) {
      try {
        const columns = JSON.parse(match[2]!)

        if (match[1] === 'keep' ? !columns.includes('_time') : columns.includes('_time')) {
          return
        }
      } catch {
        return
      }
    }

    if (
      names.includes('keep')
      && ![...input.query.matchAll(/\bkeep\s*\(\s*columns\s*:\s*\[[^\]]*\]\s*\)/g)].length
    ) {
      return
    }

    const windows = [...code.matchAll(/aggregateWindow\s*\(([^()]*)\)/g)]

    if (!names.includes('aggregateWindow')) {
      return {
        intervalMs: 0,
        aggregated: false
      }
    }

    if (windows.length !== 1) {
      return
    }

    const args = windows[0]![1]!
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)

    if (
      args.length !== 3
      || !args.some(value => /^fn\s*:\s*(mean|min|max|sum|count|first|last)$/.test(value))
      || !args.some(value => /^createEmpty\s*:\s*false$/.test(value))
    ) {
      return
    }

    const every = args.find(value => /^every\s*:/.test(value))?.replace(/^every\s*:\s*/, '')
    const interval = ['v.windowPeriod', '$__interval', '${__interval}'].includes(every ?? '')
      ? macro
      : milliseconds(every ?? '')

    return interval >= 1
      ? {
          intervalMs: interval,
          aggregated: true,
          windowEnd: true
        }
      : undefined
  }

  if (
    !/^SELECT\b/i.test(code)
    || /\b(SELECT|INTO|LIMIT|SLIMIT|OFFSET|SOFFSET|ORDER|TZ)\b/gi.exec(code.slice(6))
  ) {
    return
  }

  if (
    !/\bWHERE\b/i.test(code)
    || /\b(?:OR|NOT)\b/i.test(code)
    || [...code.matchAll(/\$timeFilter\b|\$__timeFilter\(\)/g)].length !== 1
  ) {
    return
  }

  const functions = [...code.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].map(match =>
    match[1]!.toLowerCase()
  )

  if (
    functions.some(
      name =>
        !['mean', 'min', 'max', 'sum', 'count', 'first', 'last', 'time', '__timefilter'].includes(
          name
        )
    )
  ) {
    return
  }

  const match = /\bGROUP\s+BY\s+time\s*\(\s*(\d+(?:ms|s|m|h|d|w)|\$__interval)\s*\)/i.exec(code)

  if (!match) {
    return functions.some(name => name !== '__timefilter')
      ? undefined
      : {
          intervalMs: 0,
          aggregated: false
        }
  }

  const interval = match[1] === '$__interval' ? macro : milliseconds(match[1]!)

  if (!interval || /\bfill\s*\(/i.test(code)) {
    return
  }

  return {
    intervalMs: interval,
    aggregated: true
  }
}

export function rollingIdentity(input: QueryRequest, version = '') {
  return JSON.stringify([
    input.dataSourceId,
    input.query,
    input.range,
    Object.entries(input.variables ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    version
  ])
}
