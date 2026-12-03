import type { DataSource } from '#shared/domain/data-source'

export const useDataSources = () => useResourceCollection<DataSource>('data-sources')
