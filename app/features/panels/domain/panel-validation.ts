/** User-facing validation keeps query, field and marker scope without exposing raw schema paths. */
export function panelValidationMessage(
  issues: readonly {
    path: PropertyKey[]
    message: string
  }[]
): string {
  return issues
    .map((issue) => {
      const index = issue.path[2]
      const queryIndex =
        typeof index === 'number'
          ? index
          : typeof index === 'string' && /^\d+$/.test(index)
            ? Number(index)
            : undefined
      const field =
        issue.path[0] === 'options' && issue.path[1] === 'fieldOptions' ? issue.path[2] : undefined

      if (
        issue.path[0] === 'options'
        && issue.path[1] === 'queryThresholds'
        && queryIndex !== undefined
        && Number.isInteger(queryIndex)
        && queryIndex >= 0
      ) {
        return `Query ${String.fromCharCode(65 + queryIndex)} · ${issue.message}`
      }

      if (
        issue.path[0] === 'options'
        && issue.path[1] === 'sensorMarkers'
        && typeof issue.path[2] === 'number'
        && Number.isInteger(issue.path[2])
      ) {
        return `Marker ${Number(issue.path[2]) + 1} · ${issue.message}`
      }

      return field === undefined ? issue.message : `${String(field)} · ${issue.message}`
    })
    .join(' · ')
}
