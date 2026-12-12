import type { ResourceLifecycle } from '~~/server/domain/resource-lifecycle'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapDashboardSources, dashboardSourceIssues } from '#shared/utils/dashboard-source-mapping'
import { panelOptionsSchema } from '#shared/domain/panel'

import { dashboardSchema } from '#shared/domain/dashboard'
import type { DashboardDefinition, DashboardRepairInput } from '#shared/domain/dashboard'

import type { VariableResolutionInput } from '#shared/domain/variable'
import type {
  DataSourceAccess,
  DashboardImporter,
  DashboardVariableResolver,
  DashboardChecker
} from '~~/server/domain/ports'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { DashboardPersistence } from '../domain/dashboard.repository'

export class DashboardService {
  constructor(
    private readonly repository: ResourceStore<
      'dashboards' | 'dashboardFolders' | 'dashboardVersions'
    >
    & DashboardPersistence
    & ResourceLifecycle,
    private readonly dataSources: DataSourceAccess,
    private readonly importer: DashboardImporter,
    private readonly variableResolver: DashboardVariableResolver,
    private readonly diagnostics: DashboardChecker
  ) {}

  resolveVariables(input: VariableResolutionInput) {
    return this.variableResolver.resolve(input)
  }

  async diagnoseDashboard(dashboard: DashboardDefinition, requireConfigured = false) {
    this.assertSources(
      dashboardSourceIssues(dashboard, await this.dataSources.listSources(), requireConfigured)
    )

    return this.diagnostics.check(dashboard)
  }

  private assertSources(issues: string[]) {
    if (!issues.length) {
      return
    }

    throw new ApplicationError({
      statusCode: 422,
      statusMessage: 'Review dashboard data source mappings',
      data: {
        message:
          issues.slice(0, 6).join('\n')
          + (issues.length > 6 ? `\nAnd ${issues.length - 6} more source mapping issues.` : '')
      }
    })
  }

  async repairDashboard(id: string, input: DashboardRepairInput) {
    const current = await this.repository.get('dashboards', id)
    const sources = await this.dataSources.listSources()
    const dataSourceId =
      input.dataSourceId
      ?? current.panels.find(panel => panel.dataSourceId)?.dataSourceId
      ?? (sources.length === 1 ? sources[0]!.id : null)

    if (!dataSourceId) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Choose the InfluxDB data source for this dashboard.'
      })
    }

    if (!current.importMetadata?.sourceDocument) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Import a dashboard JSON file to restore its original configuration.'
      })
    }

    const imported = await this.importDashboard({
      dataSourceId,
      document: JSON.parse(current.importMetadata.sourceDocument)
    })
    const preserveLayout =
      !input.restorePanelOptions
      && (current.columns ?? 12) === (imported.dashboard.columns ?? 12)
      && Boolean(current.sections?.length) === Boolean(imported.dashboard.sections?.length)
    const unmatched = [...current.panels]
    const panels = imported.dashboard.panels.map((panel) => {
      const match = unmatched.findIndex(item => item.title === panel.title)
      const previous = match < 0 ? undefined : unmatched.splice(match, 1)[0]

      return previous
        ? {
            ...panel,
            id: previous.id,
            ...(preserveLayout
              ? {
                  x: previous.x ?? panel.x,
                  y: previous.y ?? panel.y,
                  span: previous.span,
                  height: previous.height ?? panel.height,
                  sectionId: previous.sectionId
                }
              : {}),
            options: panelOptionsSchema.parse({
              ...panel.options,
              ...(input.restorePanelOptions ? {} : previous.options),
              fieldUnits: {
                ...panel.options?.fieldUnits,
                ...(input.restorePanelOptions ? {} : previous.options?.fieldUnits)
              },
              rightAxisFields: [
                ...new Set([
                  ...(panel.options?.rightAxisFields ?? []),
                  ...(input.restorePanelOptions ? [] : (previous.options?.rightAxisFields ?? []))
                ])
              ]
            }),
            dataSourceId: sources.some(source => source.id === previous.dataSourceId)
              ? previous.dataSourceId
              : panel.dataSourceId
          }
        : panel
    })
    const repaired = {
      ...current,
      sections: preserveLayout ? current.sections : imported.dashboard.sections,
      revision: current.revision ?? 1,
      columns: imported.dashboard.columns,
      variables: imported.dashboard.variables,
      importMetadata: imported.dashboard.importMetadata,
      panels
    }

    return this.saveDashboard(repaired, id)
  }

  async saveDashboard(dashboard: DashboardDefinition, id?: string) {
    this.assertSources(dashboardSourceIssues(dashboard, await this.dataSources.listSources()))

    return id
      ? this.repository.saveDashboard(id, dashboard)
      : this.repository.create('dashboards', {
          ...dashboard,
          revision: 1
        })
  }

  async importDashboard(input: {
    dataSourceId: string | null
    document: unknown
  }) {
    const available = await this.dataSources.listSources()
    const selectedId = input.dataSourceId ?? (available.length === 1 ? available[0]!.id : null)
    const source = selectedId ? available.find(source => source.id === selectedId) : null

    if (selectedId && !source) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage:
          'The selected default data source is no longer available. Refresh the source list and choose another source.'
      })
    }

    const result = this.importer.convert(input.document, source ?? null)
    const mapped = mapDashboardSources(result.dashboard, available, source?.id ?? null)

    return {
      dashboard: mapped.dashboard,
      warnings: [...result.warnings, ...mapped.warnings]
    }
  }

  get(id: string) {
    return this.repository.get('dashboards', id)
  }

  delete(id: string) {
    return this.repository.trash('dashboards', id)
  }

  restore(id: string) {
    return this.repository.restore('dashboards', id)
  }

  deletePermanently(id: string) {
    return this.repository.deletePermanently('dashboards', id)
  }

  async version(dashboardId: string, versionId: string) {
    await this.get(dashboardId)
    const version = await this.repository.get('dashboardVersions', versionId)

    if (version.dashboardId !== dashboardId) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Dashboard version not found'
      })
    }

    return {
      id: version.id,
      updatedAt: version.updatedAt,
      snapshot: dashboardSchema.parse(version.snapshot)
    }
  }

  createFolder(input: { name: string }) {
    return this.repository.create('dashboardFolders', input)
  }

  async deleteFolder(id: string) {
    if (await this.repository.isReferenced('dashboardFolders', id)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Move dashboards and alert rules out of this folder first'
      })
    }

    return this.repository.delete('dashboardFolders', id)
  }
}
