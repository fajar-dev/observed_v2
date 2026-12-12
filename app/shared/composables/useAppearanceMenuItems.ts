import type { DropdownMenuItem } from '@nuxt/ui'

export function useAppearanceMenuItems() {
  const { t } = useLocalization()
  const colorMode = useColorMode()
  const options = [
    {
      get label() {
        return t('common.light')
      },
      value: 'light',
      icon: 'i-lucide-sun'
    },
    {
      get label() {
        return t('common.dark')
      },
      value: 'dark',
      icon: 'i-lucide-moon'
    },
    {
      get label() {
        return t('common.system')
      },
      value: 'system',
      icon: 'i-lucide-monitor'
    }
  ] as const

  return computed<DropdownMenuItem[]>(() =>
    options.map(option => ({
      label: option.label,
      icon: option.icon,
      type: 'checkbox',
      checked: colorMode.preference === option.value,
      onSelect: () => {
        colorMode.preference = option.value
      }
    }))
  )
}
