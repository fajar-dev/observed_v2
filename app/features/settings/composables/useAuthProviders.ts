import { authProviderInputSchema, authProviderSettingsSchema } from '#shared/domain/auth-provider'
import type {
  AuthProviderInput,
  AuthProviderSummary,
  AuthProviderDetail
} from '#shared/domain/auth-provider'

export function useAuthProviders() {
  const { translate } = useLocalization()
  const api = useApiRequest()
  const collection = useServerCollection<AuthProviderSummary>('auth-providers')
  const { busy, error, perform } = useAsyncAction()
  const open = ref(false)
  const editing = ref<AuthProviderDetail>()
  const form = reactive<AuthProviderInput>({
    name: '',
    kind: 'oidc',
    enabled: false,
    allowSignup: false,
    settings: authProviderSettingsSchema.parse({})
  })

  async function edit(provider: AuthProviderSummary) {
    await perform(async () => {
      editing.value = await api<AuthProviderDetail>('auth-providers/' + provider.id)
      Object.assign(form, authProviderInputSchema.parse(editing.value))
      open.value = true
    })
  }

  async function save() {
    await perform(async () => {
      await api('auth-providers' + (editing.value ? '/' + editing.value.id : ''), {
        method: 'PUT',
        body: form
      })
      open.value = false
      form.settings.clientSecret = ''
      form.settings.privateKey = ''
      await Promise.all([collection.refresh(), refreshNuxtData('auth-config')])
    })
  }

  watch(open, (value) => {
    if (!value) {
      form.settings.clientSecret = ''
      form.settings.privateKey = ''
    }
  })
  onScopeDispose(() => {
    form.settings.clientSecret = ''
    form.settings.privateKey = ''
  })
  useErrorToast(collection.error, () => translate('Could not load authentication providers'))
  useErrorToast(error)

  return {
    ...collection,
    busy,
    error,
    open,
    editing,
    form,
    edit,
    save
  }
}
