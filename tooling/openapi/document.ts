import { formatApiSuccess, formatApiFailure } from '../../server/http/response-formatter'
import { defaultCollectionLimit } from '../../shared/domain/collection'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSchemas } from './schemas'
import { operations } from './operations'
import { isAllowed, isPublicApiRoute, isApiKeyAllowed } from '../../server/http/access-policy'

export const root = fileURLToPath(new URL('../../', import.meta.url))
export const ref = (name: string) => ({ $ref: '#/components/schemas/' + name })
const responseSchema = (name: string) =>
  name.endsWith('[]')
    ? {
        type: 'array',
        items: ref(name.slice(0, -2))
      }
    : ref(name)
const parameter = (name: string) => ({ $ref: '#/components/parameters/' + name })
const instant = '2026-01-10T09:00:00Z'
const id = '11111111-1111-4111-8111-111111111111'
const sample = (name: string) =>
  JSON.parse(readFileSync(join(root, 'docs/examples', name + '.json'), 'utf8'))
const user = {
  id,
  name: 'Jordan Lee',
  email: 'jordan@example.test',
  role: 'editor',
  enabled: true,
  realtimeAlertToasts: true,
  hasPassword: true,
  mfaEnabled: false,
  createdAt: instant,
  lastSignInAt: instant
}
const dashboard = sample('dashboard')
const query = sample('query')
const alert = sample('alert-rule')
const noData = sample('no-data-alert')
const password = 'Example-only-password-123!'
const queryResponse = {
  columns: ['_time', '_value'],
  rows: [
    {
      _time: instant,
      _value: 0.25
    }
  ],
  duration: 12,
  truncated: false,
  timeRange: {
    from: '2026-01-10T08:00:00Z',
    to: instant
  }
}
const evaluation = {
  state: 'normal',
  value: 0.25,
  time: instant
}
const notification = {
  id,
  sequence: '9007199254740993',
  alertRuleId: id,
  alertName: 'Displacement above configured limit',
  sourceName: 'SHMS sensor data',
  state: 'recovered',
  value: 0.25,
  threshold: 0.5,
  operator: 'gt',
  severity: 'warning',
  occurredAt: instant
}
const notificationUpdate = {
  items: [notification],
  cursor: notification.sequence,
  events: []
}
const source = {
  name: 'SHMS sensor data',
  url: 'https://influx.example.test:8086',
  queryLanguage: 'flux',
  organization: 'example',
  database: 'shms',
  username: ''
}
const smtp = {
  type: 'email',
  recipients: ['analyst@example.test'],
  name: 'Email alerts',
  host: 'smtp.example.test',
  port: 587,
  security: 'starttls',
  username: 'alerts@example.test',
  fromAddress: 'alerts@example.test',
  fromName: 'Observed'
}
const options = {
  dataSourceId: id,
  restorePanelOptions: false
}

/** All values are illustrative; examples contain no live credentials or provisioning material. */
export const requestExamples: Record<
  string,
  Record<
    string,
    {
      summary: string
      value: unknown
    }
  >
