import { rollingPolicy } from '~~/server/features/queries/domain/rolling-query'
import type { QueryExecutionContext, SecretVault, QueryGateway } from '~~/server/domain/ports'
import type { QueryStreamCache } from '~~/server/features/queries/application/query-stream-cache'
import type { QueryBatch } from '#shared/transport/query-stream'
import type { DisplayQueryCoordinator } from '~~/server/features/queries/application/display-query-coordinator'
import type { ApplicationLogger } from '~~/server/domain/logging'
import { ApplicationError } from '~~/server/domain/application-error'
import type { DataSource, DataSourceInput } from '#shared/domain/data-source'
import type { QueryRequest } from '#shared/domain/query'

import type { ResourceStore } from '~~/server/domain/resource-repository'

type StoredSource = import('~~/server/domain/resources').StoredDataSource

function publicSource({ ciphertext, ...source }: StoredSource & { id: string }): DataSource {
  return {
    ...source,
    hasSecret: Boolean(ciphertext)
  }
}

export class DataSourceService {
  constructor(
    private readonly repository: ResourceStore<'dataSources'>,
    private readonly vault: SecretVault,
    private readonly queries: QueryGateway,
    private readonly logger?: ApplicationLogger,
    private readonly displayQueries?: DisplayQueryCoordinator,
    private readonly streamCache?: QueryStreamCache
  ) {}

  async listSources() {
    return (await this.repository.list('dataSources')).map(publicSource)
  }

  async saveSource(input: DataSourceInput, id?: string) {
    const { secret, ...data } = input
    const value: StoredSource = {
      ...data,
      username: data.username ?? ''
    }

    if (secret) {
      value.ciphertext = this.vault.encrypt(secret)
    }

    const record = id
      ? await this.repository.update('dataSources', id, value, secret === '' ? ['ciphertext'] : [])
      : await this.repository.create('dataSources', value)

    this.displayQueries?.clear()
    this.streamCache?.clear()

    return publicSource(record)
  }

  private async sourceCredentials(id: string): Promise<DataSourceInput> {
    const { ciphertext, ...source } = await this.repository.get('dataSources', id)

    return {
      ...source,
      secret: ciphertext ? this.vault.decrypt(ciphertext) : undefined
    }
  }

  async query(input: QueryRequest) {
    const started = Date.now()

    try {
      const source = await this.sourceCredentials(input.dataSourceId)
      const result = await this.queries.query(source, input)
      this.logger?.write('info', 'data_source.query_completed', {
        sourceId: input.dataSourceId,
        durationMs: Date.now() - started,
        rows: result.rows.length,
        truncated: result.truncated
      })

      return result
    } catch (error) {
      this.logger?.write('error', 'data_source.query_failed', {
        sourceId: input.dataSourceId,
        durationMs: Date.now() - started,
        error
      })

      throw error
    }
  }

  queryForDisplay(input: QueryRequest) {
    return this.displayQueries?.run(input, () => this.query(input)) ?? this.query(input)
  }

  async getRollingPolicy(input: QueryRequest) {
    const source = await this.repository.get('dataSources', input.dataSourceId)
    const plan = rollingPolicy(input, source.queryLanguage)

    return plan
      ? {
          ...plan,
          version: JSON.stringify([
            source.updatedAt,
            source.url,
            source.database,
            source.organization
          ])
        }
      : undefined
  }

  async* streamForDisplay(
    input: QueryRequest,
    signal?: AbortSignal,
    context?: QueryExecutionContext
  ): AsyncGenerator<QueryBatch> {
    const execute = () => this.queryStream(input, signal, context)
    yield* this.streamCache
      ? this.streamCache.run(input, execute, signal, { cache: !context })
      : execute()
  }

  private async* queryStream(
    input: QueryRequest,
    signal?: AbortSignal,
    context?: QueryExecutionContext
  ): AsyncGenerator<QueryBatch> {
    const started = Date.now()

    try {
      const source = await this.sourceCredentials(input.dataSourceId)

      if (!this.queries.stream) {
        throw new ApplicationError({
          statusCode: 503,
          statusMessage: 'Streaming queries are unavailable'
        })
      }

      for await (const batch of this.queries.stream(source, input, signal, context)) {
        if (batch.complete) {
          this.logger?.write('info', 'data_source.query_completed', {
            sourceId: input.dataSourceId,
            durationMs: Date.now() - started,
            rows: batch.rowCount,
            truncated: false
          })
        }

        yield batch
      }
    } catch (error) {
      if (!signal?.aborted) {
        this.logger?.write('error', 'data_source.query_failed', {
          sourceId: input.dataSourceId,
          durationMs: Date.now() - started,
          error
        })
      }

      throw error
    }
  }

  async testSource(id: string) {
    const source = await this.sourceCredentials(id)
    const query =
      source.queryLanguage === 'flux'
        ? 'from(bucket: v.defaultBucket) |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> limit(n: 1)'
        : 'SHOW MEASUREMENTS LIMIT 1'
    const result = await this.queries.query(source, {
      query,
      range: '15m'
    })

    return { duration: result.duration }
  }

  async validateSources(ids: string[]) {
    const available = new Set((await this.listSources()).map(source => source.id))

    if (ids.some(id => !available.has(id))) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Select an existing data source'
      })
    }
  }

  async deleteSource(id: string) {
    if (await this.repository.isReferenced('dataSources', id)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Remove this data source from its dashboards and alerts before deleting it'
      })
    }

    await this.repository.delete('dataSources', id)
    this.displayQueries?.clear()
    this.streamCache?.clear()
  }
}
