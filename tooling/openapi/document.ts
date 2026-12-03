import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSchemas } from './schemas'
import { operations } from './operations'
import { isAllowed, isPublicAuthRoute } from '../../server/http/access-policy'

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
const permissions = sample('permissions')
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
  lastSignInAt: instant,
  permissions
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
  readAt: null,
  alertRuleId: id,
  alertName: 'Response time above limit',
  sourceName: 'Application metrics',
  state: 'recovered',
  value: 0.25,
  threshold: 0.5,
  operator: 'gt',
  severity: 'warning',
  occurredAt: instant
}
const notificationUpdate = {
  items: [notification],
  unread: 1,
  cursor: notification.sequence,
  events: []
}
const source = {
  name: 'Application metrics',
  url: 'https://influx.example.test:8086',
  queryLanguage: 'flux',
  organization: 'example',
  database: 'metrics',
  username: ''
}
const smtp = {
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
  SmtpAccountInput: {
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
            values: ['api-01', 'api-02'],
            current: 'api-01'
          }
        ],
        values: { instance: 'api-01' },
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
        smtpAccountId: id,
        emailRecipients: ['analyst@example.test', 'oncall@example.test']
      }
    }
  },
  AlertPreviewInput: {
    threshold: {
      summary: 'Preview only; never notifies',
      value: Object.fromEntries(
        Object.entries(alert).filter(
          ([key]) => !['name', 'enabled', 'emailRecipients', 'smtpAccountId'].includes(key)
        )
      )
    }
  },
  UserPermissions: {
    selected: {
      summary: 'Selected dashboard/alert access',
      value: permissions
    }
  },
  NotificationReadInput: {
    one: {
      summary: 'Mark one notification read',
      value: { id }
    },
    through: {
      summary: 'Bigint cursor stays a string',
      value: { through: notification.sequence }
    }
  }
}

