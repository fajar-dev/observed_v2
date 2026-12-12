import { describe, expect, test } from 'bun:test'
import { DocumentationRepository } from '../../app/features/documentation/application/documentation-repository'
import { createDocumentationIndex } from '../../app/features/documentation/domain/catalog'
import { documentationSourceMetadata } from '../../app/features/documentation/domain/source'

function fixture(count = 8) {
  const sources = Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `guides/page-${index}.md`,
      `# Page ${index}\n\nIntroduction.\n\nHidden search term ${index}.`
    ])
  )
  const summaries = createDocumentationIndex(
    Object.fromEntries(
      Object.entries(sources).map(([file, source]) => [
        file,
        documentationSourceMetadata(file, source)
      ])
    )
  )

  return {
    sources,
    summaries
  }
}

describe('documentation repository', () => {
  test('loads and caches only the selected article', async () => {
    const { sources, summaries } = fixture()
    const calls: string[] = []
    const repository = new DocumentationRepository(
      summaries,
      Object.fromEntries(
        Object.entries(sources).map(([file, source]) => [
          file,
          async () => {
            calls.push(file)

            return source
          }
        ])
      )
    )
    expect(calls).toEqual([])
    const page = await repository.load(summaries[0]!.path)
    expect(page.body).toContain('Hidden search term')
    expect(await repository.load(page.path)).toBe(page)
    expect(calls).toEqual([page.file])
    await expect(repository.load('/docs/unknown')).rejects.toThrow('Documentation page not found')
  })

  test('searches article bodies in batches and stops after cancellation', async () => {
    const { sources, summaries } = fixture()
    const controller = new AbortController()
    let calls = 0
    const repository = new DocumentationRepository(
      summaries,
      Object.fromEntries(
        Object.entries(sources).map(([file, source]) => [
          file,
          async () => {
            calls++
            controller.abort()

            return source
          }
        ])
      )
    )
    await expect(repository.search('Hidden search term', controller.signal)).rejects.toThrow()
    expect(calls).toBe(4)
    const results = await repository.search('Hidden search term 7', new AbortController().signal)
    expect(results).toEqual(['/docs/guides/page-7'])
  })

  test('allows retrying an article whose loader failed', async () => {
    const { sources, summaries } = fixture(1)
    let attempts = 0
    const summary = summaries[0]!
    const repository = new DocumentationRepository(summaries, {
      [summary.file]: async () => {
        if (++attempts === 1) {
          throw new Error('Unavailable')
        }

        return sources[summary.file]!
      }
    })
    await expect(repository.load(summary.path)).rejects.toThrow('Unavailable')
    expect((await repository.load(summary.path)).title).toBe('Page 0')
    expect(attempts).toBe(2)
  })
})
