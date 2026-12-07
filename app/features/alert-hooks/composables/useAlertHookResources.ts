import type { AlertHookOption } from '#shared/domain/alert-hook'

export const useAlertHookOptions = () => useResourceOptions<AlertHookOption>('alert-hooks/options')
