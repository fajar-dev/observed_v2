import type { Folder } from '#shared/domain/dashboard'

export const useDashboardFolders = () => useResourceOptions<Folder>('dashboard-folders/options')
