import { describe, expect, test } from 'bun:test'
import english from '../../i18n/locales/en.json'
import indonesian from '../../i18n/locales/id.json'
import messageKeys from '../../i18n/message-keys.json'
import { applicationMessageKey } from '../../app/shared/utils/localization'

const flatten = (messages: Record<string, Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(messages).flatMap(([group, values]) =>
      Object.entries(values).map(([key, value]) => [`${group}.${key}`, value])
    )
  )

describe('English and Indonesian catalogs', () => {
  test('both languages cover identical messages and preserve interpolation contracts', () => {
    const en = flatten(english)
    const id = flatten(indonesian)
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort())

    for (const [key, message] of Object.entries(en)) {
      expect(id[key]?.trim().length).toBeGreaterThan(0)
      const parameters = (value: string) =>
        [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
      expect(parameters(id[key]!)).toEqual(parameters(message))
    }
  })

  test('generated application-copy lookup matches the current English catalog', () => {
    const expected = Object.fromEntries(
      Object.entries(flatten(english)).map(([key, value]) => [value, key])
    )
    expect(messageKeys).toEqual(expected)
  })

  test('application-copy lookup leaves unknown names and query text untouched', () => {
    expect(applicationMessageKey('Dashboards')).toBeDefined()
    expect(applicationMessageKey('My custom dashboard')).toBeUndefined()
    expect(applicationMessageKey('select mean(value) from application_metrics')).toBeUndefined()
  })
})
