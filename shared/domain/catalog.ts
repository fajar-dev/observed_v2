import { z } from 'zod'
import type { Dashboard, Folder } from './dashboard'
import type { AlertRule } from './alert-rule'
import type { AuthUser, AuthSession } from './auth'
import type { DataSource, DataSourceOption } from './data-source'
import type { AlertHook, AlertHookOption } from './alert-hook'

export type DashboardSummary = Pick<
  Dashboard,
  'id' | 'name' | 'description' | 'folder' | 'updatedAt' | 'revision'
> & { deletedAt: string | null }
export type AlertRuleSummary = Pick<
  AlertRule,
  | 'id'
  | 'name'
  | 'summary'
  | 'severity'
  | 'folder'
  | 'enabled'
  | 'condition'
  | 'noDataFor'
  | 'operator'
  | 'reducer'
  | 'threshold'
  | 'interval'
  | 'pendingFor'
  | 'muteUntil'
  | 'delivery'
  | 'evaluation'
> & {
  deletedAt: string | null
  dataSource: {
    id: string
    name: string
  }
}
export type DashboardVersionSummary = {
  id: string
  revision: number
  name: string
  updatedAt: string
}
export type CatalogItems = {
  dashboards: DashboardSummary
  alertRules: AlertRuleSummary
  dataSources: DataSource
  alertHooks: AlertHook
  users: AuthUser
  folders: Folder
  sessions: AuthSession
  versions: DashboardVersionSummary
}
export type Catalog = keyof CatalogItems
export type OverviewSummary = {
  dashboards: number
  activeRules: number
  firingRules: number
  alertHooks: number
  dataSources: number
  recent: DashboardSummary[]
}

export type OptionItems = {
  hookOptions: AlertHookOption
  dataSources: DataSourceOption
  folders: Folder
}
export type OptionCatalog = keyof OptionItems

export const recentDashboardIdsSchema = z
  .array(z.uuid())
  .max(20)
  .transform(ids => [...new Set(ids)])
export const overviewQuerySchema = z.strictObject({
  recent: z
    .string()
    .max(739)
    .default('')
    .transform(value => (value ? value.split(',') : []))
    .pipe(recentDashboardIdsSchema)
})
