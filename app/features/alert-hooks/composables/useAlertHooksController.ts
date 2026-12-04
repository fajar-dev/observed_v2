import { cloneValue } from '#shared/utils/clone'
import { alertHookSchema } from '#shared/domain/alert-hook'
import type { AlertHook, AlertHookInput } from '#shared/domain/alert-hook'

export function useAlertHooksController() {
  const { t } = useLocalization()
  const api = useApiRequest()
  const { data: hooks, error: loadError, refresh, status } = useAlertHooks()
  const { busy, error, perform } = useAsyncAction()
  const toast = useNotifications()
  const open = ref(false)
  const removeOpen = ref(false)
  const editing = ref<AlertHook>()
  const testing = ref('')
  const search = ref('')
  const filteredHooks = computed(() =>
    hooks.value.filter(hook =>
      `${hook.name} ${hook.type} ${hook.type === 'email' ? hook.recipients.join(' ') : hook.chatIds.join(' ')}`
        .toLowerCase()
        .includes(search.value.trim().toLowerCase())
    )
  )
  const defaults = (type: AlertHookInput['type'] = 'email'): AlertHookInput =>
    type === 'email'
      ? {
          type,
          name: '',
          recipients: [],
          host: '',
          port: 587,
          security: 'starttls',
          username: '',
          password: undefined,
          fromName: 'Observed',
          fromAddress: ''
        }
      : {
          type,
          name: '',
          chatIds: [],
          botToken: undefined
        }
  const form = ref<AlertHookInput>(defaults())

  function change(patch: Partial<AlertHookInput>) {
    if (patch.type && patch.type !== form.value.type) {
      form.value = {
        ...defaults(patch.type),
        name: form.value.name
      }
    } else {
      Object.assign(form.value, patch)
    }
  }

  function edit(hook?: AlertHook) {
    editing.value = hook
    form.value = hook ? cloneValue(hook) : defaults()
    error.value = ''
    open.value = true
  }

  function menu(hook: AlertHook) {
    return [
      {
        label: t('common.edit'),
        icon: 'i-lucide-pencil',
        onSelect: () => edit(hook)
      },
      {
        label: t('common.remove'),
        icon: 'i-lucide-trash-2',
        color: 'error' as const,
        onSelect: () => {
          editing.value = hook
          error.value = ''
          removeOpen.value = true
        }
      }
    ]
  }

  async function save() {
    await perform(async () => {
      const id = editing.value?.id
      await api(id ? `alert-hooks/${id}` : 'alert-hooks', {
        method: id ? 'PUT' : 'POST',
        body: alertHookSchema.parse(form.value)
      })
      form.value = defaults()
      open.value = false
      await refresh()
      await refreshNuxtData('observe:alert-hooks/options')
      toast.add({
        title: t('alertHooks.saved'),
        description: t('alertHooks.savedDescription'),
        color: 'success'
      })
    })
  }

  async function test(hook: AlertHook) {
    testing.value = hook.id

    try {
      await perform(async () => {
        await api(`alert-hooks/${hook.id}/test`, { method: 'POST' })
        toast.add({
          title: t('alertHooks.verified'),
          description: t('alertHooks.verifiedDescription'),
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
      await api(`alert-hooks/${editing.value!.id}`, { method: 'DELETE' })
      removeOpen.value = false
      await refresh()
      await refreshNuxtData('observe:alert-hooks/options')
    })
  }

  watch(open, (value) => {
    if (!value) {
      form.value = defaults()
    }
  })

  return {
    hooks,
    loadError,
    status,
    busy,
    error,
    open,
    removeOpen,
    editing,
    testing,
    search,
    filteredHooks,
    form,
    change,
    edit,
    save,
    test,
    remove,
    menu
  }
}