const responseExamples: Record<string, unknown> = {
  'Health': { status: 'ok' },
  'TimeZone': { timeZone: 'UTC' },
  'AuthConfiguration': {
    setupRequired: false,
    providers: ['google', 'microsoft']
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
      expiresAt: '2026-01-11T09:00:00Z',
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
  'SmtpAccount': {
    ...smtp,
    id,
    updatedAt: instant,
    hasPassword: true
  },
  'SmtpAccountOption[]': [
    {
      id,
      name: 'Email alerts'
    }
  ],
  'SourceTest': { duration: 12 },
  'SmtpTest': { connected: true },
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
    selections: { instance: 'api-01' },
    variables: [],
    values: { instance: 'api-01' },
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
        title: 'Response time',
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
  'UserPermissions': permissions,
  'NotificationUpdate': notificationUpdate,
  'NotificationHistory': {
    items: [notification],
    nextBefore: null
  },
  'Ok': { ok: true },
  'Saved': { saved: true }
}

for (const name of ['DataSource', 'SmtpAccount', 'Dashboard', 'Folder', 'AlertRule']) {
  responseExamples[name + '[]'] = [responseExamples[name]]
}

const errors: Record<number, [string, string]> = {
  400: ['BadRequest', 'Expected a JSON body'],
  401: ['Unauthorized', 'Authentication required'],
  403: ['Forbidden', 'You do not have permission to access this resource'],
  404: ['NotFound', 'Record not found'],
  409: ['Conflict', 'The record changed or is in use. Refresh and try again.'],
  413: ['PayloadTooLarge', 'Request body exceeds 2 MiB'],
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
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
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
}

export function buildDocument() {
  const schemas = buildSchemas()
  schemas.Provider = {
    type: 'string',
    enum: ['google', 'microsoft']
  }
  schemas.SignInResult = { oneOf: [ref('AuthCredentials'), ref('MfaChallenge')] }
  schemas.NotificationReadResult = {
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
      .replace('/api/observe/', '')
      .replace('{provider}', 'google')
      .replace('{id}', id)
    const isPublic =
      entry.path === '/api/health' || isPublicAuthRoute(normalized, entry.method.toUpperCase())

    if (isPublic !== Boolean(entry.public)) {
      throw new Error(`Incorrect public policy: ${entry.id}`)
    }

    const status =
      entry.response === 'Empty' ? '204' : entry.response === 'Redirect' ? '302' : '200'
    const success: Record<string, unknown> = {
      description:
        status === '204' ? 'Removed successfully; no response body.' : 'Successful response.'
    }

    if (!['Empty', 'Redirect', 'EventStream'].includes(entry.response)) {
      const example = responseExamples[entry.response]
      success.content = {
        'application/json': {
          schema: responseSchema(entry.response),
          ...(example === undefined ? {} : { example })
        }
      }
    }

    if (entry.response === 'Redirect') {
      success.headers = {
        Location: {
          description: 'Provider authorization URL or application redirect.',
          schema: { type: 'string' }
        }
      }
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
        'startOAuth',
        'completeOAuth'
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
          schema: ref('NotificationReadResult'),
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

    if (entry.path === '/api/health') {
      responses['503'] = {
        description: 'Database or schema initialization unavailable.',
        content: {
          'application/json': {
            schema: ref('Health'),
            example: { status: 'unavailable' }
          }
        }
      }
    }

    const parameters = [
      ...(entry.path.includes('{id}') ? [parameter('ResourceId')] : []),
      ...(entry.path.includes('{provider}') ? [parameter('Provider')] : [])
    ]

    if (entry.id === 'startOAuth') {
      parameters.push(parameter('LinkProvider'))
    }

    if (entry.id === 'completeOAuth') {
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
      ...(isPublic
        ? { security: entry.id === 'refreshSession' ? [{ RefreshCookie: [] }] : [] }
        : {}),
      ...(parameters.length ? { parameters } : {}),
      ...(entry.input
        ? {
            requestBody: {
              required: true,
              description: 'JSON body, at most 2 MiB. Values in examples are synthetic.',
              content: {
                'application/json': {
                  schema: ref(entry.input),
                  examples: requestExamples[entry.input]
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
      title: 'Observed HTTP API',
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
      description: `Complete application HTTP contract. API version describes this contract, not the application build. All examples are synthetic and must be adapted to your installation.\n\n## Authentication\nUse an existing HttpOnly browser session or Authorization: Bearer <accessToken>. Access JWTs expire after 600 seconds and remain tied to an active server-side session. Local MFA returns a challenge before issuing credentials. Refresh uses only the observe_refresh cookie and rotates it; there is no permanent API key, refresh-token JSON field, or anonymous dashboard API. Swagger UI does not automatically retain tokens from sign-in responses; copy a token into Authorize for Bearer use, or use same-origin session cookies. Authorization is kept only in memory.\n\n## Roles and permissions\nAdministrators have full access. Editors can create dashboards/alerts and receive revocable Edit grants on their creations. Existing resources require grants; Viewers cannot write. Deletes require Admin or current Edit access plus creator ownership. All signed-in users may query all data sources. SMTP settings and users are Admin-only. Notifications automatically follow alert access; no separate notification/source ACL exists.\n\n## Transport and limits\nRequests with validated bodies require application/json, optionally with charset; maximum 2 MiB. Resource IDs are UUIDs. Successful collections are arrays unless their operation defines an envelope. No generic page/limit contract exists. Timestamps are UTC ISO 8601 instants; OBSERVE_TIMEZONE only controls presentation. Notification cursors are decimal bigint strings. Protected responses use Cache-Control: no-store.\n\n## CORS and cookies\nThe current policy accepts all origins and trusts forwarded headers. API CORS reflects Origin and allows credentials. OPTIONS preflights under /api/observe return 204 without authentication. Access control still applies to actual requests. Cookies are HttpOnly, SameSite=Lax, and Secure on HTTPS; browser cross-site cookie restrictions still apply. Overwrite forwarded headers at your proxy and restrict direct server access.\n\n## Operational effects\nTry it out sends real requests to the selected installation, using any active cookies. Saves, deletions, permission changes and enabled alert evaluation affect real data and can deliver email. Preview alert never sends notifications; evaluate is a real evaluation. Do not test write operations or one-time setup against an active customer installation.\n\n## Errors\nError bodies use H3 statusCode/statusMessage with optional sanitized data.message. Validation failures use 422; malformed JSON 400; media type 415; body too large 413. Unauthorized credentials use 401; a missing/invalid access session also includes a WWW-Authenticate Bearer challenge. Invalid MFA proof is 401 without that challenge and must not trigger session refresh. Access denied uses 403, conflicts 409. Rate limits return 429 with a fifteen-minute window; no Retry-After header is guaranteed. Server details may be generalized. No stack trace is part of the stable contract.`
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
      'OAuth': 'Browser-based Google/Microsoft sign-in and explicit account linking.',
      'MFA': 'Optional authenticator enrollment, verification and recovery codes.',
      'Profile': 'Own account, session management and realtime toast preferences.',
      'Users': 'Administrator-managed local accounts and MFA status.',
      'Permissions': 'Dashboard/alert grants capped by role.',
      'Data sources': 'InfluxDB connection metadata and administrator configuration.',
      'Queries': 'InfluxDB queries and dashboard variable resolution.',
      'Dashboards': 'Definitions, geometry, revisions and historical snapshots.',
      'Dashboard folders': 'Administrator folder management and visible folder lists.',
      'Dashboard imports': 'JSON conversion, source mapping, diagnostics and repair.',
      'Email accounts': 'SMTP settings, connection verification and selectable senders.',
      'Alert rules': 'Threshold and no-data conditions, previews and real evaluations.',
      'Notifications': 'Permission-filtered inbox, history, per-user reads and SSE replay.',
      'Health': 'Readiness and display time-zone configuration.'
    }).map(([name, description]) => ({
      name,
      description
    })),
    paths,
    components: {
      securitySchemes: {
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
            'HttpOnly refresh cookie scoped to /api/observe/auth. Required for refresh; rotates on every successful use. A Bearer JWT does not replace this cookie.'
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
          description: 'Provider-returned state matching the encrypted flow cookie.',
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
                        'Bearer challenge only for a missing/invalid access session. Invalid MFA proof returns 401 without this header; clients must not refresh or sign out on that business failure.'
                    }
                  }
                }
              : {}),
            content: {
              'application/json': {
                schema: ref('ApiError'),
                example: {
                  statusCode: Number(code),
                  statusMessage: message,
                  ...(code === '422' ? { data: { message: 'dataSourceId · Invalid UUID' } } : {})
                }
              }
            }
          }
        ])
      ),
      schemas
    }
  }
}
