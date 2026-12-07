import type { Dashboard, Folder } from './dashboard'
import type { AlertRule } from './alert-rule'
import type { AuthUser, AuthSession } from './auth'
import type { DataSource, DataSourceOption } from './data-source'
import type { AlertHook, AlertHookOption } from './alert-hook'

export type DashboardSummary = Pick<
  Dashboard,
  'id' | 'name' | 'description' | 'folder' | 'updatedAt' | 'revision'
> & { panelCount: number }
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
