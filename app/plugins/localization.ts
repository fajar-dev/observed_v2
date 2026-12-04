import { z } from 'zod'
import { useStorage } from '@vueuse/core'
import { configureFormattingLocale } from '~/shared/utils/date-time'

export default defineNuxtPlugin({
  name: 'localization',
  dependsOn: ['i18n:plugin:route-locale-detect'],
  async setup(app) {
    const stored = useStorage<string>('observed-language', 'en')
    const preference = () => (stored.value === 'id' ? 'id' : 'en')
    await app.$i18n.setLocale(preference())
    watch(
      () => app.$i18n.locale.value,
      (value) => {
        stored.value = value
        configureFormattingLocale(value === 'id' ? 'id' : 'en')
        z.config(value === 'id' ? z.locales.id() : z.locales.en())
      },
      {
        immediate: true,
        flush: 'sync'
      }
    )
    watch(stored, async () => {
      if (app.$i18n.locale.value !== preference()) {
        await app.$i18n.setLocale(preference())
      }
    })
  }
})
