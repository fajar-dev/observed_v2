import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import type { ActivityEntry } from '#shared/domain/activity'
import { randomUUID } from 'node:crypto'
import {
  and, desc, eq, isNull, or, sql
} from 'drizzle-orm'
import { dashboardSourceIds } from '#shared/utils/dashboard-source-mapping'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { Resource, ResourceValues } from '~~/server/domain/resources'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import { ApplicationError } from '~~/server/domain/application-error'
import type { PostgresDatabase, DatabaseSession } from '../database'
import {
  resourceMappings,
  decodeResource,
  encodeResource,
  type ResourceMapping
} from '../resource-mapping'
import { alertRules, dashboardDataSources, dashboardFolders, dashboards } from '../schema'

const missing = () =>
  new ApplicationError({
    statusCode: 404,
    statusMessage: 'Record not found'
  })
export class PostgresResourceStore implements ResourceStore {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  private activityArea(resource: Resource): ActivityEntry['area'] | undefined {
    const areas: Partial<Record<Resource, ActivityEntry['area']>> = {
      dataSources: 'source',
      alertHooks: 'hook',
      dashboardFolders: 'folder',
      dashboards: 'dashboard',
      alertRules: 'alert'
    }

    return areas[resource]
  }

  list<K extends Resource>(resource: K) {
    const mapping: ResourceMapping = resourceMappings[resource]

    return this.database.read(async db =>
      (
        await db
          .select()
          .from(mapping.table)
          .where(mapping.deletedAt ? isNull(mapping.deletedAt) : undefined)
          .orderBy(desc(mapping.table.updated_at), mapping.table.id)
      ).map(row => decodeResource<ResourceValues[K]>(mapping, row))
    )
  }

  find<K extends Resource>(resource: K, id: string) {
    const mapping: ResourceMapping = resourceMappings[resource]

    return this.database.read(async (db) => {
      const [row] = await db
        .select()
        .from(mapping.table)
        .where(
          and(eq(mapping.table.id, id), mapping.deletedAt ? isNull(mapping.deletedAt) : undefined)
        )
        .limit(1)

      return row ? decodeResource<ResourceValues[K]>(mapping, row) : undefined
    })
  }

  async get<K extends Resource>(resource: K, id: string) {
    const value = await this.find(resource, id)

    if (!value) {
      throw missing()
    }

    return value
  }

  async write<K extends Resource>(
    db: DatabaseSession,
    resource: K,
    id: string,
    value: ResourceValues[K],
    create: boolean
  ) {
    const mapping: ResourceMapping = resourceMappings[resource]
    const area = this.activityArea(resource)
    const previous =
      this.activity?.active && area && !create
        ? (
            await db
              .select()
              .from(mapping.table)
              .where(
                and(
                  eq(mapping.table.id, id),
                  mapping.deletedAt ? isNull(mapping.deletedAt) : undefined
                )
              )
              .for('update')
          )[0]
        : undefined
    const record = { ...value } as Record<string, unknown>

    if (typeof record.folder === 'string' && record.folder) {
      await db
        .insert(dashboardFolders)
        .values({
          id: randomUUID(),
          name: record.folder
        })
        .onConflictDoNothing()
      const [folder] = await db
        .select({ name: dashboardFolders.name })
        .from(dashboardFolders)
        .where(eq(sql`lower(${dashboardFolders.name})`, sql`lower(${record.folder})`))
      record.folder = folder!.name
    }

    const row = {
      id,
      ...encodeResource(mapping, record)
    }

    if (resource === 'alertRules') {
      const delivery = record.delivery as import('#shared/domain/alert-hook').AlertDelivery
      Object.assign(row, {
        email_hook_id: 'emailHookId' in delivery ? delivery.emailHookId : null,
        telegram_hook_id: 'telegramHookId' in delivery ? delivery.telegramHookId : null
      })
      const evaluation = record.evaluation as { time: string } | undefined
      Object.assign(row, {
        next_evaluation_at: evaluation
          ? new Date(Date.parse(evaluation.time) + Number(record.interval) * 1000)
          : new Date()
      })
    }

    // The resource port is generic; its fixed table/field catalog supplies the matching insert shape.
    const values = row as typeof mapping.table.$inferInsert
    const rows = create
      ? await db.insert(mapping.table).values(values).returning()
      : await db
          .update(mapping.table)
          .set({
            ...values,
            updated_at: sql`now()`
          })
          .where(
            and(eq(mapping.table.id, id), mapping.deletedAt ? isNull(mapping.deletedAt) : undefined)
          )
          .returning()

    if (!rows[0]) {
      throw missing()
    }

    if (resource === 'dashboards') {
      const ids = dashboardSourceIds(record as DashboardDefinition)
      await db.delete(dashboardDataSources).where(eq(dashboardDataSources.dashboard_id, id))

      if (ids.length) {
        await db.insert(dashboardDataSources).values(
          ids.map(data_source_id => ({
            dashboard_id: id,
            data_source_id
          }))
        )
      }
    }

    const saved = decodeResource<ResourceValues[K]>(mapping, rows[0])

    if (area) {
      this.activity?.record(
        area,
        id,
        previous ? decodeResource(mapping, previous) : undefined,
        saved
      )
    }

    return saved
  }

