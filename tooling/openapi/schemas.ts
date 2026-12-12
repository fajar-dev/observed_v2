import {
  authProviderInputSchema,
  authProviderOptionSchema,
  authProviderSettingsSchema
} from '../../shared/domain/auth-provider'
import { activityEntrySchema } from '../../shared/domain/activity'
import { paginationSchema } from '../../shared/domain/collection'
import { z } from 'zod'
import {
  sessionRevocationSchema,
  signInSchema,
  setupSchema,
  profileSchema,
  userInputSchema,
  notificationPreferencesSchema
} from '../../shared/domain/auth'
import {
  mfaPasswordSchema,
  mfaConfirmSchema,
  mfaManageSchema,
  mfaSignInSchema
} from '../../shared/domain/mfa'
import { dataSourceSchema } from '../../shared/domain/data-source'
import {
  alertHookSchema,
  emailHookSchema,
  telegramHookSchema,
  emailAddressSchema
} from '../../shared/domain/alert-hook'
import {
  dashboardRepairSchema,
  dashboardSchema,
  dashboardSectionSchema,
  folderSchema,
  importSchema
} from '../../shared/domain/dashboard'
import { panelSchema, panelOptionsSchema, fieldAppearanceSchema } from '../../shared/domain/panel'
import { valueMappingSchema } from '../../shared/domain/value-mapping'
import { dashboardRefreshSchema } from '../../shared/domain/dashboard-refresh'
import { querySchema, displayQuerySchema } from '../../shared/domain/query'
import { variableSchema, variableResolutionSchema } from '../../shared/domain/variable'
import { alertRuleSchema, alertPreviewSchema } from '../../shared/domain/alert-rule'
import { notificationCursor } from '../../shared/domain/notification'

const uuid = z.uuid()
const instant = z.iso.datetime()
const stored = {
  id: uuid,
  updatedAt: instant
}
const user = z.object({
  id: uuid,
  email: z.email(),
  name: z.string(),
  role: z.enum(['admin', 'editor', 'viewer']),
  enabled: z.boolean(),
  realtimeAlertToasts: z.boolean(),
  hasPassword: z.boolean(),
  mfaEnabled: z.boolean(),
  createdAt: instant,
  lastSignInAt: instant.nullable()
})
const cell = z.union([z.string(), z.number(), z.boolean(), z.null()])
const queryOverview = z.object({
  rowCount: z.number().int().nonnegative(),
  complete: z.boolean(),
  snapshotId: uuid.optional(),
  rolling: z
    .object({
      mode: z.enum(['incremental', 'full']),
      fetchedFrom: instant.optional(),
      rebased: z.boolean().optional()
    })
    .optional(),
  series: z.array(
    z.object({
      key: z.string(),
      field: z.string(),
      row: z.record(z.string(), cell),
      lastAt: z.number().optional(),
      lastNonNullAt: z.number().optional(),
      numericLastAt: z.number().optional(),
      statistics: z.object({
        last: z.number(),
        lastNotNull: z.number(),
        min: z.number(),
        max: z.number(),
        sum: z.number(),
        mean: z.number(),
        count: z.number()
      }),
      lastValue: cell,
      lastNonNullValue: cell
    })
  )
})
const queryResult = z.object({
  overview: queryOverview.optional(),
  columns: z.array(z.string()),
  rows: z.array(z.record(z.string(), cell)).max(250000),
  duration: z.number().nonnegative(),
  truncated: z.boolean(),
  rowLimit: z.number().int().min(1000).max(250000).optional(),
  timeRange: z
    .object({
      from: instant,
      to: instant
    })
    .optional()
})
const evaluation = z.object({
  state: z.enum(['pending', 'normal', 'firing', 'no_data', 'error']),
  value: z.number().nullable(),
  time: instant,
  message: z.string().optional(),
  lastSeen: instant.nullable().optional(),
  condition: z.enum(['threshold', 'no_data']).optional(),
  deliveryError: z.string().optional()
})
const dashboard = z.object({
  ...dashboardSchema.shape,
  ...stored
})
const notification = z.object({
  id: uuid,
  sequence: notificationCursor,
  alertRuleId: uuid,
  alertName: z.string(),
  sourceName: z.string(),
  state: z.enum(['firing', 'recovered']),
  value: z.number().nullable(),
  threshold: z.number(),
  operator: z.enum(['gt', 'lt', 'gte', 'lte']),
  occurredAt: instant,
  condition: z.enum(['threshold', 'no_data']).optional(),
  lastSeen: instant.nullable().optional(),
  severity: z.enum(['critical', 'warning', 'info']).optional(),
  summary: z.string().optional()
})
const update = z.object({
  items: z.array(notification).max(50),
  cursor: notificationCursor,
  events: z.array(notification).max(100)
})
const resolution = z.object({
  selections: querySchema.shape.variables.unwrap(),
  variables: z.array(variableSchema),
  values: querySchema.shape.variables.unwrap(),
  errors: z.record(z.string(), z.string())
})
const panelDiagnostic = z.object({
  id: uuid,
  title: z.string(),
  status: z.enum(['ready', 'empty', 'error', 'unconfigured']),
  rows: z.number().int().nonnegative(),
  message: z.string().optional()
})

