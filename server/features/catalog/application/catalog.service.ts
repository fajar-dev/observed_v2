import { ApplicationError } from '~~/server/domain/application-error'
import type { Catalog, CatalogItems, OptionCatalog } from '#shared/domain/catalog'
import type { CollectionQuery, Page } from '#shared/domain/collection'
import type { CatalogRepository, CatalogScope } from '../domain/catalog.repository'

/** Public read models are independent of write models and credential-bearing repositories. */
export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}

  page<K extends Catalog>(
    catalog: K,
    query: CollectionQuery,
    scope?: CatalogScope
  ): Promise<Page<CatalogItems[K]>> {
    if (query.lifecycle === 'deleted' && catalog !== 'dashboards' && catalog !== 'alertRules') {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Deleted items are available only for dashboards and alert rules'
      })
    }

    return this.repository.page(catalog, query, scope)
  }

  options<K extends OptionCatalog>(catalog: K) {
    return this.repository.options(catalog)
  }

  overview(recentIds: readonly string[] = []) {
    return this.repository.overview(recentIds)
  }
}
