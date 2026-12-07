import { LatestRequest } from '~/shared/application/latest-request'
import type { DataSource, DataSourceInput } from '#shared/domain/data-source'

function createDataSourceManagement() {
  const { t } = useLocalization()

  const apiRequest = useApiRequest()
  const {
    data: sources,
    error: loadError,
    status,
    refresh,
    search,
    page,
    limit,
    total
  } = useServerCollection<DataSource>('data-sources')
  const { busy, perform, error } = useAsyncAction()
  const toast = useNotifications()
  const open = ref(false)
  const removeOpen = ref(false)
  const editing = ref<DataSource>()
  const testing = ref('')
  const connectionTest = new LatestRequest()
  onScopeDispose(() => connectionTest.cancel())
  const clearSecret = ref(false)
  const connectionStatus = reactive<
    Record<
      string,
      | {
        ok: boolean
        label: string
      }
      | undefined
    >
  >({})
  const form = reactive<DataSourceInput>(defaults())

  function defaults(): DataSourceInput {
    return {
      name: '',
      url: '',
      queryLanguage: 'flux',
      database: '',
      organization: '',
      username: '',
      secret: ''
    }
  }

  function edit(source?: DataSource) {
    editing.value = source
    clearSecret.value = false
    error.value = ''
    Object.assign(
      form,
      defaults(),
      source
        ? {
            name: source.name,
            url: source.url,
            queryLanguage: source.queryLanguage,
            organization: source.organization,
            database: source.database,
            username: source.username
          }
        : {}
    )
    open.value = true
  }

  async function save() {
    await perform(async () => {
      const id = editing.value?.id
      await apiRequest(id ? `data-sources/${id}` : 'data-sources', {
        method: id ? 'PUT' : 'POST',
        body: {
          ...form,
          secret: clearSecret.value ? '' : form.secret || undefined
        }
      })

      if (id) {
        connectionStatus[id] = undefined

        if (testing.value === id) {
          connectionTest.cancel()
          testing.value = ''
        }
      }

      form.secret = ''
      open.value = false
      await refresh()
      await refreshNuxtData('observe:options:data-sources/options')
      toast.add({
        get title() {
          return t('dataSources.dataSourceSaved')
        },
        description: t('dataSources.connectionSettingsForHaveBeenSaved', { value1: form.name }),
        color: 'success'
      })
    })
  }

  async function test(source: DataSource) {
    testing.value = source.id

    try {
      const result = await connectionTest.run(signal =>
        apiRequest<{ duration: number }>(`data-sources/${source.id}/test`, {
          method: 'POST',
          signal
        })
      )

      if (!result) {
        return
      }

      connectionStatus[source.id] = {
        ok: true,
        label: t('dataSources.connectedMs', { value1: result.duration })
      }
    } catch (failure) {
      connectionStatus[source.id] = {
        ok: false,
        label: apiErrorMessage(failure)
      }
    } finally {
      if (!connectionTest.running) {
        testing.value = ''
      }
    }
  }

  async function remove() {
    if (!editing.value) {
      return
    }

    const id = editing.value.id
    await perform(async () => {
      await apiRequest(`data-sources/${id}`, { method: 'DELETE' })

      if (testing.value === id) {
        connectionTest.cancel()
        testing.value = ''
      }

      connectionStatus[id] = undefined
      removeOpen.value = false
      await refresh()
      await refreshNuxtData('observe:options:data-sources/options')
    })
  }

  return {
    sources,
    loadError,
    status,
    busy,
    error,
    open,
    removeOpen,
    editing,
    testing,
    clearSecret,
    connectionStatus,
    form,
    search,
    page,
    limit,
    total,
    edit,
    save,
    test,
    remove
  }
}

const context = createFeatureContext(createDataSourceManagement, 'Data source management')
export const provideDataSourceManagement = context.provide
export const useDataSourceManagement = context.use