/** Input schemas come from the same Zod definitions used by HTTP handlers. */
export const inputSchemas = {
  AuthProviderInput: authProviderInputSchema,
  SignInInput: signInSchema,
  SetupInput: setupSchema,
  ProfileInput: profileSchema,
  UserInput: userInputSchema,
  NotificationPreferencesInput: notificationPreferencesSchema,
  MfaPasswordInput: mfaPasswordSchema,
  MfaConfirmInput: mfaConfirmSchema,
  MfaManageInput: mfaManageSchema,
  MfaVerifyInput: mfaSignInSchema,
  SessionRevokeInput: sessionRevocationSchema,
  DataSourceInput: dataSourceSchema,
  AlertHookInput: alertHookSchema,
  DashboardInput: dashboardSchema,
  FolderInput: folderSchema,
  ImportInput: importSchema,
  RestoreImportInput: dashboardRepairSchema,
  QueryInput: displayQuerySchema,
  VariableResolutionInput: variableResolutionSchema,
  AlertRuleInput: alertRuleSchema,
  AlertPreviewInput: alertPreviewSchema
}

const schemas = {
  ...inputSchemas,
  RefreshInterval: dashboardRefreshSchema,
  EmailAddress: emailAddressSchema,
  Cursor: notificationCursor,
  Panel: panelSchema,
  PanelOptions: panelOptionsSchema,
  FieldAppearance: fieldAppearanceSchema,
  ValueMapping: valueMappingSchema,
  DashboardVariable: variableSchema,
  DashboardRow: dashboardSectionSchema,
  AuthProviderOption: authProviderOptionSchema,
  AuthProviderSummary: authProviderOptionSchema.extend({
    enabled: z.boolean(),
    allowSignup: z.boolean(),
    updatedAt: instant,
    callbackUrl: z.string()
  }),
  AuthProviderDetail: authProviderOptionSchema.extend({
    enabled: z.boolean(),
    allowSignup: z.boolean(),
    updatedAt: instant,
    revision: z.uuid(),
    settings: authProviderSettingsSchema.omit({
      clientSecret: true,
      privateKey: true
    }),
    hasClientSecret: z.boolean(),
    hasPrivateKey: z.boolean(),
    callbackUrl: z.string(),
    metadataUrl: z.string().optional()
  }),
  SamlResponseInput: z.object({
    RelayState: z.uuid(),
    SAMLResponse: z.string().min(1).max(1000000)
  }),
  SamlMetadata: z.string(),
  AuthUser: user,
  AuthConfiguration: z.object({
    company: z.string(),
    setupRequired: z.boolean(),
    providers: z.array(authProviderOptionSchema)
  }),
  AuthCredentials: z.object({
    user,
    accessToken: z.string(),
    expiresIn: z.literal(600)
  }),
  MfaChallenge: z.object({
    mfaRequired: z.literal(true),
    challengeToken: z.string().length(64),
    expiresIn: z.literal(300)
  }),
  SessionBootstrap: z.object({
    user: user.nullable(),
    canRefresh: z.boolean()
  }),
  AuthSession: z.object({
    id: uuid,
    createdAt: instant,
    current: z.boolean(),
    userAgent: z.string()
  }),
  MfaStatus: z.object({
    enabled: z.boolean(),
    hasPassword: z.boolean(),
    recoveryCodesRemaining: z.number().int().min(0).max(10)
  }),
  MfaEnrollment: z.object({
    secret: z.string(),
    uri: z.string(),
    qrCode: z.string(),
    expiresAt: instant
  }),
  RecoveryCodes: z.object({
    recoveryCodes: z.array(z.string().regex(/^[a-f0-9]{5}(?:-[a-f0-9]{5}){3}$/)).max(10)
  }),
  DataSource: z
    .object({
      ...dataSourceSchema.shape,
      ...stored,
      hasSecret: z.boolean()
    })
    .omit({ secret: true }),
  AlertHook: z.discriminatedUnion('type', [
    emailHookSchema.omit({ password: true }).extend({
      ...stored,
      hasSecret: z.boolean()
    }),
    telegramHookSchema.omit({ botToken: true }).extend({
      ...stored,
      hasSecret: z.boolean()
    })
  ]),
  AlertHookOption: z.object({
    id: uuid,
    name: z.string(),
    type: z.enum(['email', 'telegram']),
    recipientCount: z.number().int().nonnegative()
  }),
  SourceTest: z.object({ duration: z.number().nonnegative() }),
  AlertHookTest: z.object({ connected: z.literal(true) }),
  Dashboard: dashboard,
  Folder: z.object({
    ...folderSchema.shape,
    ...stored
  }),
  DashboardVersion: z.object({
    ...stored,
    snapshot: dashboardSchema
  }),
  ImportPreview: z.object({
    dashboard: dashboardSchema,
    warnings: z.array(z.string())
  }),
  QueryResponse: queryResult,
  StoredQueryResult: queryResult.extend({
    pagination: z
      .object({
        page: z.number(),
        limit: z.number(),
        total: z.number()
      })
      .optional()
  }),
  VariableResolution: resolution,
  PanelDiagnostic: panelDiagnostic,
  DashboardDiagnostic: z.object({
    variables: resolution,
    panels: z.array(panelDiagnostic)
  }),
  AlertEvaluation: evaluation,
  AlertPreview: evaluation.extend({ queryResult }),
  AlertRule: z.object({
    ...alertRuleSchema.shape,
    ...stored,
    evaluation: evaluation.optional(),
    notificationFiring: z.boolean().optional(),
    pendingSince: instant.nullable().optional(),
    evaluationHistory: z.array(evaluation).optional()
  }),
  AlertNotification: notification,
  NotificationUpdate: update,
  NotificationHistory: z.object({
    items: z.array(notification).max(25),
    nextBefore: notificationCursor.nullable()
  }),
  Health: z.object({ status: z.enum(['ok', 'unavailable']) }),
  PublicConfiguration: z.object({
    company: z.string(),
    timeZone: z.string()
  }),
  Ok: z.object({ ok: z.literal(true) }),
  ApiError: z.object({
    success: z.literal(false),
    code: z.number().int().min(400).max(599),
    message: z.string(),
    error: z.object({
      message: z.string().optional(),
      stack: z.array(z.string())
    })
  })
}

