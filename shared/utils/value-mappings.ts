import type { ValueMapping } from '../domain/value-mapping'

/** First match wins. Exact mappings use the displayed scalar identity; ranges retain numeric meaning. */
export function findValueMapping(
  value: unknown,
  mappings?: readonly ValueMapping[]
): ValueMapping | undefined {
  return mappings?.find((mapping) => {
    if (mapping.type === 'null') {
      return value === null || value === undefined
    }

    if (mapping.type === 'range') {
      return (
        typeof value === 'number'
        && Number.isFinite(value)
        && (mapping.from === null || value >= mapping.from)
        && (mapping.to === null || value <= mapping.to)
      )
    }

    return (
      value !== null
      && value !== undefined
      && ['number', 'string', 'boolean'].includes(typeof value)
      && String(value) === String(mapping.value)
    )
  })
}
