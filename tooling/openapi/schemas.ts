import { z } from 'zod'
import {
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
import { smtpAccountSchema, emailAddressSchema } from '../../shared/domain/smtp-account'
import {
  dashboardSchema,
  dashboardSectionSchema,
  folderSchema,
  importSchema
} from '../../shared/domain/dashboard'
import { panelSchema, panelOptionsSchema, fieldAppearanceSchema } from '../../shared/domain/panel'
import { valueMappingSchema } from '../../shared/domain/value-mapping'
import { dashboardRefreshSchema } from '../../shared/domain/dashboard-refresh'
import { querySchema } from '../../shared/domain/query'
import { variableSchema, variableResolutionSchema } from '../../shared/domain/variable'
import { alertRuleSchema, alertPreviewSchema } from '../../shared/domain/alert-rule'
import { userPermissionsSchema } from '../../shared/domain/permissions'
import { notificationCursor, notificationReadSchema } from '../../shared/domain/notification'

const uuid = z.uuid()
const instant = z.iso.datetime()
const stored = {
  id: uuid,
  updatedAt: instant,
  createdBy: uuid.optional()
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
  lastSignInAt: instant.nullable(),
  permissions: userPermissionsSchema.optional()
})
const cell = z.union([z.string(), z.number(), z.boolean(), z.null()])
const queryResult = z.object({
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
  readAt: instant.nullable(),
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
  unread: z.number().int().nonnegative(),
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
  SignInInput: signInSchema,
  SetupInput: setupSchema,
  ProfileInput: profileSchema,
  UserInput: userInputSchema,
  NotificationPreferencesInput: notificationPreferencesSchema,
  MfaPasswordInput: mfaPasswordSchema,
  MfaConfirmInput: mfaConfirmSchema,
  MfaManageInput: mfaManageSchema,
  MfaVerifyInput: mfaSignInSchema,
  SessionRevokeInput: z.object({ id: uuid.optional() }),
  DataSourceInput: dataSourceSchema,
  SmtpAccountInput: smtpAccountSchema,
  DashboardInput: dashboardSchema,
  FolderInput: folderSchema,
  ImportInput: importSchema,
  RestoreImportInput: z.strictObject({
    dataSourceId: uuid.nullable(),
    restorePanelOptions: z.boolean().optional()
  }),
  QueryInput: querySchema,
  VariableResolutionInput: variableResolutionSchema,
  AlertRuleInput: alertRuleSchema,
  AlertPreviewInput: alertPreviewSchema,
  UserPermissions: userPermissionsSchema,
  NotificationReadInput: notificationReadSchema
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
  AuthUser: user,
  AuthConfiguration: z.object({
    setupRequired: z.boolean(),
    providers: z.array(z.enum(['google', 'microsoft']))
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
    expiresAt: instant,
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
  SmtpAccount: z
    .object({
      ...smtpAccountSchema.shape,
      ...stored,
      hasPassword: z.boolean()
    })
    .omit({ password: true }),
  SmtpAccountOption: z.object({
    id: uuid,
    name: z.string()
  }),
  SourceTest: z.object({ duration: z.number().nonnegative() }),
  SmtpTest: z.object({ connected: z.literal(true) }),
  Dashboard: dashboard,
  Folder: z.object({
    ...folderSchema.shape,
    ...stored
  }),
  DashboardVersion: z.object({
    ...stored,
    dashboardId: uuid,
    snapshot: dashboardSchema
  }),
  ImportPreview: z.object({
    dashboard: dashboardSchema,
    warnings: z.array(z.string())
  }),
  QueryResponse: queryResult,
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
    notifiedRecipients: z.array(z.string()).optional(),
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
  TimeZone: z.object({ timeZone: z.string() }),
  Ok: z.object({ ok: z.literal(true) }),
  Saved: z.object({ saved: z.literal(true) }),
  ApiError: z.object({
    statusCode: z.number().int(),
    statusMessage: z.string().optional(),
    message: z.string().optional(),
    error: z.boolean().optional(),
    url: z.string().optional(),
    data: z.object({ message: z.string().optional() }).passthrough().optional()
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
  SmtpAccountInput:
    'SMTP connection. port 465 typically uses tls; port 587 typically uses starttls. A username requires a new or saved password. Omit password on update to preserve it; clearing username removes saved authentication. fromName must be a single line. Saving does not test or send mail.',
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
    'Read a configured source. from/to must be provided together, start before end, and span at most 366 days; otherwise use range. InfluxDB defaults to a 30-second timeout, 32 MiB response limit, and 50,000 rows. Runtime environment settings permit up to 120 seconds, 128 MiB, and 250,000 rows; rowLimit reports the configured row cap. Use read-only upstream credentials.',
  QueryResponse:
    'Tabular result without a data envelope. duration is milliseconds. truncated means the row cap was reached; callers must not assume completeness. The server may supply resolved UTC timeRange.',
  AlertRuleInput:
    'Full rule definition. Omitted condition means threshold. no_data requires noDataFor and a query using supported moving time-range macros. Email recipients are unique after normalization; SMTP account and non-empty recipients must be supplied together. Notifications follow alert access automatically. Editing the query/condition resets its active evaluation state.',
  AlertPreviewInput:
    'Evaluate a draft without saving or sending email/in-app events. name, enabled, smtpAccountId and emailRecipients are not required. no_data requires noDataFor.',
  AlertEvaluation:
    'Computed rule state. For threshold conditions value is the reduced reading. For no_data, value is sample age in seconds (or null), lastSeen is the last valid sample instant, and an expired empty window fires. Query errors stay error and never produce recovery. deliveryError describes a delivery failure without changing the evaluated condition.',
  AlertNotification:
    'Persisted firing/recovery event. sequence is a decimal bigint STRING, not a JavaScript number. Access follows the corresponding alert rule. For no_data, threshold is timeout seconds and operator is gte; condition absent means threshold.',
  NotificationUpdate:
    'Latest visible inbox items and unread count, plus events after a replay cursor. Without after, events is empty to avoid replaying historical toasts. Up to 100 replay events per update; retain returned cursor and continue polling.',
  Cursor:
    'Opaque nonnegative PostgreSQL bigint represented as a decimal string of 1–19 digits, at most 9223372036854775807. Never parse it as a JavaScript number.',
  NotificationHistory:
    'Newest-first page of at most 25 visible notifications. Pass nextBefore as before with history=true; null means the end. There is no adjustable page size.',
  UserPermissions:
    'Resource access combines role and grants. Admin always has full access. Editors can create resources and receive revocable Edit grants; viewers can only read assigned resources, even with an Edit grant. Explicit grants override the all-scope default. No data-source or notification ACL exists. Saving revokes the target user sessions.',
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
    'Password accepted but no session is issued yet. Submit challengeToken and a current authenticator/recovery code to /api/observe/auth/mfa/verify within 300 seconds. The challenge is one-use and retains rememberMe.',
  SessionRevokeInput:
    'Supply id to revoke one of your sessions, or omit it to revoke all of your sessions. Revoking the current/all sessions also clears cookies.',
  ApiError:
    'Sanitized H3 error payload. Validation details may appear in data.message. statusMessage/message may be generalized for server errors. Do not depend on stack traces or debug-only fields.',
  Health:
    'Database and automatic migration readiness only; does not test InfluxDB or SMTP connectivity.',
  TimeZone:
    'Configured IANA display time zone from OBSERVE_TIMEZONE, default UTC. All API timestamps and query boundaries remain absolute UTC instants.'
}

export function buildSchemas() {
  const registry = z.registry<{ id: string }>()

  for (const [id, schema] of Object.entries(schemas)) {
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
  exported.AlertRuleInput!.allOf = [
    noData,
    {
      if: {
        required: ['smtpAccountId'],
        properties: { smtpAccountId: { type: 'string' } }
      },
      then: {
        required: ['emailRecipients'],
        properties: { emailRecipients: { minItems: 1 } }
      }
    },
    {
      if: {
        required: ['emailRecipients'],
        properties: { emailRecipients: { minItems: 1 } }
      },
      then: {
        required: ['smtpAccountId'],
        properties: { smtpAccountId: { type: 'string' } }
      }
    }
  ]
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
