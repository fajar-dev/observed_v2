import type { PanelOptions } from '#shared/domain/panel'

/** Field names come from imports and query results, including JavaScript's inherited keys. */
export function ensurePanelFieldOptions(options: PanelOptions, name: string) {
  if (!options.fieldOptions || !Object.hasOwn(options.fieldOptions, name)) {
    options.fieldOptions = {
      ...options.fieldOptions,
      [name]: {}
    }
  }

  return options.fieldOptions[name]!
}
