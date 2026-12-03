import type { PanelOptions } from '#shared/domain/panel'

export function dictionaryValue<T>(
  dictionary: Record<string, T> | undefined,
  key: string
): T | undefined {
  return dictionary && Object.hasOwn(dictionary, key) ? dictionary[key] : undefined
}

export function fieldAppearance(field: string | undefined, options: PanelOptions) {
  const name = field ?? ''
  const original = Object.entries(options.renameFields).find(([, renamed]) => renamed === name)?.[0]

  return (
    dictionaryValue(options.fieldOptions, name)
    ?? (original ? dictionaryValue(options.fieldOptions, original) : undefined)
    ?? {}
  )
}

export function fieldMetricOptions(field: string | undefined, options: PanelOptions): PanelOptions {
  const appearance = fieldAppearance(field, options)
  const defined = Object.fromEntries(
    Object.entries(appearance).filter(([, value]) => value !== undefined)
  )

  return {
    ...options,
    ...defined,
    valueMappings: appearance.valueMappings ?? options.valueMappings,
    colorMode: appearance.color ? 'fixed' : options.colorMode,
    unit:
      appearance.unit
      || (field ? dictionaryValue(options.fieldUnits, field) : undefined)
      || options.unit
  }
}