> = {
  SignInInput: {
    password: {
      summary: 'Password sign-in (synthetic account)',
      value: {
        email: user.email,
        password,
        rememberMe: false
      }
    }
  },
  SetupInput: {
    administrator: {
      summary: 'First administrator only',
      value: {
        email: 'admin@example.test',
        name: 'Administrator',
        password
      }
    }
  },
  ProfileInput: {
    rename: {
      summary: 'Change display name',
      value: { name: 'Jordan Lee' }
    },
    password: {
      summary: 'Password change signs out all sessions',
      value: {
        name: 'Jordan Lee',
        currentPassword: password,
        password: 'Another-example-password-456!'
      }
    }
  },
  UserInput: {
    local: {
      summary: 'Create a local viewer',
      value: {
        email: 'analyst@example.test',
        name: 'Analyst',
        role: 'viewer',
        enabled: true,
        password
      }
    }
  },
  NotificationPreferencesInput: {
    enabled: {
      summary: 'Show realtime alert pop-ups',
      value: { realtimeAlertToasts: true }
    }
  },
  MfaPasswordInput: {
    password: {
      summary: 'Current local password',
      value: { password }
    }
  },
  MfaConfirmInput: {
    authenticator: {
      summary: 'Illustrative code; replace with a fresh code',
      value: { code: '123456' }
    }
  },
  MfaManageInput: {
    proof: {
      summary: 'Password and fresh proof',
      value: {
        password,
        code: '123456'
      }
    }
  },
  MfaVerifyInput: {
    challenge: {
      summary: 'Use the actual challenge from sign-in',
      value: {
        challengeToken: 'A'.repeat(64),
        code: '123456'
      }
    }
  },
  SessionRevokeInput: {
    one: {
      summary: 'Revoke one owned session',
      value: { id }
    },
    all: {
      summary: 'Revoke all of your sessions',
      value: {}
    }
  },
  DataSourceInput: {
    flux: {
      summary: 'Flux source with an illustrative token',
      value: {
        ...source,
        secret: 'EXAMPLE_INFLUX_TOKEN_NOT_VALID'
      }
    },
    influxql: {
      summary: 'InfluxQL database',
      value: {
        ...source,
        queryLanguage: 'influxql',
        organization: '',
        username: 'reader',
        secret: 'EXAMPLE_PASSWORD_NOT_VALID'
      }
    }
  },
  AlertHookInput: {
    telegram: {
      summary: 'Telegram bot and multiple destinations',
      value: {
        type: 'telegram',
        name: 'Telegram monitoring',
        botToken: '123456789:EXAMPLE_TOKEN_NOT_VALID_1234567890',
        chatIds: ['-1001234567890', '@example_channel']
      }
    },
    sender: {
      summary: 'STARTTLS sender (synthetic credentials)',
      value: {
        ...smtp,
        password: 'EXAMPLE_SMTP_PASSWORD_NOT_VALID'
      }
    }
  },
  DashboardInput: {
    dashboard: {
      summary: 'Replace all source IDs before saving',
      value: {
        ...dashboard,
        revision: 1
      }
    }
  },
  FolderInput: {
    folder: {
      summary: 'New dashboard folder',
      value: { name: 'Operations' }
    }
  },
  ImportInput: {
    native: {
      summary: 'Native JSON, with a selected local default source',
      value: {
        document: dashboard,
        dataSourceId: id
      }
    }
  },
  RestoreImportInput: {
    restore: {
      summary: 'Preserve compatible existing appearance',
      value: options
    }
  },
  QueryInput: {
    relative: {
      summary: 'Relative Flux query',
      value: query
    },
    absolute: {
      summary: 'Explicit UTC bounds',
      value: {
        ...query,
        from: '2026-01-10T08:00:00Z',
        to: instant
      }
    }
  },
  VariableResolutionInput: {
    custom: {
      summary: 'Resolve a custom variable',
      value: {
        variables: [
          {
            name: 'instance',
            label: 'Instance',
            type: 'custom',
            values: ['sensor-01', 'sensor-02'],
            current: 'sensor-01'
          }
        ],
        values: { instance: 'sensor-01' },
        dataSourceId: id,
        range: '1h'
      }
    }
  },
  AlertRuleInput: {
    threshold: {
      summary: 'Paused threshold rule; does not schedule email',
      value: {
        ...alert,
        enabled: false
      }
    },
    noData: {
      summary: 'Paused no-data rule with a moving five-minute window',
      value: {
        ...noData,
        enabled: false
      }
    },
    email: {
      summary: 'Paused rule with multiple example recipients',
      value: {
        ...alert,
        enabled: false,
        delivery: {
          method: 'email',
          emailHookId: id
        }
      }
    }
  },
  AlertPreviewInput: {
    threshold: {
      summary: 'Preview only; never notifies',
      value: Object.fromEntries(
        Object.entries(alert).filter(([key]) => !['name', 'enabled', 'delivery'].includes(key))
      )
    }
  }
}

