export function useConfigurationNavigation() {
  const { t } = useLocalization()

  const route = useRoute()
  const router = useRouter()
  usePageSeo(
    () => t('configuration.configuration'),
    () => t('configuration.configureDataSourcesAndAlertHooks')
  )

  return computed({
    get: () => (route.query.section === 'alert-hooks' ? 'alert-hooks' : 'data-sources'),
    set: (value: string) => {
      void router.replace({
        path: '/configuration',
        query: value === 'alert-hooks' ? { section: 'alert-hooks' } : {}
      })
    }
  })
}
