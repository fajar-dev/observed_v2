import type { AlertHook, AlertHookOption } from '#shared/domain/alert-hook'

export const useAlertHooks = () => useResourceCollection<AlertHook>('alert-hooks')
export const useAlertHookOptions = () =>
  useResourceCollection<AlertHookOption>('alert-hooks/options')
