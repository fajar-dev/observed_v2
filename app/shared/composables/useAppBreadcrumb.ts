import type { BreadcrumbItem } from '@nuxt/ui'
import type { MaybeRefOrGetter } from 'vue'

function useBreadcrumbTitles() {
  return useState<Record<string, string>>('application-breadcrumb-titles', () => ({}))
}

export function useBreadcrumbTitle(title: MaybeRefOrGetter<string | undefined>) {
  const path = useRoute().path
  const titles = useBreadcrumbTitles()
  watch(
    () => toValue(title),
    (value) => {
      if (value) {
        titles.value[path] = value
      }
    },
    { immediate: true }
  )
  onScopeDispose(() => Reflect.deleteProperty(titles.value, path))
}

export function useAppBreadcrumb() {
  const { t } = useLocalization()
  const route = useRoute()
  const titles = useBreadcrumbTitles()
  const { data: dashboards } = useDashboards()

  return computed<BreadcrumbItem[]>(() => {
    if (route.path === '/dashboards') {
      return [{ label: t('common.dashboards') }]
    }

    if (route.path.startsWith('/dashboards/') && route.params.id) {
      const title =
        route.params.id === 'new'
          ? titles.value[route.path] || t('common.newDashboard')
          : titles.value[route.path]
            || dashboards.value.find(dashboard => dashboard.id === route.params.id)?.name
            || t('common.loadingDashboard')

      return [
        {
          label: t('common.dashboards'),
          to: '/dashboards'
        },
        { label: title }
      ]
    }

    if (route.path === '/alerts') {
      return [{ label: t('common.alerts') }]
    }

    if (route.path === '/users') {
      return [{ label: t('common.users') }]
    }

    if (route.path === '/profile') {
      return [{ label: t('common.profile') }]
    }

    if (route.path === '/configuration') {
      return [{ label: t('common.configuration') }]
    }

    return [{ label: t('common.overview') }]
  })
}
