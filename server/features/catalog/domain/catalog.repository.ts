import type {
  Catalog,
  CatalogItems,
  OverviewSummary,
  OptionCatalog,
  OptionItems
} from '#shared/domain/catalog'
import type { CollectionQuery, Page } from '#shared/domain/collection'

export type CatalogScope = {
  userId?: string
  sessionId?: string
  dashboardId?: string
}
export interface CatalogRepository {
  page<K extends Catalog>(
    catalog: K,
    query: CollectionQuery,
    scope?: CatalogScope
  ): Promise<Page<CatalogItems[K]>>
  options<K extends OptionCatalog>(catalog: K): Promise<OptionItems[K][]>
  overview(recentIds?: readonly string[]): Promise<OverviewSummary>
}