  create<K extends Resource>(resource: K, value: ResourceValues[K]) {
    return this.database.transaction(db => this.write(db, resource, randomUUID(), value, true))
  }

  update<K extends Resource>(
    resource: K,
    id: string,
    patch: Partial<ResourceValues[K]>,
    remove: string[] = []
  ) {
    return this.database.transaction(async (db) => {
      const mapping: ResourceMapping = resourceMappings[resource]
      const [row] = await db
        .select()
        .from(mapping.table)
        .where(
          and(eq(mapping.table.id, id), mapping.deletedAt ? isNull(mapping.deletedAt) : undefined)
        )
        .for('update')

      if (!row) {
        throw missing()
      }

      const value = {
        ...decodeResource<ResourceValues[K]>(mapping, row),
        ...patch
      }

      for (const field of remove) {
        Reflect.deleteProperty(value, field)
      }

      return this.write(db, resource, id, value, false)
    })
  }

  async delete(resource: Resource, id: string) {
    const mapping: ResourceMapping = resourceMappings[resource]
    await this.database.transaction(async (db) => {
      const [row] = await db
        .delete(mapping.table)
        .where(
          and(eq(mapping.table.id, id), mapping.deletedAt ? isNull(mapping.deletedAt) : undefined)
        )
        .returning()

      if (!row) {
        throw missing()
      }

      const area = this.activityArea(resource)

      if (area) {
        this.activity?.record(area, id, decodeResource(mapping, row), undefined)
      }
    })
  }

  isReferenced(resource: 'dataSources' | 'alertHooks' | 'dashboardFolders', id: string) {
    return this.database.read(async (db) => {
      if (resource === 'dataSources') {
        const refs = await db
          .select({ id: dashboardDataSources.dashboard_id })
          .from(dashboardDataSources)
          .where(eq(dashboardDataSources.data_source_id, id))
          .limit(1)

        if (refs.length) {
          return true
        }

        return !!(
          await db
            .select({ id: alertRules.id })
            .from(alertRules)
            .where(eq(alertRules.data_source_id, id))
            .limit(1)
        ).length
      }

      if (resource === 'alertHooks') {
        return !!(
          await db
            .select({ id: alertRules.id })
            .from(alertRules)
            .where(or(eq(alertRules.email_hook_id, id), eq(alertRules.telegram_hook_id, id)))
            .limit(1)
        ).length
      }

      const [folder] = await db.select().from(dashboardFolders).where(eq(dashboardFolders.id, id))

      if (!folder) {
        return false
      }

      const refs = await db
        .select({ id: dashboards.id })
        .from(dashboards)
        .where(eq(dashboards.folder_name, folder.name))
        .limit(1)

      if (refs.length) {
        return true
      }

      return !!(
        await db
          .select({ id: alertRules.id })
          .from(alertRules)
          .where(eq(alertRules.folder_name, folder.name))
          .limit(1)
      ).length
    })
  }
}
