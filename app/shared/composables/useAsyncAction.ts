export function useAsyncAction() {
  const busy = ref(false)
  const error = ref('')
  let active = true
  onScopeDispose(() => {
    active = false
  })

  async function perform<T>(action: () => Promise<T>) {
    if (!active || busy.value) {
      return undefined
    }

    busy.value = true
    error.value = ''

    try {
      return await action()
    } catch (failure) {
      if (active) {
        error.value = apiErrorMessage(failure)
      }
    } finally {
      if (active) {
        busy.value = false
      }
    }
  }

  return {
    busy,
    error,
    perform
  }
}
