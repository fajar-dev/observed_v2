const sections = ['data-sources', 'alert-hooks', 'auth', 'activity-log'] as const
export function useSettingsNavigation() {
  const route = useRoute()
  const router = useRouter()

  return computed({
    get: () => sections.find(section => section === route.query.section) ?? 'data-sources',
    set: (section: string) => {
      void router.replace({
        path: '/settings',
        query: section === 'data-sources' ? {} : { section }
      })
    }
  })
}
