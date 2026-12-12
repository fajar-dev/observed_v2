import type { Dashboard } from '#shared/domain/dashboard'
import type { DashboardSummary } from '#shared/domain/catalog'

function createDashboardLibrary() {
  const { t } = useLocalization()

  const router = useRouter()
  const apiRequest = useApiRequest()
  const { canWrite } = useAuthentication()
  usePageSeo(
    () => t('overview.dashboards'),
    () => t('dashboards.buildAndOrganizeCustomDashboardsWithInfluxdbData')
  )
  const { data: folders, refresh: refreshFolders } = useDashboardFolders()
  const lifecycle = ref<'active' | 'deleted'>('active')
  const filter = ref('')
  const folder = ref('@all')
  const sort = ref('updated')
  const collection = useServerCollection<DashboardSummary>('dashboards', () => ({
    lifecycle: lifecycle.value,
    folder:
      folder.value === '@general' ? '' : folders.value.find(item => item.id === folder.value)?.name
  }))
  const {
    data: dashboards, error: loadError, status, refresh, page, limit, total
  } = collection
  watch(filter, (value) => {
    collection.search.value = value
  })
  watch(sort, (value) => {
    collection.sort.value = value
    collection.order.value = value === 'name' ? 'asc' : 'desc'
  })
  const { data: sources, error: sourcesError, hasDataSources } = useDataSourceRequirement(canWrite)
  const { busy, perform, error } = useAsyncAction()
  const importer = useDashboardImport(sources, refresh)
  const view = ref('list')
  const folderOpen = ref(false)
  const folderName = ref('')
  const removeOpen = ref(false)
  const selected = ref<DashboardSummary>()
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

  async function duplicate(item: DashboardSummary) {
    if (!hasDataSources.value) {
      return
    }

    await perform(async () => {
      const saved = await apiRequest<Dashboard>('dashboards', {
        method: 'POST',
        body: {
          ...(await apiRequest<Dashboard>('dashboards/' + item.id)),
          name: (item.name + ' copy').slice(0, 120)
        }
      })
      await refresh()
      await router.push('/dashboards/' + saved.id)
    })
  }

  async function remove() {
    if (!selected.value) {
      return
    }

    await perform(async () => {
      await apiRequest(
        'dashboards/' + selected.value!.id + (lifecycle.value === 'deleted' ? '/permanent' : ''),
        { method: 'DELETE' }
      )
      removeOpen.value = false
      await refresh()
    })
  }

  async function restore(item: DashboardSummary) {
    await perform(async () => {
      await apiRequest('dashboards/' + item.id + '/restore', { method: 'POST' })
      await refresh()
    })
  }

  function rowMenu(item: DashboardSummary) {
    if (lifecycle.value === 'deleted') {
      return canWrite.value
        ? [
            {
              label: t('common.restore'),
              icon: 'i-lucide-undo-2',
              onSelect: () => restore(item)
            },
            {
              label: t('common.deletePermanently'),
              icon: 'i-lucide-trash-2',
              color: 'error' as const,
              onSelect: () => {
                selected.value = item
                error.value = ''
                removeOpen.value = true
              }
            }
          ]
        : []
    }

    return [
      {
        get label() {
          return t('dashboards.openDashboard')
        },
        icon: 'i-lucide-layout-dashboard',
        to: '/dashboards/' + item.id
      },
      ...(canWrite.value
        ? [
            {
              get label() {
                return t('dashboards.duplicate')
              },
              icon: 'i-lucide-copy',
              disabled: !hasDataSources.value,
              onSelect: () => duplicate(item)
            }
          ]
        : []),
      {
        get label() {
          return t('dashboards.exportJson')
        },
        icon: 'i-lucide-download',
        onSelect: () =>
          perform(async () => {
            const detail = await apiRequest<Dashboard>('dashboards/' + item.id)
            downloadFile(item.name + '.json', JSON.stringify(detail, null, 2))
          })
      },
      ...(canWrite.value
        ? [
            {
              get label() {
                return t('common.moveToDeleted')
              },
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
    lifecycle,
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
    route,
    page,
    limit,
    total,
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