const dashboardSummary = z.object({
  deletedAt: instant.nullable(),
  id: uuid,
  name: z.string(),
  description: z.string(),
  folder: z.string(),
  revision: z.number().int().positive(),
  updatedAt: instant
})
const versionSummary = z.object({
  id: uuid,
  name: z.string(),
  revision: z.number().int().positive(),
  updatedAt: instant
})
const alertSummary = schemas.AlertRule.omit({
  query: true,
  dataSourceId: true,
  range: true,
  from: true,
  to: true,
  variables: true,
  field: true,
  timestampField: true,
  pendingSince: true,
  notificationFiring: true,
  evaluationHistory: true
}).extend({
  deletedAt: instant.nullable(),
  dataSource: z.object({
    id: uuid,
    name: z.string()
  })
})
const paged = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item).max(100),
    pagination: paginationSchema
  })
const collectionSchemas = {
  ActivityEntry: activityEntrySchema,
  ActivityPage: paged(activityEntrySchema),
  DataSourceOption: z.object({
    id: uuid,
    name: z.string(),
    queryLanguage: z.enum(['flux', 'influxql'])
  }),
  FolderOption: z.object({
    id: uuid,
    name: z.string()
  }),
  DashboardSummary: dashboardSummary,
  AlertRuleSummary: alertSummary,
  DashboardVersionSummary: versionSummary,
  DashboardPage: paged(dashboardSummary),
  AlertRulePage: paged(alertSummary),
  DataSourcePage: paged(schemas.DataSource),
  AlertHookPage: paged(schemas.AlertHook),
  AuthProviderPage: paged(schemas.AuthProviderSummary),
  UserPage: paged(schemas.AuthUser),
  SessionPage: paged(schemas.AuthSession),
  FolderPage: paged(schemas.Folder),
  DashboardVersionPage: paged(versionSummary),
  Overview: z.object({
    dashboards: z.number().int().nonnegative(),
    activeRules: z.number().int().nonnegative(),
    firingRules: z.number().int().nonnegative(),
    alertHooks: z.number().int().nonnegative(),
    dataSources: z.number().int().nonnegative(),
    recent: z.array(dashboardSummary).max(4)
  })
}

