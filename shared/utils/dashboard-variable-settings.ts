import type { DashboardVariable } from '#shared/domain/variable'

/** Keep a variable valid when the editor changes its source of choices. */
export function variableWithType(
  variable: DashboardVariable,
  type: NonNullable<DashboardVariable['type']>,
  sourceIds: readonly string[]
): DashboardVariable {
  const result = {
    ...variable,
    type
  }

  if (type === 'datasource') {
    result.multi = false
    result.includeAll = false
    result.values = [...sourceIds]
    result.current = sourceIds.includes(variable.current) ? variable.current : (sourceIds[0] ?? '')
  }

  if (type === 'query') {
    result.query ||= '@buckets'
    result.dataSourceId ||= sourceIds[0] ?? null
  }

  return result
}
