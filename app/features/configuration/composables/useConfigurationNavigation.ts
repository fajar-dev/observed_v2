export function useConfigurationNavigation() {
  const { t } = useLocalization()

  const route = useRoute()
  const router = useRouter()
  usePageSeo(
    () => t('configuration.configuration'),
    () => t('configuration.connectInfluxdbDataAndConfigureSmtpEmailAccountsInObserved')
  )

  return computed({
    get: () => (route.query.section === 'smtp-accounts' ? 'smtp-accounts' : 'data-sources'),
    set: (value: string) => {
      void router.replace({
        path: '/configuration',
        query: value === 'smtp-accounts' ? { section: 'smtp-accounts' } : {}
      })
    }
  })
}
