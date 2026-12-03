import { valueMappingSchema } from '#shared/domain/value-mapping'
import type { ValueMapping } from '#shared/domain/value-mapping'
import { grafanaColor } from '#shared/utils/import-appearance'

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

/** Convert supported Grafana mappings without applying them to the underlying data. */
export function grafanaValueMappings(
  input: unknown,
  notes: string[],
  classicRangeMappings = false
): ValueMapping[] {
  const result: ValueMapping[] = []

  if (!Array.isArray(input)) {
    if (input !== undefined) {
      notes.push('Invalid value mappings: expected a list.')
    }

    return result
  }

  function append(rule: Record<string, unknown>, display: Record<string, unknown>) {
    const color = grafanaColor(display.color)

    if (display.color && !color) {
      notes.push(
        `Value mapping color "${String(display.color)}" is unsupported; the default color is used.`
      )
    }

    const parsed = valueMappingSchema.safeParse({
      ...rule,
      ...(typeof display.text === 'string' ? { text: display.text } : {}),
      ...(color ? { color } : {})
    })

    if (parsed.success) {
      result.push(parsed.data)
    } else {
      notes.push('Invalid value mapping skipped: check its value, range limits, and display text.')
    }
  }

  function bound(value: unknown) {
    return value === null || value === undefined || value === ''
      ? null
      : typeof value === 'number' || typeof value === 'string'
        ? Number(value)
        : NaN
  }

  for (const raw of input) {
    if (result.length >= 100) {
      notes.push('Only the first 100 value mappings are supported.')
      break
    }

    const entry = object(raw)
    const options = object(entry.options)

    if (classicRangeMappings) {
      if ('from' in entry || 'to' in entry) {
        append(
          {
            type: 'range',
            from: bound(entry.from),
            to: bound(entry.to)
          },
          entry
        )
      } else if (entry.value === 'null' || entry.value === null) {
        append({ type: 'null' }, entry)
      } else {
        append(
          {
            type: 'value',
            value: entry.value
          },
          entry
        )
      }
    } else if (entry.type === 'value') {
      for (const [value, display] of Object.entries(options).sort(
        (a, b) => Number(object(a[1]).index ?? 0) - Number(object(b[1]).index ?? 0)
      )) {
        if (result.length >= 100) {
          notes.push('Only the first 100 value mappings are supported.')
          break
        }

        append(
          {
            type: 'value',
            value
          },
          object(display)
        )
      }
    } else if (entry.type === 'range') {
      append(
        {
          type: 'range',
          from: bound(options.from),
          to: bound(options.to)
        },
        object(options.result)
      )
    } else if (entry.type === 'special' && options.match === 'null') {
      append({ type: 'null' }, object(options.result))
    } else if (entry.type === 'special' && ['true', 'false'].includes(String(options.match))) {
      append(
        {
          type: 'value',
          value: options.match === true || options.match === 'true'
        },
        object(options.result)
      )
    } else {
      notes.push(
        `Value mapping "${String(entry.type ?? 'unknown')}${entry.type === 'special' ? ':' + String(options.match) : ''}" is unsupported and was skipped.`
      )
    }
  }

  return result
}
