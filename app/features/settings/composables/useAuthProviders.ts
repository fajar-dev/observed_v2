import { LatestRequest } from '~/shared/application/latest-request'
import {
  authProviderInputFromDetail,
  authProviderSettingsSchema
} from '#shared/domain/auth-provider'
import type {
  AuthProviderInput,
  AuthProviderSummary,
  AuthProviderDetail
} from '#shared/domain/auth-provider'

export function useAuthProviders() {
  const { translate } = useLocalization()
  const api = useApiRequest()
  const collection = useServerCollection<AuthProviderSummary>('auth-providers')
  const { busy: saving, error, perform } = useAsyncAction()
  const open = ref(false)
  const editing = ref<AuthProviderDetail>()
  const form = reactive<AuthProviderInput>({
    kind: 'oidc',
    enabled: false,
    allowSignup: false,
    settings: authProviderSettingsSchema.parse({})
  })

  const detailRequest = new LatestRequest()
  const loadingDetail = ref(false)
  const busy = computed(() => saving.value || loadingDetail.value)
  onScopeDispose(() => detailRequest.cancel())

  async function edit(provider: AuthProviderSummary) {
    if (saving.value) {
      return
    }

    error.value = ''
    loadingDetail.value = true

    try {
      const detail = await detailRequest.run(signal =>
        api<AuthProviderDetail>('auth-providers/' + provider.id, { signal })
      )

      if (!detail) {
        return
      }

      editing.value = detail
      Object.assign(form, authProviderInputFromDetail(detail))
      open.value = true
    } catch (failure) {
      error.value = apiErrorMessage(failure)
    } finally {
      loadingDetail.value = detailRequest.running
    }
  }

  async function save() {
    if (!editing.value) {
      return
    }

    const id = editing.value.id
    await perform(async () => {
      await api('auth-providers/' + id, {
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
