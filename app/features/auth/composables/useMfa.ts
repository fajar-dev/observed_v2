import { useClipboard } from '@vueuse/core'
import type { MfaEnrollment, MfaStatus } from '#shared/domain/mfa'

export function useMfa() {
  const { t } = useLocalization()

  const api = useApiRequest()
  const auth = useAuthentication()
  const route = useRoute()
  const router = useRouter()
  const toast = useNotifications()
  const { copy } = useClipboard({ legacy: true })
  const {
    data: status,
    error: loadError,
    refresh
  } = useAsyncData('auth-mfa', (_app, { signal }) => api<MfaStatus>('auth/mfa', { signal }), {
    server: false
  })
  const { busy, error, perform } = useAsyncAction()
  const open = ref(false)
  const action = ref<'setup' | 'disable' | 'regenerate'>('setup')
  const phase = ref<'credentials' | 'enroll' | 'recovery'>('credentials')
  const enrollment = ref<MfaEnrollment>()
  const recoveryCodes = ref<string[]>([])
  const form = reactive({
    password: '',
    code: ''
  })
  const state = computed(() =>
    phase.value === 'enroll'
      ? { code: form.code }
      : action.value === 'setup'
        ? { password: form.password }
        : { ...form }
  )
  const title = computed(() =>
    phase.value === 'recovery'
      ? t('auth.saveRecoveryCodes')
      : action.value === 'disable'
        ? t('auth.turnOffMfa')
        : action.value === 'regenerate'
          ? t('auth.newRecoveryCodes')
          : t('auth.setUpAuthenticator')
  )

  function reset() {
    form.password = ''
    form.code = ''
    enrollment.value = undefined
    recoveryCodes.value = []
    phase.value = 'credentials'
  }

  function start(next: typeof action.value) {
    reset()
    error.value = ''
    action.value = next
    open.value = true
  }

  watch(open, (value) => {
    if (!value) {
      reset()
    }
  })

  watch(
    [() => route.query.mfa, status],
    ([intent, current]) => {
      if (route.path !== '/profile' || intent !== 'setup' || !current) {
        return
      }

      const query = { ...route.query }
      delete query.mfa
      void router.replace({
        path: route.path,
        query,
        hash: route.hash
      })

      if (current.hasPassword && !current.enabled) {
        start('setup')
      }
    },
    { immediate: true }
  )

  async function sync() {
    await auth.refreshAccount()
    await Promise.all([refresh(), refreshServerCollections('auth/sessions', 'users')])
  }

  async function submit() {
    await perform(async () => {
      if (action.value === 'setup' && phase.value === 'credentials') {
        enrollment.value = await api<MfaEnrollment>('auth/mfa/enroll', {
          method: 'POST',
          body: { password: form.password }
        })
        form.password = ''
        phase.value = 'enroll'

        return
      }

      const endpoint =
        action.value === 'setup'
          ? 'confirm'
          : action.value === 'disable'
            ? 'disable'
            : 'recovery-codes'
      const response = await api<{ recoveryCodes: string[] }>('auth/mfa/' + endpoint, {
        method: 'POST',
        body: action.value === 'setup' ? { code: form.code } : { ...form }
      })
      form.password = ''
      form.code = ''

      if (action.value === 'disable') {
        open.value = false
        toast.add({
          get title() {
            return t('auth.mfaTurnedOff')
          },
          get description() {
            return t('auth.emailAndPasswordSignInsNoLongerRequireAnAuthenticatorCode')
          },
          color: 'success'
        })
      } else {
        recoveryCodes.value = response.recoveryCodes
        enrollment.value = undefined
        phase.value = 'recovery'
        toast.add({
          title: action.value === 'setup' ? t('auth.mfaEnabled') : t('auth.recoveryCodesReplaced'),
          get description() {
            return t('auth.saveYourNewRecoveryCodesInASafePlace')
          },
          color: 'success'
        })
      }

      await sync()
    })
  }

  async function copyText(value: string, description: string) {
    await perform(async () => {
      await copy(value)
      toast.add({
        get title() {
          return t('auth.copied')
        },
        description,
        color: 'success'
      })
    })
  }

  function download() {
    downloadFile(
      'observed-recovery-codes.txt',
      t('auth.observedRecoveryCodesEachCodeCanBeUsedOnceKeepTheseCodesPrivate')
      + recoveryCodes.value.join('\n')
      + '\n',
      'text/plain'
    )
  }

  return {
    status,
    loadError,
    busy,
    error,
    open,
    action,
    phase,
    enrollment,
    recoveryCodes,
    form,
    state,
    title,
    start,
    submit,
    copyText,
    download
  }
}
