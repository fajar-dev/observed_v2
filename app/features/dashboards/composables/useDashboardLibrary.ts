import type { Dashboard } from '#shared/domain/dashboard'

function createDashboardLibrary() {
  const router = useRouter()
  const apiRequest = useApiRequest()
  const { refreshAccess } = useAuthentication()
  const {
    canCreateDashboard: canWrite,
    canEditDashboard,
    canDeleteDashboard
  } = useAccessPermissions()
  usePageSeo('Dashboards', 'Build and organize custom dashboards with InfluxDB data.')
  const { data: dashboards, error: loadError, status, refresh } = useDashboards()
  const { data: sources, error: sourcesError, hasDataSources } = useDataSourceRequirement(canWrite)
  const { busy, perform, error } = useAsyncAction()
  const importer = useDashboardImport(sources, refresh)
  const filter = ref('')
  const folder = ref('@all')
  const view = ref('list')
  const sort = ref('updated')
  const folderOpen = ref(false)
  const folderName = ref('')
  const removeOpen = ref(false)
  const selected = ref<Dashboard>()
  const { data: folders, refresh: refreshFolders } = useDashboardFolders()
  const folderNames = computed(() =>
    [
      ...new Set([
        ...folders.value.map(item => item.name),
        ...dashboards.value.flatMap(item => (item.folder ? [item.folder] : []))
      ])
    ].sort()
  )
  const route = useRoute()
  let openedFromRoute = false
  watch(
    () => [route.query.import, canWrite.value, hasDataSources.value],
    () => {
      if (!route.query.import) {
        openedFromRoute = false
      }

      if (route.query.import && canWrite.value && hasDataSources.value && !openedFromRoute) {
        openedFromRoute = true
        importer.startImport()
      }
    },
    { immediate: true }
  )
  watch(importer.open, (open) => {
    if (!open && route.query.import) {
      void router.replace({
        path: route.path,
        query: {
          ...route.query,
          import: undefined
        }
      })
    }
  })
  const filtered = computed(() => {
    const list = dashboards.value.filter(
      item =>
        `${item.name} ${item.description}`.toLowerCase().includes(filter.value.toLowerCase().trim())
        && (folder.value === '@all' || 'folder:' + (item.folder || 'General') === folder.value)
    )

    return [...list].sort((a, b) =>
      sort.value === 'name' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)
    )
  })

  async function createFolder() {
    await perform(async () => {
      await apiRequest('dashboard-folders', {
        method: 'POST',
        body: { name: folderName.value }
      })
      folderOpen.value = false
      folderName.value = ''
      await refreshFolders()
    })
  }

  async function duplicate(item: Dashboard) {
    if (!hasDataSources.value) {
      return
    }

    await perform(async () => {
      const saved = await apiRequest<Dashboard>('dashboards', {
        method: 'POST',
        body: {
          ...item,
          name: (item.name + ' copy').slice(0, 120)
        }
      })
      await refreshAccess()
      await refresh()
      await router.push('/dashboards/' + saved.id)
    })
  }

  async function remove() {
    if (!selected.value) {
      return
    }

    await perform(async () => {
      await apiRequest('dashboards/' + selected.value!.id, { method: 'DELETE' })
      removeOpen.value = false
      await refresh()
    })
  }

  function rowMenu(item: Dashboard) {
    if (!canEditDashboard(item.id)) {
      return [
        {
          label: 'Open dashboard',
          icon: 'i-lucide-layout-dashboard',
          to: '/dashboards/' + item.id
        },
        {
          label: 'Export JSON',
          icon: 'i-lucide-download',
          onSelect: () => downloadFile(item.name + '.json', JSON.stringify(item, null, 2))
        }
      ]
    }

    return [
      {
        label: 'Open dashboard',
        icon: 'i-lucide-layout-dashboard',
        to: '/dashboards/' + item.id
      },
      ...(canWrite.value
        ? [
            {
              label: 'Duplicate',
              icon: 'i-lucide-copy',
              disabled: !hasDataSources.value,
              onSelect: () => duplicate(item)
            }
          ]
        : []),
      {
        label: 'Export JSON',
        icon: 'i-lucide-download',
        onSelect: () => downloadFile(item.name + '.json', JSON.stringify(item, null, 2))
      },
      ...(canDeleteDashboard(item)
        ? [
            {
              label: 'Remove',
              icon: 'i-lucide-trash-2',
              color: 'error' as const,
              onSelect: () => {
                selected.value = item
                error.value = ''
                removeOpen.value = true
              }
            }
          ]
        : [])
    ]
  }

  return {
    dashboards,
    loadError,
    status,
    refresh,
    sources,
    sourcesError,
    hasDataSources,
    busy,
    perform,
    error,
    importer,
    filter,
    folder,
    view,
    sort,
    folderOpen,
    folderName,
    removeOpen,
    selected,
    folders,
    refreshFolders,
    folderNames,
    route,
    filtered,
    createFolder,
    duplicate,
    remove,
    rowMenu,
    startImport: importer.startImport
  }
}

const context = createFeatureContext(createDashboardLibrary, 'DashboardLibrary')
export const provideDashboardLibrary = context.provide
export const useDashboardLibrary = context.use
