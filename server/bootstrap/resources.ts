import type { ResourceRepository } from '~~/server/domain/resource-repository'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresResourceStore } from '~~/server/platform/database/repositories/resource-store'
import { PostgresDashboardRepository } from '~~/server/platform/database/repositories/dashboard.repository'
import { PostgresAlertRepository } from '~~/server/platform/database/repositories/alert.repository'

/** Compose independent persistence adapters behind the application ports. */
export function createResourceRepository(database: PostgresDatabase): ResourceRepository {
  const records = new PostgresResourceStore(database)
  const dashboards = new PostgresDashboardRepository(database, records)
  const alerts = new PostgresAlertRepository(database, records)

  return {
    list: records.list.bind(records),
    find: records.find.bind(records),
    get: records.get.bind(records),
    create: records.create.bind(records),
    update: records.update.bind(records),
    delete: records.delete.bind(records),
    isReferenced: records.isReferenced.bind(records),
    saveDashboard: dashboards.saveDashboard.bind(dashboards),
    versions: dashboards.versions.bind(dashboards),
    saveAlertEvaluation: alerts.saveAlertEvaluation.bind(alerts),
    dueAlerts: alerts.dueAlerts.bind(alerts),
    withLock: alerts.withLock.bind(alerts)
  }
}
