import type { DropdownMenuItem } from '@nuxt/ui'

export function useLanguageMenuItems() {
  const { locale, setLocale } = useLocalization()

  return computed<DropdownMenuItem[]>(() => [
    {
      label: 'English',
      type: 'checkbox',
      checked: locale.value === 'en',
      onSelect: () => setLocale('en')
    },
    {
      label: 'Bahasa Indonesia',
      type: 'checkbox',
      checked: locale.value === 'id',
      onSelect: () => setLocale('id')
    }
  ])
}
