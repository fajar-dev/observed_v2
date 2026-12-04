import { applicationMessageKey } from '~/shared/utils/localization'

type LabelledOption = { label: string }

export function useLocalization() {
  const i18n = useNuxtApp().$i18n
  const translate = (message: string) => {
    const key = applicationMessageKey(message)

    return key ? i18n.t(key) : message
  }

  return {
    t: i18n.t,
    locale: i18n.locale,
    setLocale: i18n.setLocale,
    translate,
    localizeChoices<T extends string>(values: readonly T[]) {
      return values.map(value => ({
        label: i18n.t('choices.' + value),
        value
      }))
    },
    localizeOptions<T extends LabelledOption>(options: readonly T[]): T[] {
      return options.map(option => ({
        ...option,
        label: translate(option.label)
      }))
    }
  }
}
