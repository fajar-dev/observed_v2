import { defaultCollectionLimit } from '#shared/domain/collection'
import type { AuthProvider, AuthSession, AuthUser } from '#shared/domain/auth'

export function useProfile() {
  const { t } = useLocalization()

  const router = useRouter()
  const apiRequest = useApiRequest()
  const auth = useAuthentication()
  const route = useRoute()
  const { data: configuration, error: configurationError } = useAsyncData(
    'auth-config',
    auth.configuration,
    { server: false }
  )
  const { data: linked, error: linkedError } = useAsyncData<AuthProvider[]>(
    'auth-linked',
    () => apiRequest<AuthProvider[]>('auth/providers'),
    {
      server: false,
      default: () => []
    }
  )
  const {
    data: sessions,
    error: sessionsError,
    status: sessionsStatus,
    refresh,
    page: sessionsPage,
    total: sessionsTotal
  } = useServerCollection<AuthSession>('auth/sessions', {}, { limit: defaultCollectionLimit })
  const { busy, error, perform } = useAsyncAction()
  const {
    busy: preferencesBusy,
    error: preferencesError,
    perform: updatePreferences
  } = useAsyncAction()
  const toast = useNotifications()
  const form = reactive({
    name: auth.user.value?.name || '',
    currentPassword: '',
    password: '',
    repeatPassword: ''
  })
  const state = computed(() => ({
    name: form.name,
    currentPassword: form.currentPassword || undefined,
    password: form.password || undefined,
    repeatPassword: form.repeatPassword || undefined
  }))

  async function save() {
    if (preferencesBusy.value) {
      return
    }

    await perform(async () => {
      const user = await apiRequest<AuthUser>('auth/profile', {
        method: 'PUT',
        body: {
          name: state.value.name,
          currentPassword: state.value.currentPassword,
          password: state.value.password
        }
      })

      if (form.password) {
        auth.user.value = null
        clearNuxtData()
        await router.push('/sign-in')

        return
      }

      auth.user.value = user
      toast.add({
        get title() {
          return t('auth.profileSaved')
        },
        get description() {
          return t('auth.yourAccountDetailsHaveBeenUpdated')
        },
        color: 'success'
      })
    })
  }

  async function setRealtimeAlertToasts(enabled: boolean) {
    if (busy.value || preferencesBusy.value) {
      return
    }

    const userId = auth.user.value?.id
    await updatePreferences(async () => {
      const user = await apiRequest<AuthUser>('auth/notification-preferences', {
        method: 'PUT',
        body: { realtimeAlertToasts: enabled }
      })

      if (userId && auth.user.value?.id === userId) {
        auth.user.value = user
      }
    })
  }

  async function revoke(session: AuthSession) {
    await perform(async () => {
      await apiRequest('auth/sessions', {
        method: 'DELETE',
        body: { id: session.id }
      })

      if (session.current) {
        auth.user.value = null
        clearNuxtData()
        await router.push('/sign-in')
      } else {
        await refresh()
      }
    })
  }

  const loadError = computed(
    () =>
      configurationError.value || linkedError.value || sessionsError.value || preferencesError.value
  )

  return {
    auth,
    route,
    configuration,
    linked,
    sessions,
    busy,
    error,
    loadError,
    form,
    state,
    save,
    revoke,
    preferencesBusy,
    setRealtimeAlertToasts,
    sessionsPage,
    sessionsTotal,
    sessionsStatus
  }
}
