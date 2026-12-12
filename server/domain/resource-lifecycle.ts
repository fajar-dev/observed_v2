export type RecyclableResource = 'dashboards' | 'alertRules'

export interface ResourceLifecycle {
  trash(resource: RecyclableResource, id: string): Promise<void>
  restore(resource: RecyclableResource, id: string): Promise<void>
  deletePermanently(resource: RecyclableResource, id: string): Promise<void>
}