const responseExamples: Record<string, unknown> = {
  'Health': { status: 'ok' },
  'PublicConfiguration': {
    company: 'AMTI',
    timeZone: 'UTC'
  },
  'AuthConfiguration': {
    company: 'AMTI',
    setupRequired: false,
    providers: [
      {
        id: 'google',
        name: 'Google',
        kind: 'google'
      },
      {
        id: 'microsoft',
        name: 'Microsoft',
        kind: 'microsoft'
      }
    ]
  },
  'AuthUser': user,
  'AuthUser[]': [user],
  'AuthCredentials': {
    user,
    accessToken: 'EXAMPLE_ACCESS_TOKEN_NOT_VALID',
    expiresIn: 600
  },
  'SessionBootstrap': {
    user: null,
    canRefresh: false
  },
  'AuthSession[]': [
    {
      id,
      createdAt: instant,
      current: true,
      userAgent: 'Example browser'
    }
  ],
  'Provider[]': ['google'],
  'MfaStatus': {
    enabled: false,
    hasPassword: true,
    recoveryCodesRemaining: 0
  },
  'RecoveryCodes': {
    recoveryCodes: Array.from(
      { length: 10 },
      (_, index) => `${index.toString(16).padStart(5, '0')}-abcde-12345-abcde`
    )
  },
  'DataSource': {
    ...source,
    id,
    updatedAt: instant,
    hasSecret: true
  },
  'AlertHook': {
    ...smtp,
    id,
    updatedAt: instant,
    hasSecret: true
  },
  'AlertHookOption[]': [
    {
      id,
      name: 'Email alerts',
      type: 'email',
      recipientCount: 1
    }
  ],
  'SourceTest': { duration: 12 },
  'AlertHookTest': { connected: true },
  'Dashboard': {
    ...dashboard,
    id,
    revision: 1,
    updatedAt: instant
  },
  'DashboardVersion[]': [
    {
      id,
      updatedAt: instant,
      dashboardId: id,
      snapshot: dashboard
    }
  ],
  'Folder': {
    id,
    name: 'Operations',
    updatedAt: instant
  },
  'ImportPreview': {
    dashboard,
    warnings: []
  },
  'QueryResponse': queryResponse,
  'VariableResolution': {
    selections: { instance: 'sensor-01' },
    variables: [],
    values: { instance: 'sensor-01' },
    errors: {}
  },
  'DashboardDiagnostic': {
    variables: {
      selections: {},
      variables: [],
      values: {},
      errors: {}
    },
    panels: [
      {
        id,
        title: 'Sensor displacement',
        status: 'ready',
        rows: 1
      }
    ]
  },
  'AlertEvaluation': evaluation,
  'AlertPreview': {
    ...evaluation,
    queryResult: queryResponse
  },
  'AlertRule': {
    ...alert,
    id,
    updatedAt: instant,
    evaluation
  },
  'NotificationUpdate': notificationUpdate,
  'NotificationHistory': {
    items: [notification],
    nextBefore: null
  },
  'Ok': { ok: true }
}

for (const name of ['DataSource', 'AlertHook', 'Dashboard', 'Folder', 'AlertRule']) {
  responseExamples[name + '[]'] = [responseExamples[name]]
}

const dashboardSummary = {
  deletedAt: null,
  id,
  name: dashboard.name,
  description: dashboard.description,
  folder: dashboard.folder || '',
  revision: 1,
  updatedAt: instant
}
const alertSummary = {
  deletedAt: null,
  ...alert,
  id,
  updatedAt: instant,
  evaluation,
  dataSource: {
    id: alert.dataSourceId,
    name: source.name
  }
} as Record<string, unknown>

for (const key of [
  'query',
  'dataSourceId',
  'range',
  'from',
  'to',
  'variables',
  'field',
  'timestampField'
]) {
  Reflect.deleteProperty(alertSummary, key)
}

for (const [model, item] of Object.entries({
  ActivityPage: {
    id,
    occurredAt: instant,
    actor: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    area: 'dashboard',
    action: 'update',
    resourceId: id,
    method: 'PUT',
    route: '/api/dashboards/:id',
    status: 200,
    outcome: 'success'
  },
  DashboardPage: dashboardSummary,
  AlertRulePage: alertSummary,
  DataSourcePage: responseExamples.DataSource,
  AlertHookPage: responseExamples.AlertHook,
  UserPage: user,
  SessionPage: (responseExamples['AuthSession[]'] as unknown[])[0],
  FolderPage: responseExamples.Folder,
  DashboardVersionPage: {
    id,
    name: dashboard.name,
    revision: 1,
    updatedAt: instant
  }
})) {
  responseExamples[model] = {
    items: [item],
    pagination: {
      page: 1,
      limit: defaultCollectionLimit,
      total: 1,
      totalPages: 1
    }
  }
}

responseExamples['DataSourceOption[]'] = [
  {
    id,
    name: source.name,
    queryLanguage: source.queryLanguage
  }
]
responseExamples['FolderOption[]'] = [
  {
    id,
    name: 'Operations'
  }
]
responseExamples.DashboardVersion = {
  id,
  updatedAt: instant,
  snapshot: dashboard
}
responseExamples.Overview = {
  dashboards: 1,
  activeRules: 1,
  firingRules: 0,
  alertHooks: 1,
  dataSources: 1,
  recent: [dashboardSummary]
}