const descriptions: Record<string, string> = {
  SignInInput:
    'Local password sign-in. rememberMe defaults to false. Enabled MFA returns a challenge instead of session credentials.',
  ProfileInput:
    'Update your display name or password. A password change requires currentPassword and revokes all sessions. repeatPassword is a UI-only confirmation field, not an API field.',
  UserInput:
    'Administrator-managed local account. A password is required when creating a user. Omit it on update to preserve the password. Role, enabled-state, and password changes revoke sessions. Self/last-administrator protections apply.',
  DataSourceInput:
    'InfluxDB base URL without URL credentials, query parameters, or fragments. Flux requires a non-empty organization. database is the Flux bucket or InfluxQL database. Omit secret on update to preserve it; an empty string clears it.',
  AlertHookInput:
    'Email or Telegram delivery hook. Recipient lists are stored here, not in rules. Type is immutable. Telegram requires an encrypted bot token and up to 50 chat IDs. Email port 465 typically uses tls; port 587 typically uses starttls. A username requires a new or saved password. Omit password on update to preserve it; clearing username removes saved authentication. fromName must be a single line. Saving does not test or send mail.',
  DashboardInput:
    'Dashboard definition. Panel/row IDs and variable names must be unique. Resource references must resolve to available sources. Updates require the current revision (older dashboards use revision 1); conflicts return 409. Create accepts up to 100 panels and 100 rows.',
  Panel:
    'Saved panel geometry and appearance. type text/image does not query a source. Other types need a configured source or source variable. Up to ten queries including the primary query. Row membership uses sectionId; geometry is preserved on mobile.',
  PanelOptions:
    'Shared visualization options, including thresholds, field overrides, value mappings, axes, legends, metric/table appearance, and image content. min must be lower than max. Threshold starting values must be unique. Remote image URLs must be HTTP(S), credential-free, and at most 2048 characters. Embedded PNG/JPEG/WebP/GIF images require valid base64 and matching signatures, up to 512 KiB decoded. SVG uploads are not accepted.',
  FieldAppearance:
    'Per-field overrides. min must be lower than max. Missing properties inherit the panel configuration.',
  ValueMapping:
    'Exact value, inclusive range, or null mapping to optional display text/color. Range bounds may be null (unbounded), and from must not exceed to. These mappings do not change raw alert/query values.',
  DashboardVariable:
    'Variable names must be non-reserved identifiers and unique within a dashboard. Custom/constant/interval variables require values. Query variables require query text. Source variables cannot enable multi-select.',
  QueryInput:
    'Read a configured source. from/to must be provided together and start before end; otherwise use range. There is no fixed maximum calendar span; execution remains subject to upstream timeout and memory safeguards. Queries are never automatically resampled or rewritten. Accept application/vnd.observed.query.v1+protobuf for a length-delimited streaming response; otherwise bounded JSON is returned. Streaming has no total row/byte prefix cap and uses a 120-second deadline, bounded records, backpressure and complete/error terminal records. The JSON/internal path InfluxDB defaults to a 30-second timeout, 32 MiB response limit, and 50,000 rows. Runtime environment settings permit up to 120 seconds, 128 MiB, and 250,000 rows; rowLimit reports the configured row cap. Use read-only upstream credentials.',
  QueryResponse:
    'Tabular result without a data envelope. duration is milliseconds. truncated means the row cap was reached; callers must not assume completeness. The server may supply resolved UTC timeRange. No automatic aggregation is performed. This schema describes the JSON compatibility response; the protobuf response is defined in shared/transport/query-stream.proto.',
  AlertRuleInput:
    'Full rule definition. Omitted condition means threshold. no_data requires noDataFor and a query using supported moving time-range macros. delivery selects in-app, email, telegram, or both. External methods require matching hook IDs with configured recipients. Notifications are shared by all signed-in users. Editing the query/condition resets its active evaluation state.',
  AlertPreviewInput:
    'Evaluate a draft without saving or sending notifications. name, enabled, and delivery are excluded. no_data requires noDataFor.',
  AlertEvaluation:
    'Computed rule state. For threshold conditions value is the reduced reading. For no_data, value is sample age in seconds (or null), lastSeen is the last valid sample instant, and an expired empty window fires. Query errors stay error and never produce recovery. deliveryError describes a delivery failure without changing the evaluated condition.',
  AlertNotification:
    'Persisted firing/recovery event. sequence is a decimal bigint STRING, not a JavaScript number. Every signed-in role can view the event. For no_data, threshold is timeout seconds and operator is gte; condition absent means threshold.',
  NotificationUpdate:
    'Latest shared inbox items, plus events after a replay cursor. Without after, events is empty to avoid replaying historical toasts. Up to 100 replay events per update; retain returned cursor and continue polling.',
  Cursor:
    'Opaque nonnegative PostgreSQL bigint represented as a decimal string of 1–19 digits, at most 9223372036854775807. Never parse it as a JavaScript number.',
  NotificationHistory:
    'Newest-first page of at most 25 notifications. Pass nextBefore as before with history=true; null means the end. There is no adjustable page size.',
  ImportInput:
    'document is a parsed JSON object (native Observed or supported Grafana JSON), not a file upload or string. dataSourceId is the local default UUID or null. Preview maps panel/query-variable sources and returns warnings without saving or executing queries. One available source can be chosen automatically. Import by Grafana ID is not available.',
  RestoreImportInput:
    'Repair an already imported dashboard from its stored sourceDocument. Null source chooses a valid existing/sole source where possible. restorePanelOptions=true restores imported panel options; otherwise compatible current options/layout are preserved. Saves a new revision.',
  MfaEnrollment:
    'Sensitive provisioning material, returned only during a ten-minute pending enrollment. qrCode is a PNG data URL; uri is an otpauth URI. Enrollment alone does not enable MFA. Do not log, publish, or persist these values in browser storage.',
  RecoveryCodes:
    'Ten one-use recovery codes returned once after activation or regeneration. Disable returns an empty array. Store privately. Regeneration invalidates all previous codes; activation/management revoke other sessions and pending challenges.',
  AuthCredentials:
    'Successful setup/sign-in/verification/refresh. accessToken is a ten-minute JWT tied to an active server session. Refresh tokens are HttpOnly cookies, never returned in JSON.',
  MfaChallenge:
    'Password accepted but no session is issued yet. Submit challengeToken and a current authenticator/recovery code to /api/auth/mfa/verify within 300 seconds. The challenge is one-use and retains rememberMe.',
  SessionRevokeInput:
    'Supply id to revoke one of your sessions, or omit it to revoke all of your sessions. Revoking the current/all sessions also clears cookies.',
  ApiError:
    'Standard failure envelope. Validation details appear in error.message. Sanitized call frames appear in error.stack; frame locations vary between builds.',
  Health:
    'Database and automatic migration readiness only; does not test InfluxDB or SMTP connectivity.',
  PublicConfiguration:
    'Public company and configured IANA display time zone from APP_COMPANY and OBSERVE_TIMEZONE (default UTC). Credentials are never included. API timestamps and query boundaries remain absolute UTC instants.'
}

