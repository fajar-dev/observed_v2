import { createDocumentationCatalog } from '../domain/catalog'
import type { DocumentationPage, DocumentationSummary } from '../domain/catalog'

export type DocumentationLoader = () => Promise<string>

/** Cache individual articles; full-text search loads bounded batches only when requested. */
export class DocumentationRepository {
  private readonly pages = new Map<string, Promise<DocumentationPage>>()

  constructor(
    readonly summaries: readonly DocumentationSummary[],
    private readonly loaders: Record<string, DocumentationLoader>
  ) {}

  load(path: string) {
    const summary = this.summaries.find(page => page.path === path.replace(/\/$/, ''))

    if (!summary || !this.loaders[summary.file]) {
      return Promise.reject(new Error('Documentation page not found'))
    }

    let page = this.pages.get(summary.file)

    if (!page) {
      page = this.loaders[summary.file]!()
        .then(source => createDocumentationCatalog({ [summary.file]: source })[0]!)
        .catch((error) => {
          this.pages.delete(summary.file)

          throw error
        })
      this.pages.set(summary.file, page)
    }

    return page
  }

  async search(query: string, signal: AbortSignal): Promise<string[]> {
    const search = query.trim().toLowerCase()

    if (!search) {
      return []
    }

    const matches: string[] = []

    for (let offset = 0; offset < this.summaries.length; offset += 4) {
      signal.throwIfAborted()
      const pages = await Promise.all(
        this.summaries.slice(offset, offset + 4).map(page => this.load(page.path))
      )
      signal.throwIfAborted()

      for (const page of pages) {
        if (page.searchable.includes(search)) {
          matches.push(page.path)
        }
      }
    }

    return matches
  }
}
