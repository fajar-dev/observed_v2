import type { ResourceLifecycle } from '~~/server/domain/resource-lifecycle'
import { PostgresResourceLifecycle } from '~~/server/platform/database/repositories/resource-lifecycle'
import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { DashboardPersistence } from '~~/server/features/dashboards/domain/dashboard.repository'
import type { AlertPersistence } from '~~/server/features/alerts/domain/alert.repository'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresResourceStore } from '~~/server/platform/database/repositories/resource-store'
import { PostgresDashboardRepository } from '~~/server/features/dashboards/infrastructure/dashboard.repository'
import { PostgresAlertRepository } from '~~/server/features/alerts/infrastructure/alert.repository'

type ApplicationResourceRepository = ResourceStore
  & DashboardPersistence
  & AlertPersistence
  & ResourceLifecycle

/** Compose independent persistence adapters behind the application ports. */
export function createResourceRepository(
  database: PostgresDatabase,
  activity?: ActivityMutationSink
): ApplicationResourceRepository {
  const lifecycle = new PostgresResourceLifecycle(database, activity)
  const records = new PostgresResourceStore(database, activity)
  const dashboards = new PostgresDashboardRepository(database, records)
  const alerts = new PostgresAlertRepository(database, records)

  return {
    trash: lifecycle.trash.bind(lifecycle),
    restore: lifecycle.restore.bind(lifecycle),
    deletePermanently: lifecycle.deletePermanently.bind(lifecycle),
    list: records.list.bind(records),
    find: records.find.bind(records),
    get: records.get.bind(records),
    create: records.create.bind(records),
    update: records.update.bind(records),
    delete: records.delete.bind(records),
    isReferenced: records.isReferenced.bind(records),
    saveDashboard: dashboards.saveDashboard.bind(dashboards),
    saveAlertEvaluation: alerts.saveAlertEvaluation.bind(alerts),
    dueAlerts: alerts.dueAlerts.bind(alerts),
    withLock: alerts.withLock.bind(alerts)
  }
}
