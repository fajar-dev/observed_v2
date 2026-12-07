import { panelUsesQueries } from '../domain/panel'
import type { DashboardDefinition } from '../domain/dashboard'
import type { DataSourceOption } from '../domain/data-source'
import { cloneValue } from './clone'

/** Reconnect exported references before any variable query is evaluated. Existing local sources are retained. */
export function mapDashboardSources(
  input: DashboardDefinition,
  sources: DataSourceOption[],
  fallbackId: string | null
) {
  const dashboard = cloneValue(input)
  const available = new Set(sources.map(source => source.id))
  const warnings: string[] = []
  const sourceVariables = (input.variables ?? []).filter(variable => variable.type === 'datasource')

  function mapped(id: string | null | undefined, owner: string) {
    if (id && available.has(id)) {
      return id
    }

    if (fallbackId && available.has(fallbackId)) {
      return fallbackId
    }

    if (id) {
      warnings.push(
        `${owner}: the original data source is unavailable. Choose a local data source.`
      )
    }

    return null
  }

  for (const variable of dashboard.variables ?? []) {
    if (variable.type === 'datasource') {
      variable.current = mapped(variable.current, `Variable "${variable.name}"`) ?? ''
      variable.values = sources.map(source => source.id)
      variable.multi = false
      variable.includeAll = false
      variable.dataSourceId = undefined
    } else {
      if (variable.type === 'query' && variable.dataSourceVariable === undefined) {
        const matches = sourceVariables.filter(source =>
          variable.dataSourceId
            ? source.current === variable.dataSourceId
            : sourceVariables.length === 1
        )
        variable.dataSourceVariable = matches.length === 1 ? matches[0]!.name : null
      }

      if (variable.dataSourceId || variable.type === 'query') {
        variable.dataSourceId = mapped(variable.dataSourceId, `Variable "${variable.name}"`)
      }
    }
  }

  for (const panel of dashboard.panels) {
    if (!panelUsesQueries(panel.type)) {
      panel.dataSourceVariable = undefined
    }

    panel.dataSourceId = !panelUsesQueries(panel.type)
      ? null
      : mapped(panel.dataSourceId, `Panel "${panel.title}"`)
  }

  return {
    dashboard,
    warnings: [...new Set(warnings)]
  }
}

/** Report resource names rather than a generic missing-source failure at save/check boundaries. */
export function dashboardSourceIssues(
  dashboard: DashboardDefinition,
  sources: DataSourceOption[],
  requireConfigured = false
): string[] {
  const ids = new Set(sources.map(source => source.id))
  const variables = new Map(
    (dashboard.variables ?? [])
      .filter(variable => variable.type === 'datasource')
      .map(variable => [variable.name, variable])
  )
  const issues: string[] = []

  function check(
    id: string | null | undefined,
    binding: string | null | undefined,
    owner: string,
    required: boolean
  ) {
    if (id && !ids.has(id)) {
      issues.push(
        `${owner}: data source "${id}" no longer exists. Select an available data source.`
      )
    }

    if (binding) {
      const variable = variables.get(binding)

      if (!variable) {
        issues.push(
          `${owner}: source variable "${binding}" is missing or is not a data source variable.`
        )
      } else if (
        (variable.current && !ids.has(variable.current))
        || (required && !variable.current)
      ) {
        issues.push(`${owner}: choose an available source for variable "${binding}".`)
      }
    } else if (required && !id) {
      issues.push(`${owner}: select a data source.`)
    }
  }

  for (const panel of dashboard.panels) {
    if (!panelUsesQueries(panel.type)) {
      continue
    }

    check(
      panel.dataSourceId,
      panel.dataSourceVariable,
      `Panel "${panel.title}"`,
      requireConfigured && panelUsesQueries(panel.type)
    )
  }

  for (const variable of dashboard.variables ?? []) {
    if (variable.type === 'datasource') {
      if (variable.current && !ids.has(variable.current)) {
        issues.push(
          `Variable "${variable.name}": the selected source no longer exists. Choose an available source.`
        )
      } else if (requireConfigured && !variable.current) {
        issues.push(`Variable "${variable.name}": select a data source.`)
      }
    } else if (variable.type === 'query') {
      const binding =
        variable.dataSourceVariable === undefined && variables.size === 1
          ? [...variables.keys()][0]
          : variable.dataSourceVariable
      check(variable.dataSourceId, binding, `Variable "${variable.name}"`, requireConfigured)
    } else if (variable.dataSourceId) {
      check(variable.dataSourceId, undefined, `Variable "${variable.name}"`, false)
    }
  }

  return [...new Set(issues)]
}

/** Persist only actual defaults/fallbacks as dependencies, not every choice in a source dropdown. */
export function dashboardSourceIds(dashboard: DashboardDefinition): string[] {
  return [
    ...new Set([
      ...[
        ...dashboard.panels.filter(panel => panelUsesQueries(panel.type)),
        ...(dashboard.variables ?? [])
      ].flatMap(item => (item.dataSourceId ? [item.dataSourceId] : [])),
      ...(dashboard.variables ?? []).flatMap(variable =>
        variable.type === 'datasource' && variable.current ? [variable.current] : []
      )
    ])
  ]
}
