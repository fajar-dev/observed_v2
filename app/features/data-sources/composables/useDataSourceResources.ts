import type { DataSourceOption } from '#shared/domain/data-source'

export const useDataSources = () => useResourceOptions<DataSourceOption>('data-sources/options')
