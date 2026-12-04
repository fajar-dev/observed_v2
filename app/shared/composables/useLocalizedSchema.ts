import type { z } from 'zod'

/** Translate validation feedback while keeping the shared schema and parsed values unchanged. */
export function useLocalizedSchema() {
  const { translate } = useLocalization()

  return <T extends z.ZodType>(schema: T) => ({
    '~standard': {
      version: 1 as const,
      vendor: 'observed',
      async validate(value: unknown) {
        const result = await schema.safeParseAsync(value)

        return result.success
          ? { value: result.data as z.output<T> }
          : {
              issues: result.error.issues.map(issue => ({
                ...issue,
                message: translate(issue.message)
              }))
            }
      }
    }
  })
}
