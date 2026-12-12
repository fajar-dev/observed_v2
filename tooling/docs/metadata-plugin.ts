import { readFileSync } from 'node:fs'
import { documentationSourceMetadata } from '../../app/features/documentation/domain/source'

/** Bundle navigation metadata eagerly; article text remains independently lazy. */
export function documentationMetadataPlugin() {
  const suffix = '?documentation-metadata'

  return {
    name: 'observed-documentation-metadata',
    enforce: 'pre' as const,
    load(id: string) {
      if (!id.endsWith(suffix)) {
        return
      }

      const file = id.slice(0, -suffix.length)

      if (!file.includes('/docs/') || !/\.(md|json)$/.test(file)) {
        return
      }

      return (
        'export default '
        + JSON.stringify(documentationSourceMetadata(file, readFileSync(file, 'utf8')))
      )
    }
  }
}