export function buildSchemas() {
  const registry = z.registry<{ id: string }>()

  for (const [id, schema] of Object.entries({
    ...schemas,
    ...collectionSchemas
  })) {
    registry.add(schema, { id })
  }

  const exported = z.toJSONSchema(registry, {
    io: 'input',
    unrepresentable: 'any',
    uri: id => `#/components/schemas/${id}`
  }).schemas

  for (const [id, schema] of Object.entries(exported)) {
    delete schema.$id
    delete schema.$schema

    if (descriptions[id]) {
      schema.description = descriptions[id]
    }

    for (const [key, property] of Object.entries(schema.properties ?? {})) {
      if (['password', 'currentPassword', 'secret'].includes(key) && id.endsWith('Input')) {
        Object.assign(property, { writeOnly: true })
      }
    }
  }

  Object.assign(exported.EmailAddress!, {
    type: 'string',
    format: 'email',
    maxLength: 254
  })
  Object.assign(exported.Cursor!, {
    maximum: undefined,
    examples: ['0', '9007199254740993']
  })

  Object.assign(exported.RefreshInterval!, {
    description:
      'auto, 0 (Off), or an integer from 5 to 86400 seconds. Numeric values 1–4 are not accepted.',
    anyOf: [
      {
        type: 'string',
        const: 'auto'
      },
      {
        type: 'integer',
        const: 0
      },
      {
        type: 'integer',
        minimum: 5,
        maximum: 86400
      }
    ]
  })
  const noData = {
    if: {
      required: ['condition'],
      properties: { condition: { const: 'no_data' } }
    },
    then: {
      required: ['noDataFor'],
      properties: {
        noDataFor: {
          type: 'integer',
          minimum: 30,
          maximum: 2592000
        }
      }
    }
  }
  exported.AlertRuleInput!.allOf = [noData]
  exported.AlertPreviewInput!.allOf = [noData]

  for (const schema of [exported.AlertRuleInput!, exported.AlertPreviewInput!]) {
    for (const condition of schema.allOf as Record<string, Record<string, unknown>>[]) {
      Object.assign(condition.if!, { additionalProperties: true })
      Object.assign(condition.then!, { additionalProperties: true })
    }
  }

  exported.QueryInput!.dependentRequired = {
    from: ['to'],
    to: ['from']
  }

  return JSON.parse(JSON.stringify(exported)) as Record<string, Record<string, unknown>>
}
