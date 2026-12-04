import type { SmtpAccount, SmtpAccountInput } from '#shared/domain/smtp-account'

export function useSmtpAccountsController() {
  const { t } = useLocalization()

  const apiRequest = useApiRequest()
  const { data: accounts, error: loadError, refresh, status } = useSmtpAccounts()
  const { busy, error, perform } = useAsyncAction()
  const toast = useNotifications()
  const open = ref(false)
  const removeOpen = ref(false)
  const editing = ref<SmtpAccount>()
  const testing = ref('')
  const search = ref('')
  const filteredAccounts = computed(() =>
    accounts.value.filter(account =>
      `${account.name} ${account.host} ${account.fromAddress}`
        .toLowerCase()
        .includes(search.value.trim().toLowerCase())
    )
  )
  const defaults = (): SmtpAccountInput => ({
    name: '',
    host: '',
    port: 587,
    security: 'starttls',
    username: '',
    password: undefined,
    fromName: 'Observed',
    fromAddress: ''
  })
  const form = reactive<SmtpAccountInput>(defaults())

  function edit(account?: SmtpAccount) {
    editing.value = account
    Object.assign(
      form,
      defaults(),
      account
        ? {
            name: account.name,
            host: account.host,
            port: account.port,
            security: account.security,
            username: account.username,
            fromName: account.fromName,
            fromAddress: account.fromAddress
          }
        : {}
    )
    error.value = ''
    open.value = true
  }

  function menu(account: SmtpAccount) {
    return [
      {
        get label() {
          return t('smtpAccounts.edit')
        },
        icon: 'i-lucide-pencil',
        onSelect: () => edit(account)
      },
      {
        get label() {
          return t('smtpAccounts.remove')
        },
        icon: 'i-lucide-trash-2',
        color: 'error' as const,
        onSelect: () => {
          editing.value = account
          error.value = ''
          removeOpen.value = true
        }
      }
    ]
  }

  async function save() {
    await perform(async () => {
      const id = editing.value?.id
      await apiRequest(id ? `smtp-accounts/${id}` : 'smtp-accounts', {
        method: id ? 'PUT' : 'POST',
        body: form
      })
      form.password = undefined
      open.value = false
      await refresh()
      await refreshNuxtData('observe:smtp-accounts/options')
      toast.add({
        get title() {
          return t('smtpAccounts.smtpAccountSaved')
        },
        description: t('smtpAccounts.youCanSelectForAlertEmailDelivery', { value1: form.name }),
        color: 'success'
      })
    })
  }

  async function test(account: SmtpAccount) {
    testing.value = account.id

    try {
      await perform(async () => {
        await apiRequest(`smtp-accounts/${account.id}/test`, { method: 'POST' })
        toast.add({
          get title() {
            return t('smtpAccounts.smtpConnectionVerified')
          },
          description: t('smtpAccounts.connectionAndAuthenticationSucceededForNoEmailWasSent', {
            value1: account.name
          }),
          color: 'success'
        })
      })
    } finally {
      testing.value = ''
    }
  }

  async function remove() {
    if (!editing.value) {
      return
    }

    await perform(async () => {
      await apiRequest(`smtp-accounts/${editing.value!.id}`, { method: 'DELETE' })
      removeOpen.value = false
      await refresh()
      await refreshNuxtData('observe:smtp-accounts/options')
    })
  }

  return {
    accounts,
    loadError,
    refresh,
    status,
    busy,
    error,
    open,
    removeOpen,
    editing,
    testing,
    search,
    filteredAccounts,
    form,
    edit,
    save,
    test,
    remove,
    menu
  }
}
