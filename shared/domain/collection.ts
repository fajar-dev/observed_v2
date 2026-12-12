import { z } from 'zod'

export const defaultCollectionLimit = 10

const integer = (fallback: number, maximum: number) =>
  z.preprocess(
    value =>
      value === undefined
        ? fallback
        : typeof value === 'string' && /^\d+$/.test(value)
          ? Number(value)
          : value,
    z.number().int().min(1).max(maximum)
  )
export const collectionQuerySchema = z.strictObject({
  lifecycle: z.enum(['active', 'deleted']).default('active'),
  q: z.string().trim().max(200).default(''),
  page: integer(1, 1_000_000),
  limit: integer(defaultCollectionLimit, 100),
  sort: z.enum(['updated', 'name', 'created']).default('updated'),
  order: z.enum(['asc', 'desc']).default('desc'),
  folder: z.string().max(120).optional(),
  state: z
    .enum(['paused', 'unevaluated', 'pending', 'normal', 'firing', 'no_data', 'error'])
    .optional(),
  type: z.enum(['email', 'telegram']).optional(),
  role: z.enum(['admin', 'editor', 'viewer']).optional(),
  enabled: z.enum(['true', 'false']).optional()
})
export type CollectionQuery = z.infer<typeof collectionQuerySchema>
export const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative()
})
export type Page<T> = {
  items: T[]
  pagination: z.infer<typeof paginationSchema>
}
export function collectionPage<T>(
  items: T[],
  total: number,
  query: Pick<CollectionQuery, 'page' | 'limit'>
): Page<T> {
  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit)
    }
  }
}
