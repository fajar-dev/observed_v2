export function useConfigurationNavigation() {
  const route = useRoute()
  const router = useRouter()
  usePageSeo(
    'Configuration',
    'Connect InfluxDB data and configure SMTP email accounts in Observed.'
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