const errors: Record<number, [string, string]> = {
  400: ['BadRequest', 'Expected a JSON body'],
  401: ['Unauthorized', 'Authentication required'],
  403: ['Forbidden', 'You do not have permission to access this resource'],
  404: ['NotFound', 'Record not found'],
  409: ['Conflict', 'The record changed or is in use. Refresh and try again.'],
  413: ['PayloadTooLarge', 'Request body exceeds 2 MiB'],
  410: ['Gone', 'The temporary query result expired or is unavailable to this account'],
  415: ['UnsupportedMediaType', 'Send the request body as application/json'],
  422: ['InvalidInput', 'Invalid input'],
  429: ['TooManyRequests', 'Too many attempts. Try again in 15 minutes.'],
  500: ['ServerError', 'An unexpected server error occurred'],
  502: ['UpstreamError', 'The upstream service request failed'],
  503: ['Unavailable', 'Database operation failed. Try again shortly.'],
  504: ['UpstreamTimeout', 'The upstream service request timed out']
}

export function apiRoutes(directory = join(root, 'server/api')): {
  method: string
  path: string
  file: string
}[] {
  const routes = readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name)

    if (entry.isDirectory()) {
      return apiRoutes(file)
    }

    const match = entry.name.match(/\.(get|post|put|delete|patch)\.ts$/)

    if (!match) {
      return []
    }

    const path =
      '/api/'
      + relative(join(root, 'server/api'), file)
        .replace(/\.(get|post|put|delete|patch)\.ts$/, '')
        .replace(/\/index$/, '')
        .replace(/\[([^\]]+)\]/g, '{$1}')

    return [
      {
        method: match[1]!,
        path,
        file: relative(root, file)
      }
    ]
  })

  if (directory === join(root, 'server/api')) {
    routes.push({
      method: 'get',
      path: '/health',
      file: 'server/routes/health.get.ts'
    })
  }

  return routes
}

