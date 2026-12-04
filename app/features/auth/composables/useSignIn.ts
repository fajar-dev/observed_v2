import type { SignInFormState, VerificationFormState } from '../domain/auth-form'
import type { MfaChallenge } from '#shared/domain/mfa'

export function useSignIn() {
  const router = useRouter()
  const auth = useAuthentication()
  const route = useRoute()
  const {
    data: configuration,
    error: loadError,
    refresh: refreshConfiguration
  } = useAsyncData('auth-config', auth.configuration, { server: false })
  const { busy, error, perform } = useAsyncAction()
  const form = reactive<SignInFormState>({
    email: '',
    password: '',
    name: '',
    rememberMe: false
  })
  const settingUp = computed(() => configuration.value?.setupRequired)
  const challenge = ref<MfaChallenge>()
  const verification = reactive<VerificationFormState>({ code: '' })
  const recovery = ref(false)

  async function submit() {
    await perform(async () => {
      if (settingUp.value) {
        try {
          await auth.setup({
            email: form.email,
            name: form.name,
            password: form.password
          })
        } catch (failure) {
          if ((failure as { statusCode?: number }).statusCode === 409) {
            configuration.value = await auth.configuration()
            form.password = ''
          }

          throw failure
        }
      } else {
        const result = await auth.signIn({
          email: form.email,
          password: form.password,
          rememberMe: form.rememberMe
        })
        form.password = ''

        if (result) {
          challenge.value = result

          return
        }
      }

      form.password = ''
      await navigateAfterSignIn()
    })
  }

  async function navigateAfterSignIn() {
    const next =
      typeof route.query.next === 'string'
      && route.query.next.startsWith('/')
      && !route.query.next.startsWith('//')
      && !route.query.next.startsWith('/sign-in')
      && !route.query.next.includes('\\')
        ? route.query.next
        : '/'
    await router.push(next)
  }

  async function verify() {
    await perform(async () => {
      await auth.verifyMfa(challenge.value!.challengeToken, verification.code)
      verification.code = ''
      challenge.value = undefined
      await navigateAfterSignIn()
    })
  }

  function back() {
    challenge.value = undefined
    verification.code = ''
    recovery.value = false
    error.value = ''
  }

  return {
    route,
    configuration,
    refreshConfiguration,
    loadError,
    busy,
    error,
    form,
    settingUp,
    submit,
    challenge,
    verification,
    recovery,
    verify,
    back
  }
}
