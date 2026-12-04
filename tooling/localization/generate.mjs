import { readFileSync, writeFileSync } from 'node:fs'

const catalog = JSON.parse(
  readFileSync(new URL('../../i18n/locales/en.json', import.meta.url), 'utf8')
)
const keys = Object.fromEntries(
  Object.entries(catalog).flatMap(([section, messages]) =>
    Object.entries(messages).map(([key, message]) => [message, `${section}.${key}`])
  )
)

// Keep source lookup separate from the message functions compiled by Nuxt I18n.
writeFileSync(
  new URL('../../i18n/message-keys.json', import.meta.url),
  JSON.stringify(keys, null, 2) + '\n'
)
console.log('Application message lookup generated from the English catalog.')
