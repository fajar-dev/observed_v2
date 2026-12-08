import type { MfaChallenge } from '#shared/domain/mfa'
import type { AuthUser, AuthConfiguration } from '#shared/domain/auth'
import { canEdit } from '#shared/domain/auth'

export function useAuthentication() {
  const { t } = useLocalization()

  const router = useRouter()
  const apiRequest = useApiRequest()
  const api = useNuxtApp().$applicationApi
  const user = useState<AuthUser | null>('auth-user', () => null)
  const initialized = useState('auth-initialized', () => false)
  const signingOut = useState('auth-signing-out', () => false)
  const isAdmin = computed(() => user.value?.role === 'admin')
  const canWrite = computed(() => canEdit(user.value?.role))
  const toast = useNotifications()
  const mfaReminder = useState<string | number | undefined>('auth-mfa-reminder', () => undefined)

  function clearMfaReminder() {
    if (mfaReminder.value !== undefined) {
      toast.remove(mfaReminder.value)
      mfaReminder.value = undefined
    }
  }

  function remindMfa(account: AuthUser) {
    clearMfaReminder()

    if (account.mfaEnabled || !account.hasPassword) {
      return
    }

    mfaReminder.value = toast.add({
      get title() {
        return t('auth.mfaIsNotEnabled')
      },
      get description() {
        return t('auth.setUpAnAuthenticatorInProfileForExtraSignInProtection')
      },
      color: 'warning',
      icon: 'i-lucide-shield-alert',
      persistent: true,
      actions: [
        {
          get label() {
            return t('auth.remindMeLater')
          },
          color: 'neutral',
          variant: 'soft',
          onClick: clearMfaReminder
        },
        {
          get label() {
            return t('auth.activateMfa')
          },
          closeOnClick: false,
          color: 'primary',
          variant: 'solid',
          onClick: () => {
            void router.push('/profile?mfa=setup')
          }
        }
      ]
    }).id
  }

  async function initialize() {
    if (initialized.value) {
      return
    }

    try {
      const session = await apiRequest<{
        user: AuthUser | null
        canRefresh: boolean
      }>('auth/session')

      if (!session.user && session.canRefresh) {
        await api.renewSession()
        user.value = (await apiRequest<{ user: AuthUser | null }>('auth/session')).user
      } else {
        user.value = session.user
      }
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode !== 401) {
        throw error
      }

      user.value = null
    }

    initialized.value = true
  }

  async function signIn(input: {
    email: string
    password: string
    rememberMe?: boolean
  }) {
    const response = await apiRequest<{ user: AuthUser } | MfaChallenge>('auth/sign-in', {
      method: 'POST',
      body: input
    })

    if ('mfaRequired' in response) {
      return response
    }

    clearNuxtData()
    user.value = response.user
    initialized.value = true
    remindMfa(response.user)
  }

  async function verifyMfa(challengeToken: string, code: string) {
    const response = await apiRequest<{ user: AuthUser }>('auth/mfa/verify', {
      method: 'POST',
      body: {
        challengeToken,
        code
      }
    })
    clearNuxtData()
    user.value = response.user
    initialized.value = true
    remindMfa(response.user)
  }

  async function setup(input: {
    email: string
    name: string
    password: string
  }) {
    const response = await apiRequest<{ user: AuthUser }>('auth/setup', {
      method: 'POST',
      body: input
    })
    clearNuxtData()
    user.value = response.user
    initialized.value = true
    remindMfa(response.user)
  }

  async function signOut() {
    if (signingOut.value) {
      return
    }

    signingOut.value = true
    clearNuxtData()

    try {
      await apiRequest('auth/sign-out', { method: 'POST' })
      clearMfaReminder()
      user.value = null
      initialized.value = true
      await router.push('/sign-in')
    } catch (failure) {
      await refreshNuxtData()

      throw failure
    } finally {
      signingOut.value = false
    }
  }

  async function refreshAccount() {
    const current = await apiRequest<AuthUser>('auth/me')

    if (current?.id === user.value?.id) {
      user.value = current

      if (current.mfaEnabled) {
        clearMfaReminder()
      }
    }
  }

  const configuration = () => apiRequest<AuthConfiguration>('auth/config')

  return {
    user,
    initialized,
    signingOut,
    isAdmin,
    canWrite,
    initialize,
    signIn,
    verifyMfa,
    setup,
    signOut,
    refreshAccount,
    configuration
  }
}