export function buildDocument() {
  const schemas = buildSchemas()
  schemas.Provider = {
    type: 'string',
    enum: ['google', 'microsoft', 'oidc', 'saml']
  }
  schemas.SignInResult = { oneOf: [ref('AuthCredentials'), ref('MfaChallenge')] }
  schemas.NotificationResponse = {
    oneOf: [ref('NotificationUpdate'), ref('NotificationHistory')]
  }
  const paths: Record<string, Record<string, unknown>> = {}
  const routes = apiRoutes()

  for (const entry of operations) {
    const route = routes.find(route => route.method === entry.method && route.path === entry.path)

    if (!route) {
      throw new Error(`No HTTP handler for ${entry.method} ${entry.path}`)
    }

    const normalized = entry.path
      .replace('/api/', '')
      .replace(
        '{provider}',
        ['completeSaml', 'getSamlMetadata'].includes(entry.id) ? 'saml' : 'google'
      )
      .replace('{id}', id)
    const isPublic =
      entry.path === '/health' || isPublicApiRoute(normalized, entry.method.toUpperCase())

    if (isPublic !== Boolean(entry.public)) {
      throw new Error(`Incorrect public policy: ${entry.id}`)
    }

    const status =
      entry.response === 'Redirect' ? '302' : entry.response === 'SeeOther' ? '303' : '200'
    const success: Record<string, unknown> = {
      description: 'Successful response.'
    }

    if (
      !['Empty', 'Redirect', 'SeeOther', 'EventStream', 'SamlMetadata'].includes(entry.response)
    ) {
      const example = responseExamples[entry.response]
      success.content = {
        'application/json': {
          schema: responseSchema(entry.response),
          ...(example === undefined ? {} : { example })
        }
      }
    }

    if (entry.response === 'Redirect' || entry.response === 'SeeOther') {
      success.headers = {
        Location: {
          description: 'Provider authorization URL or application redirect.',
          schema: { type: 'string' }
        }
      }
    }

    if (entry.response === 'SamlMetadata') {
      success.content = { 'application/samlmetadata+xml': { schema: ref('SamlMetadata') } }
    }

    if (entry.response === 'EventStream') {
      success.content = {
        'text/event-stream': {
          schema: {
            type: 'string',
            description:
              'SSE frames; each notifications data field contains NotificationUpdate JSON.'
          },
          example:
            'event: notifications\ndata: '
            + JSON.stringify(notificationUpdate)
            + '\n\n: heartbeat\n\n'
        }
      }
    }

    if (
      [
        'setupAdministrator',
        'signIn',
        'verifyMfaSignIn',
        'refreshSession',
        'signOut',
        'updateProfile',
        'revokeOwnSessions',
        'startSso',
        'completeOidc'
      ].includes(entry.id)
    ) {
      success.headers = {
        ...(success.headers as object),
        'Set-Cookie': {
          schema: { type: 'string' },
          description:
            'May occur multiple times for observe_access / observe_refresh / observe_oauth. HttpOnly; SameSite=Lax; Secure on HTTPS. Tokens are sensitive. A challenge response does not issue session cookies.'
        }
      }
    }

    if (entry.id === 'queryInfluxDb') {
      success.content = {
        ...(success.content as object),
        'application/vnd.observed.query.v1+protobuf': {
          schema: {
            type: 'string',
            format: 'binary',
            description:
              'Length-delimited version-1 protobuf Frame messages. Require a complete terminal record with matching row_count; a late error record or missing terminal record fails the query. See shared/transport/query-stream.proto.'
          }
        },
        'application/vnd.observed.query.overview.v1+protobuf': {
          schema: {
            type: 'string',
            format: 'binary',
            description:
              'Length-delimited version-1 protobuf Frame messages. Require a complete terminal record with matching row_count; a late error record or missing terminal record fails the query. See shared/transport/query-stream.proto.'
          }
        }
      }
    }

    if (entry.id === 'signIn') {
      success.content = {
        'application/json': {
          schema: ref('SignInResult'),
          examples: {
            signedIn: { value: responseExamples.AuthCredentials },
            mfaRequired: {
              value: {
                mfaRequired: true,
                challengeToken: 'A'.repeat(64),
                expiresIn: 300
              }
            }
          }
        }
      }
    }

    if (entry.id === 'disableMfa') {
      success.content = {
        'application/json': {
          schema: ref('RecoveryCodes'),
          example: { recoveryCodes: [] }
        }
      }
    }

    if (entry.id === 'getNotifications') {
      success.content = {
        'application/json': {
          schema: ref('NotificationResponse'),
          examples: {
            updates: {
              summary: 'Default or after replay',
              value: notificationUpdate
            },
            history: {
              summary: 'history=true',
              value: responseExamples.NotificationHistory
            }
          }
        }
      }
    }

    if (entry.response === 'Empty') {
      success.content = {
        'application/json': {
          schema: { type: 'null' },
          example: null
        }
      }
    }

    const json = (
      success.content as
      | Record<
        string,
        {
          schema: unknown
          example?: unknown
          examples?: Record<string, { value: unknown }>
        }
      >
      | undefined
    )?.['application/json']

    if (json) {
      json.schema = {
        type: 'object',
        required: ['success', 'code', 'message', 'data'],
        additionalProperties: false,
        properties: {
          success: {
            type: 'boolean',
            const: true
          },
          code: {
            type: 'integer',
            const: Number(status)
          },
          message: { type: 'string' },
          data: json.schema
        }
      }

      if ('example' in json) {
        json.example = formatApiSuccess(json.example, Number(status))
      }

      for (const example of Object.values(json.examples || {})) {
        example.value = formatApiSuccess(example.value, Number(status))
      }
    }

    const responses: Record<string, unknown> = { [status]: success }
    const codes = new Set([
      500,
      503,
      ...(!isPublic ? [401, 403] : []),
      ...(entry.path.includes('{id}') ? [404, 422] : []),
      ...(entry.input ? [400, 413, 415, 422] : []),
      ...(entry.errors ?? [])
    ])

    if (entry.id === 'getNotifications' || entry.id === 'streamNotifications') {
      codes.add(422)
    }

    for (const code of [...codes].sort()) {
      responses[code] = { $ref: '#/components/responses/' + errors[code]![0] }
    }

    const parameters = [
      ...(entry.path.includes('{id}')
        ? [
            entry.path.startsWith('/api/auth-providers/')
              ? {
                  name: 'id',
                  in: 'path',
                  required: true,
                  schema: ref('Provider')
                }
              : parameter('ResourceId')
          ]
        : []),
      ...(entry.path.includes('{versionId}')
        ? [
            {
              name: 'versionId',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                format: 'uuid'
              }
            }
          ]
        : []),
      ...(entry.path.includes('{provider}') ? [parameter('Provider')] : [])
    ]

    if (entry.id === 'getStoredQueryResult') {
      parameters.push(
        ...[
          {
            name: 'page',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 100000000,
              default: 1
            }
          },
          {
            name: 'limit',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 100
            }
          },
          {
            name: 'from',
            schema: {
              type: 'string',
              format: 'date-time'
            }
          },
          {
            name: 'to',
            schema: {
              type: 'string',
              format: 'date-time'
            }
          },
          {
            name: 'format',
            schema: {
              type: 'string',
              enum: ['csv']
            }
          }
        ].map(value => ({
          ...value,
          in: 'query',
          required: false
        }))
      )
      success.content = {
        ...(success.content as object),
        'text/csv': { schema: { type: 'string' } }
      }
    }

    if (entry.id === 'getOverview') {
      parameters.push({
        name: 'recent',
        in: 'query',
        required: false,
        schema: {
          type: 'string',
          maxLength: 739
        },
        description:
          'Up to 20 comma-separated dashboard UUIDs in most-recently-opened order. Returns up to four existing summaries in that order; fills remaining slots with newest-created unvisited dashboards, without duplicates.'
      })
    }

    if (entry.response.endsWith('Page')) {
      parameters.push(
        {
          name: 'q',
          in: 'query',
          required: false,
          schema: {
            type: 'string',
            maxLength: 200,
            default: ''
          },
          description:
            'Case-insensitive literal substring search; SQL wildcard characters are escaped.'
        },
        {
          name: 'page',
          in: 'query',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: 1000000,
            default: 1
          }
        },
        {
          name: 'limit',
          in: 'query',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            default: defaultCollectionLimit
          }
        },
        {
          name: 'sort',
          in: 'query',
          required: false,
          schema: {
            type: 'string',
            enum: entry.id === 'listActivityLogs' ? ['updated'] : ['updated', 'name', 'created'],
            default: 'updated'
          }
        },
        {
          name: 'order',
          in: 'query',
          required: false,
          schema: {
            type: 'string',
            enum: ['asc', 'desc'],
            default: 'desc'
          }
        }
      )
      const filters: Record<string, Record<string, unknown>> = {
        listActivityLogs: {
          area: {
            type: 'string',
            enum: [
              'authentication',
              'authProvider',
              'account',
              'dashboard',
              'alert',
              'source',
              'hook',
              'user',
              'folder',
              'query',
              'notification',
              'overview'
            ]
          },
          outcome: {
            type: 'string',
            enum: ['success', 'failure']
          },
          actorId: {
            type: 'string',
            format: 'uuid'
          },
          from: {
            type: 'string',
            format: 'date-time'
          },
          to: {
            type: 'string',
            format: 'date-time'
          }
        },
        listDashboards: {
          lifecycle: {
            type: 'string',
            enum: ['active', 'deleted'],
            default: 'active'
          },
          folder: {
            type: 'string',
            maxLength: 120
          }
        },
        listAlertRules: {
          lifecycle: {
            type: 'string',
            enum: ['active', 'deleted'],
            default: 'active'
          },
          state: {
            type: 'string',
            enum: ['paused', 'unevaluated', 'pending', 'normal', 'firing', 'no_data', 'error']
          },
          enabled: {
            type: 'string',
            enum: ['true', 'false']
          }
        },
        listUsers: {
          role: {
            type: 'string',
            enum: ['admin', 'editor', 'viewer']
          },
          enabled: {
            type: 'string',
            enum: ['true', 'false']
          }
        },
        listAlertHooks: {
          type: {
            type: 'string',
            enum: ['email', 'telegram']
          }
        },
        listAlertHookOptions: {
          type: {
            type: 'string',
            enum: ['email', 'telegram']
          }
        }
      }

      for (const [name, schema] of Object.entries(filters[entry.id] ?? {})) {
        parameters.push({
          name,
          in: 'query',
          required: false,
          schema
        })
      }
    }

    if (entry.id === 'startSso') {
      parameters.push(parameter('LinkProvider'))
    }

    if (entry.id === 'completeOidc') {
      parameters.push(parameter('OAuthCode'), parameter('OAuthState'), parameter('OAuthError'))
    }

    if (entry.id === 'getNotifications') {
      parameters.push(parameter('After'), parameter('Before'), parameter('History'))
    }

    if (entry.id === 'streamNotifications') {
      parameters.push(parameter('After'))
    }

    const operation: Record<string, unknown> = {
      'tags': [entry.tag],
      'operationId': entry.id,
      'summary': entry.summary,
      'description': `**Access:** ${entry.access}\n\n${entry.description}`,
      'x-access': entry.access,
      'x-roles': isPublic
        ? []
        : ['admin', 'editor', 'viewer'].filter(role =>
            isAllowed(role as 'admin' | 'editor' | 'viewer', normalized, entry.method.toUpperCase())
          ),
      'x-handler': route.file,
      'x-api-key-access': !isPublic && isApiKeyAllowed(normalized, entry.method.toUpperCase()),
      ...(isPublic
        ? { security: entry.id === 'refreshSession' ? [{ RefreshCookie: [] }] : [] }
        : isApiKeyAllowed(normalized, entry.method.toUpperCase())
          ? { security: [{ ExternalApiKey: [] }, { AccessBearer: [] }, { AccessCookie: [] }] }
          : {}),
      ...(parameters.length ? { parameters } : {}),
      ...(entry.input
        ? {
            requestBody: {
              required: true,
              description:
                entry.id === 'completeSaml'
                  ? 'Encoded SAML POST form, at most 2 MiB.'
                  : 'JSON body, at most 2 MiB. Values in examples are synthetic.',
              content: {
                [entry.id === 'completeSaml'
                  ? 'application/x-www-form-urlencoded'
                  : 'application/json']: {
                  schema: ref(entry.input),
                  ...(requestExamples[entry.input]
                    ? { examples: requestExamples[entry.input] }
                    : {})
                }
              }
            }
          }
        : {}),
      responses
    }
    paths[entry.path] ??= {}

    if (paths[entry.path]![entry.method]) {
      throw new Error('Duplicate operation: ' + entry.id)
    }

    paths[entry.path]![entry.method] = operation
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Observed SHMS HTTP API',
      version: '1.0.0',
      summary: 'Custom InfluxDB dashboards, alert rules, email delivery, and account management.',
      license: {
        name: 'MIT',
        identifier: 'MIT'
      },
      contact: {
        name: 'AMTI',
        url: 'https://amti.co.id/'
      },
      description: `HTTP contract for the Observed Structural Health Monitoring System (SHMS): sensor dashboards, configured monitoring alerts, and account administration. API version describes this contract, not the application build. All examples are synthetic and must be adapted to your installation.\n\n## Authentication\nUse an existing HttpOnly browser session or Authorization: Bearer <accessToken>. Access JWTs expire after 600 seconds and remain tied to an active server-side session. Local MFA returns a challenge before issuing credentials. Refresh uses only the observe_refresh cookie and rotates it; an optional server-only APP_API_KEY enables x-api-key authentication for administrative resource APIs after initial setup. API keys do not create a user/session and cannot access /api/auth personal or login endpoints. Their mutation actor is External System. Invalid key headers return 401 without falling back to cookies/Bearer; the configured key remains valid until changed/disabled and the application restarted. There is no refresh-token JSON field or anonymous dashboard API. Swagger UI does not automatically retain tokens from sign-in responses; copy a token into Authorize for Bearer use, or use same-origin session cookies. Authorization is kept only in memory.\n\n## Roles\nAll signed-in users can view every dashboard, alert rule, and notification and query every data source. Administrators have full access. Editors can create, edit, evaluate, and delete any dashboard or alert, regardless of its creator. Viewers cannot change monitoring resources. Account, source/Alert Hook configuration, and folder administration are Admin-only. Access is determined only by role; no resource grants exist.\n\n## Transport and limits\nValidated request bodies use JSON except encoded SAML POST callbacks; maximum 2 MiB. Resource IDs are UUIDs except the four fixed authentication-provider keys. Resource tables use bounded items/pagination envelopes with q, page, limit, sort, and order. Dedicated select option endpoints return complete minimal arrays without pagination. Timestamps are UTC ISO 8601 instants; OBSERVE_TIMEZONE only controls presentation. Notification cursors are decimal bigint strings. Protected responses use Cache-Control: no-store.\n\n## CORS and cookies\nThe current policy accepts all origins and trusts forwarded headers. API CORS reflects Origin and allows credentials. OPTIONS preflights under /api return 204 without authentication. Access control still applies to actual requests. Session cookies are HttpOnly, SameSite=Lax, and Secure on HTTPS; SAML browser-binding cookies use SameSite=None and Secure; browser cross-site cookie restrictions still apply. Overwrite forwarded headers at your proxy and restrict direct server access.\n\n## Operational effects\nTry it out sends real requests to the selected installation, using any active cookies. Saves, deletions, role changes and enabled alert evaluation affect real data and can deliver Email or Telegram notifications. Preview alert never sends notifications; evaluate is a real evaluation. Do not test write operations or one-time setup against an active customer installation.\n\n## Errors\nAll JSON responses use success, code (HTTP status), message, and exactly one of data or error. Errors include sanitized call frames in error.stack and optional validation detail in error.message. Validation failures use 422; malformed JSON 400; media type 415; body too large 413. Unauthorized credentials use 401; a missing/invalid access session also includes a WWW-Authenticate Bearer challenge. Invalid MFA proof is 401 without that challenge and must not trigger session refresh. Access denied uses 403, conflicts 409. Rate limits return 429 with a fifteen-minute window; no Retry-After header is guaranteed. Server details may be generalized. Error stacks omit raw exception messages and causes; frames may vary across builds.`
    },
    servers: [
      {
        url: '/',
        description: 'Current Observed installation (same origin and protocol)'
      }
    ],
    security: [{ AccessBearer: [] }, { AccessCookie: [] }],
    tags: Object.entries({
      'Authentication': 'One-time setup, password sessions and refresh rotation.',
      'SSO': 'Browser-based Google, Microsoft, OIDC and SAML sign-in and explicit linking.',
      'Authentication settings': 'Administrator-managed fixed sign-in provider configuration.',
      'MFA': 'Optional authenticator enrollment, verification and recovery codes.',
      'Profile': 'Own account, session management and realtime toast preferences.',
      'Activity': 'Administrator-visible sign-in and resource change history.',
      'Users': 'Administrator-managed local accounts and MFA status.',
      'Data sources': 'InfluxDB connection metadata and administrator configuration.',
      'Queries': 'InfluxDB queries and dashboard variable resolution.',
      'Dashboards': 'Definitions, geometry, revisions and historical snapshots.',
      'Dashboard folders': 'Administrator folder management and visible folder lists.',
      'Dashboard imports': 'JSON conversion, source mapping, diagnostics and repair.',
      'Alert Hooks':
        'Email/Telegram delivery settings, recipients, verification, and selectable hooks.',
      'Alert rules': 'Threshold and no-data conditions, previews and real evaluations.',
      'Notifications': 'Shared event history and realtime SSE replay for all signed-in users.',
      'Configuration': 'Public company and display time-zone settings.',
      'Health': 'Application and database readiness.'
    }).map(([name, description]) => ({
      name,
      description
    })),
    paths,
    components: {
      securitySchemes: {
        ExternalApiKey: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description:
            'Server-only APP_API_KEY for administrative resource integrations after initial setup. Does not authenticate personal /api/auth endpoints. Activity mutations use External System. Swagger keeps authorization in memory only.'
        },
        AccessBearer: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Ten-minute session access token from setup/sign-in/MFA verification/refresh. Paste the token only, without the Bearer prefix.'
        },
        AccessCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'observe_access',
          description:
            'HttpOnly access cookie supplied by the browser. Swagger cannot set an HttpOnly cookie through Authorize. Use a same-origin session or Bearer token.'
        },
        RefreshCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'observe_refresh',
          description:
            'HttpOnly refresh cookie scoped to /api/auth. Required for refresh; rotates on every successful use. A Bearer JWT does not replace this cookie.'
        }
      },
      parameters: {
        ResourceId: {
          name: 'id',
          in: 'path',
          required: true,
          description: 'Resource UUID.',
          schema: {
            type: 'string',
            format: 'uuid'
          },
          example: id
        },
        Provider: {
          name: 'provider',
          in: 'path',
          required: true,
          description: 'An enabled provider.',
          schema: ref('Provider')
        },
        LinkProvider: {
          name: 'link',
          in: 'query',
          description:
            'Use 1 to explicitly link to the current authenticated account. Omit for provider sign-in.',
          schema: {
            type: 'string',
            enum: ['1']
          }
        },
        OAuthCode: {
          name: 'code',
          in: 'query',
          description: 'Provider-issued authorization code; not a manual API token.',
          schema: { type: 'string' }
        },
        OAuthState: {
          name: 'state',
          in: 'query',
          description:
            'Provider-returned one-time state matching the browser-bound encrypted database flow.',
          schema: { type: 'string' }
        },
        OAuthError: {
          name: 'error',
          in: 'query',
          description: 'Provider error response instead of a code.',
          schema: { type: 'string' }
        },
        After: {
          name: 'after',
          in: 'query',
          description:
            'Replay events after this cursor. Omit to initialize without historical replay. Invalid/overflow cursors return 422.',
          schema: ref('Cursor'),
          example: '9007199254740993'
        },
        Before: {
          name: 'before',
          in: 'query',
          description:
            'Exclusive older-history cursor, only with history=true. Use the previous nextBefore value.',
          schema: ref('Cursor')
        },
        History: {
          name: 'history',
          in: 'query',
          description: 'The literal true selects history mode. Cannot be combined with after.',
          schema: {
            type: 'string',
            enum: ['true']
          }
        }
      },
      responses: Object.fromEntries(
        Object.entries(errors).map(([code, [name, message]]) => [
          name,
          {
            description: message,
            ...(code === '401'
              ? {
                  headers: {
                    'WWW-Authenticate': {
                      schema: { type: 'string' },
                      description:
                        'API-key failures use an ApiKey challenge; missing/invalid browser access sessions use a Bearer challenge. Invalid MFA proof returns 401 without this header; clients must not refresh or sign out on that business failure.'
                    }
                  }
                }
              : {}),
            content: {
              'application/json': {
                schema: ref('ApiError'),
                example: formatApiFailure({
                  statusCode: Number(code),
                  statusMessage: message,
                  ...(code === '422' ? { data: { message: 'dataSourceId · Invalid UUID' } } : {})
                })
              }
            }
          }
        ])
      ),
      schemas
    }
  }
}
