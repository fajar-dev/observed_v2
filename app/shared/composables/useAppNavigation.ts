import type { NavigationMenuItem } from '@nuxt/ui'

export function useAppNavigation() {
  const { t } = useLocalization()

  const { isAdmin } = useAuthentication()
  const route = useRoute()

  return computed<NavigationMenuItem[]>(() =>
    [
      {
        get label() {
          return t('common.overview')
        },
        icon: 'i-lucide-house',
        to: '/',
        exact: true
      },
      {
        get label() {
          return t('common.dashboards')
        },
        icon: 'i-lucide-layout-dashboard',
        to: '/dashboards'
      },
      {
        get label() {
          return t('common.alerts')
        },
        icon: 'i-lucide-bell',
        to: '/alerts'
      },
      ...(isAdmin.value
        ? [
            {
              get label() {
                return t('common.configuration')
              },
              icon: 'i-lucide-settings-2',
              to: '/configuration'
            },
            {
              get label() {
                return t('common.users')
              },
              icon: 'i-lucide-users',
              to: '/users'
            }
          ]
        : [])
    ].map(item => ({
      ...item,
      active: route.path === item.to || (item.to !== '/' && route.path.startsWith(item.to + '/'))
    }))
  )
}
