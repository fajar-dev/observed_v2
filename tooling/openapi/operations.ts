export type OperationDefinition = {
  method: 'get' | 'post' | 'put' | 'delete'
  path: string
  id: string
  tag: string
  summary: string
  access: string
  response: string
  input?: string
  description: string
  errors?: number[]
  public?: boolean
}

const api = '/api/observe'
const signedIn = 'Any signed-in user.'
const admin = 'Administrator only.'
const create = 'Administrator or Editor. Existing resource grants are not required for creation.'
const viewDashboard = 'Administrator, or a user with View/Edit access to this dashboard.'
const editDashboard = 'Administrator, or an Editor with Edit access to this dashboard.'
const viewAlert = 'Administrator, or a user with View/Edit access to this alert.'
const editAlert = 'Administrator, or an Editor with Edit access to this alert.'

function op(
  method: OperationDefinition['method'],
  path: string,
  id: string,
  tag: string,
  summary: string,
  access: string,
  response: string,
  input: string | undefined,
  description: string,
  errors: number[] = [],
  isPublic = false
): OperationDefinition {
  return {
    method,
    path: path.startsWith('/api/') ? path : api + path,
    id,
    tag,
    summary,
    access,
    response,
    input,
    description,
    errors,
    public: isPublic
  }
}

/** Each entry describes an actual handler; the checker rejects missing or extra operations. */
export const operations: OperationDefinition[] = [
  op(
    'get',
    '/api/health',
    'getHealth',
    'Health',
    'Check application readiness',
    'Public.',
    'Health',
    undefined,
    'Checks PostgreSQL connectivity and completed schema initialization. Returns 503 when unavailable, including during startup. Does not query InfluxDB or SMTP.',
    [503],
    true
  ),
  op(
    'get',
    '/auth/config',
    'getAuthConfiguration',
    'Authentication',
    'Read sign-in configuration',
    'Public.',
    'AuthConfiguration',
    undefined,
    'Reports whether first-administrator setup is still available and which OAuth providers are enabled. Does not expose client secrets.',
    [],
    true
  ),
  op(
    'get',
    '/auth/time-zone',
    'getTimeZone',
    'Health',
    'Read the display time zone',
    'Public.',
    'TimeZone',
    undefined,
    'Returns the validated IANA display zone, default UTC. This does not change UTC API instants.',
    [],
    true
  ),
  op(
    'get',
    '/auth/session',
    'getSessionBootstrap',
    'Authentication',
    'Inspect the current browser session',
    'Public; an access cookie or Bearer token is optional.',
    'SessionBootstrap',
    undefined,
    'Returns user:null for missing/expired credentials. canRefresh only reports the presence of a refresh cookie, not its validity. Non-authentication errors still fail. A valid access token returns the authenticated user.',
    [],
    true
  ),
  op(
    'post',
    '/auth/setup',
    'setupAdministrator',
    'Authentication',
    'Create the first administrator',
    'Public, only before setup is complete.',
    'AuthCredentials',
    'SetupInput',
    'One-time atomic setup. Returns 409 after initial setup; it cannot be repeated by deleting a browser cookie. Issues session cookies and a ten-minute access token. Setup is limited to five attempts per IP per fifteen-minute window.',
    [409, 429],
    true
  ),
  op(
    'post',
    '/auth/sign-in',
    'signIn',
    'Authentication',
    'Sign in with email and password',
    'Public.',
    'SignInResult',
    'SignInInput',
    'Returns AuthCredentials and session cookies unless optional MFA is enabled. An MFA challenge must be completed before any session is issued. rememberMe=false creates browser-session cookies; true persists cookies, with refresh expiration supplied by the server. Access JWT lifetime is always 600 seconds. Limits: 60 attempts/IP and 10/email per fifteen minutes.',
    [401, 429],
    true
  ),
  op(
    'post',
    '/auth/refresh',
    'refreshSession',
    'Authentication',
    'Rotate the refresh token',
    'A valid observe_refresh HttpOnly cookie is required; Bearer authentication alone is insufficient.',
    'AuthCredentials',
    undefined,
    'No request body. Rotates the refresh cookie and issues a new access JWT. Refresh-token replay revokes the session family. Invalid refresh credentials clear session cookies and return 401. Send cookies with a private cookie jar in non-browser clients.',
    [401],
    true
  ),
  op(
    'post',
    '/auth/sign-out',
    'signOut',
    'Authentication',
    'Sign out',
    'Public; cookies and Bearer credentials are optional.',
    'Ok',
    undefined,
    'No request body. Revokes the provided refresh session and any valid access-token session, then clears access, refresh, and OAuth cookies. It is safe to call without an active session.',
    [],
    true
  ),
  op(
    'get',
    '/auth/me',
    'getCurrentUser',
    'Authentication',
    'Read the current user',
    signedIn,
    'AuthUser',
    undefined,
    'Returns your account and effective resource permissions. No password hashes or MFA secrets are exposed.'
  ),
  op(
    'put',
    '/auth/profile',
    'updateProfile',
    'Profile',
    'Update your profile or password',
    signedIn,
    'AuthUser',
    'ProfileInput',
    'Updates the current user only. Supplying password requires currentPassword, signs out all sessions, and clears cookies. Provider-only accounts need an administrator-assigned local password before using password-only security features. Profile password attempts are rate-limited.',
    [422, 429]
  ),
  op(
    'put',
    '/auth/notification-preferences',
    'updateNotificationPreferences',
    'Profile',
    'Set realtime alert pop-ups',
    signedIn,
    'AuthUser',
    'NotificationPreferencesInput',
    'Persists realtimeAlertToasts for the current user. False suppresses alert toast presentation only; inbox events, SSE, evaluation and email delivery continue.'
  ),
  op(
    'get',
    '/auth/sessions',
    'listOwnSessions',
    'Profile',
    'List your active sessions',
    signedIn,
    'AuthSession[]',
    undefined,
    'Returns a JSON array. current identifies the request session. No server-side page/limit parameters are supported.'
  ),
  op(
    'delete',
    '/auth/sessions',
    'revokeOwnSessions',
    'Profile',
    'Revoke your sessions',
    signedIn,
    'Ok',
    'SessionRevokeInput',
    'JSON body is required, including {} to revoke all of your sessions. With id, only that owned session is revoked. Clearing the current/all sessions also clears cookies.'
  ),
  op(
    'get',
    '/auth/providers',
    'listLinkedProviders',
    'OAuth',
    'List linked sign-in providers',
    signedIn,
    'Provider[]',
    undefined,
    'Returns provider identifiers linked to your account, not the enabled-provider configuration. There is no provider-unlink endpoint.'
  ),
  op(
    'get',
    '/auth/oauth/{provider}',
    'startOAuth',
    'OAuth',
    'Start provider sign-in or account linking',
    'Public for sign-in. link=1 requires a valid existing session.',
    'Redirect',
    undefined,
    'Browser navigation endpoint, not a JSON token endpoint. Redirects to enabled Google/Microsoft authorization. Sets encrypted observe_oauth state for ten minutes (HttpOnly, SameSite=Lax). link=1 explicitly links to the authenticated account. Callback origin follows forwarded host/protocol headers. Limit: 30 starts per IP per fifteen minutes.',
    [401, 404, 429],
    true
  ),
  op(
    'get',
    '/auth/oauth/{provider}/callback',
    'completeOAuth',
    'OAuth',
    'Complete provider sign-in or linking',
    'Public callback, with a valid pending observe_oauth cookie and provider response.',
    'Redirect',
    undefined,
    'The identity provider calls this endpoint with code/state (or an error). Validates PKCE/state/nonce and linking session. Successful sign-in issues cookies and redirects to /. Successful linking redirects to /profile?linked=1. Failures redirect to /sign-in?error=oauth or /profile?error=oauth; invalid provider returns 404. Local optional MFA does not gate provider sign-in.',
    [404],
    true
  ),
  op(
    'get',
    '/auth/mfa',
    'getMfaStatus',
    'MFA',
    'Read your authenticator status',
    signedIn,
    'MfaStatus',
    undefined,
    'MFA is optional and applies only to local email/password sign-in. Does not expose secrets or recovery hashes.'
  ),
  op(
    'post',
    '/auth/mfa/enroll',
    'enrollMfa',
    'MFA',
    'Begin authenticator enrollment',
    signedIn,
    'MfaEnrollment',
    'MfaPasswordInput',
    'Verifies the current local password and creates/replaces a pending ten-minute enrollment. Returns the key, otpauth URI and PNG QR data URL only to the owner. Not enabled until confirm succeeds. An already-enabled authenticator returns 409.',
    [409, 429]
  ),
  op(
    'post',
    '/auth/mfa/confirm',
    'confirmMfa',
    'MFA',
    'Activate the pending authenticator',
    signedIn,
    'RecoveryCodes',
    'MfaConfirmInput',
    'Submit a fresh six-digit TOTP. Activates pending enrollment and returns ten one-use recovery codes once. Revokes other sessions and challenges, retaining the current session. Expired enrollment returns 409; invalid/replayed code returns 401.',
    [401, 409, 429]
  ),
  op(
    'post',
    '/auth/mfa/disable',
    'disableMfa',
    'MFA',
    'Disable your authenticator',
    signedIn,
    'RecoveryCodes',
    'MfaManageInput',
    'Requires current password and an unused authenticator/recovery code. Clears enrollment and recovery codes, invalidates challenges and revokes other sessions. Returns recoveryCodes:[].',
    [401, 429]
  ),
  op(
    'post',
    '/auth/mfa/recovery-codes',
    'regenerateRecoveryCodes',
    'MFA',
    'Replace your recovery codes',
    signedIn,
    'RecoveryCodes',
    'MfaManageInput',
    'Requires current password and fresh proof. Returns ten new one-use codes once and invalidates all previous codes, other sessions and pending challenges.',
    [401, 429]
  ),
  op(
    'post',
    '/auth/mfa/verify',
    'verifyMfaSignIn',
    'MFA',
    'Complete a password sign-in challenge',
    'Public, with the one-use pending password challenge.',
    'AuthCredentials',
    'MfaVerifyInput',
    'Use a fresh six-digit TOTP or an unused recovery code. Challenge is valid for five minutes and retains rememberMe. Successful verification consumes it and issues session cookies. Expired, replayed, invalid or account-revision-mismatched challenges return 401. Attempts are rate-limited.',
    [401, 429],
    true
  ),
  op(
    'get',
    '/users',
    'listUsers',
    'Users',
    'List users',
    admin,
    'AuthUser[]',
    undefined,
    'Returns account metadata including mfaEnabled, without credential hashes. No server-side pagination parameters.'
  ),
  op(
    'post',
    '/users',
    'createUser',
    'Users',
    'Create a local user',
    admin,
    'AuthUser',
    'UserInput',
    'A password is required for a new local account. New non-administrators have no access to existing dashboards/alerts until grants are assigned; Editors can create their own resources.',
    [409]
  ),
  op(
    'put',
    '/users/{id}',
    'updateUser',
    'Users',
    'Update a user',
    admin,
    'AuthUser',
    'UserInput',
    'Full account input. Omit password to preserve it. Role/enabled/password changes revoke affected sessions. Cannot disable/demote the last enabled administrator; self-edit protections apply.',
    [409]
  ),
  op(
    'delete',
    '/users/{id}',
    'deleteUser',
    'Users',
    'Remove a user',
    admin,
    'Ok',
    undefined,
    'Removes the user and dependent authentication records. Self-removal and last-administrator protections apply.',
    [409]
  ),
  op(
    'get',
    '/users/{id}/permissions',
    'getUserPermissions',
    'Permissions',
    'Read resource permissions',
    admin,
    'UserPermissions',
    undefined,
    'Reads the target user dashboard/alert grants. Administrators always have effective full access.'
  ),
  op(
    'put',
    '/users/{id}/permissions',
    'replaceUserPermissions',
    'Permissions',
    'Replace resource permissions',
    admin,
    'UserPermissions',
    'UserPermissions',
    'Replaces both dashboard and alert grants, validates selected resource IDs, and revokes all target sessions. Permissions for data sources/notifications are not configurable. Notifications automatically follow permitted alert rules.'
  ),
  op(
    'get',
    '/data-sources',
    'listDataSources',
    'Data sources',
    'List InfluxDB sources',
    signedIn,
    'DataSource[]',
    undefined,
    'All signed-in roles can list/query all sources without source grants. Returns metadata and hasSecret only; never secret/ciphertext.'
  ),
  op(
    'post',
    '/data-sources',
    'createDataSource',
    'Data sources',
    'Add an InfluxDB source',
    admin,
    'DataSource',
    'DataSourceInput',
    'Encrypts credentials. A successful save does not imply a tested connection; call test separately.',
    [409]
  ),
  op(
    'put',
    '/data-sources/{id}',
    'updateDataSource',
    'Data sources',
    'Update an InfluxDB source',
    admin,
    'DataSource',
    'DataSourceInput',
    'Omit secret to preserve the saved credential. Empty secret explicitly clears it. Returns sanitized metadata.',
    [409]
  ),
  op(
    'delete',
    '/data-sources/{id}',
    'deleteDataSource',
    'Data sources',
    'Remove an InfluxDB source',
    admin,
    'Empty',
    undefined,
    'Returns 204 with no body. A source referenced by dashboards or alerts cannot be removed.',
    [409]
  ),
  op(
    'post',
    '/data-sources/{id}/test',
    'testDataSource',
    'Data sources',
    'Test a saved InfluxDB connection',
    admin,
    'SourceTest',
    undefined,
    'No body. Executes a small read-only query with saved credentials. duration is milliseconds; upstream error/timeout is reported as an error, not successful connectivity.',
    [502, 504]
  ),
  op(
    'post',
    '/queries',
    'queryInfluxDb',
    'Queries',
    'Run an InfluxDB query',
    signedIn,
    'QueryResponse',
    'QueryInput',
    'All signed-in users may query every configured source. Flux and InfluxQL use the source language; callers do not override it here. Supports dashboard variable interpolation and time macros. Default result cap is 50,000 rows, configurable up to 250,000. rowLimit reports the active cap; truncated results are partial. Upstream credentials should be read-only.',
    [502, 504]
  ),
  op(
    'post',
    '/variables/resolve',
    'resolveVariables',
    'Queries',
    'Resolve dashboard variables',
    signedIn,
    'VariableResolution',
    'VariableResolutionInput',
    'Resolves custom, constant, textbox, interval, source and query variables in dependency order. Returns selections, resolved definitions, values and per-variable errors; partial variable failures may still return 200. Every source is queryable by signed-in users.',
    [502, 504]
  ),
  op(
    'get',
    '/smtp-accounts',
    'listSmtpAccounts',
    'Email accounts',
    'List SMTP connection settings',
    admin,
    'SmtpAccount[]',
    undefined,
    'Returns sanitized settings with hasPassword; never a saved password/ciphertext.'
  ),
  op(
    'post',
    '/smtp-accounts',
    'createSmtpAccount',
    'Email accounts',
    'Add an SMTP account',
    admin,
    'SmtpAccount',
    'SmtpAccountInput',
    'A username requires a password. Stores encrypted credentials without sending a message or testing connectivity.',
    [409]
  ),
  op(
    'put',
    '/smtp-accounts/{id}',
    'updateSmtpAccount',
    'Email accounts',
    'Update an SMTP account',
    admin,
    'SmtpAccount',
    'SmtpAccountInput',
    'Omit password to keep it. Empty username clears stored authentication. Password cannot be an empty string; there is no clear-password field.',
    [409]
  ),
  op(
    'delete',
    '/smtp-accounts/{id}',
    'deleteSmtpAccount',
    'Email accounts',
    'Remove an SMTP account',
    admin,
    'Empty',
    undefined,
    'Returns 204 with no body. Accounts referenced by alert rules cannot be deleted.',
    [409]
  ),
  op(
    'post',
    '/smtp-accounts/{id}/test',
    'testSmtpAccount',
    'Email accounts',
    'Verify SMTP connectivity',
    admin,
    'SmtpTest',
    undefined,
    'No body. Verifies saved host/TLS/authentication settings without sending email. No public send-test-email endpoint exists.',
    [502, 504]
  ),
  op(
    'get',
    '/smtp-accounts/options',
    'listSmtpAccountOptions',
    'Email accounts',
    'List selectable email senders',
    signedIn,
    'SmtpAccountOption[]',
    undefined,
    'Returns IDs/names only. Admins and Editors who can create alert rules can see all sender options; other users see accounts referenced by alerts they can view.'
  ),
  op(
    'get',
    '/dashboard-folders',
    'listDashboardFolders',
    'Dashboard folders',
    'List accessible folders',
    signedIn,
    'Folder[]',
    undefined,
    'Administrators see every folder. Other roles see folders referenced by their accessible dashboards or alerts.'
  ),
  op(
    'post',
    '/dashboard-folders',
    'createDashboardFolder',
    'Dashboard folders',
    'Create a folder',
    admin,
    'Folder',
    'FolderInput',
    'Folder administration is administrator-only, even though Editors can create dashboards. Names are normalized for uniqueness.',
    [409]
  ),
  op(
    'delete',
    '/dashboard-folders/{id}',
    'deleteDashboardFolder',
    'Dashboard folders',
    'Remove a folder',
    admin,
    'Empty',
    undefined,
    'Returns 204. Move dashboards and alerts out of the folder first.',
    [409]
  ),
  op(
    'get',
    '/dashboards',
    'listDashboards',
    'Dashboards',
    'List permitted dashboards',
    signedIn,
    'Dashboard[]',
    undefined,
    'Permission-filtered JSON array. There is no server-side page/limit/search contract; list pagination/filtering belongs to the client.'
  ),
  op(
    'post',
    '/dashboards',
    'createDashboard',
    'Dashboards',
    'Create a dashboard',
    create,
    'Dashboard',
    'DashboardInput',
    'Creates revision 1 and atomically grants the creator Edit access. Source and variable mappings are validated. Creating does not execute panel queries.'
  ),
  op(
    'get',
    '/dashboards/{id}',
    'getDashboard',
    'Dashboards',
    'Read a dashboard',
    viewDashboard,
    'Dashboard',
    undefined,
    'Returns the saved definition with current revision, creator and updatedAt. The API does not render panels or export PNG/SVG; snapshots are browser-side features.'
  ),
  op(
    'put',
    '/dashboards/{id}',
    'updateDashboard',
    'Dashboards',
    'Save a dashboard revision',
    editDashboard,
    'Dashboard',
    'DashboardInput',
    'Send the full definition and current revision. Concurrent revision mismatch returns 409 instead of overwriting edits. A successful update stores the previous definition as a version and increments revision.',
    [409]
  ),
  op(
    'delete',
    '/dashboards/{id}',
    'deleteDashboard',
    'Dashboards',
    'Remove a dashboard',
    'Administrator, or its creator with current Edit access (and an Editor role).',
    'Empty',
    undefined,
    'Returns 204 with no body. Cleans up dependent dashboard relations.'
  ),
  op(
    'get',
    '/dashboards/{id}/versions',
    'listDashboardVersions',
    'Dashboards',
    'List saved dashboard versions',
    viewDashboard,
    'DashboardVersion[]',
    undefined,
    'Returns at most 100 previous snapshots, newest first. No page/limit arguments. To apply an old snapshot, read it and submit its definition with the current revision to PUT the dashboard.'
  ),
  op(
    'post',
    '/dashboards/{id}/diagnostics',
    'diagnoseSavedDashboard',
    'Dashboard imports',
    'Check saved panel and variable queries',
    viewDashboard,
    'DashboardDiagnostic',
    undefined,
    'No body. Executes saved variable/panel queries and returns per-panel statuses. Can return 200 with error/empty/unconfigured panel diagnostics; does not send notifications or save a revision.',
    [502, 504]
  ),
  op(
    'post',
    '/dashboards/{id}/restore-import',
    'restoreDashboardImport',
    'Dashboard imports',
    'Repair an imported dashboard',
    editDashboard,
    'Dashboard',
    'RestoreImportInput',
    'Requires retained importMetadata.sourceDocument. Re-imports/maps sources, restores options if requested, and saves a revision. This is a write operation; it is not a historical-version read.',
    [409]
  ),
  op(
    'post',
    '/dashboard-imports/preview',
    'previewDashboardImport',
    'Dashboard imports',
    'Convert and map dashboard JSON',
    create,
    'ImportPreview',
    'ImportInput',
    'Accepts parsed JSON. Returns an unsaved native definition plus warnings. Does not run queries or create a dashboard. Foreign/missing source IDs must be mapped to local sources on panels and variables before saving. Unsupported Grafana features produce warnings; Grafana ID import is not supported.'
  ),
  op(
    'post',
    '/dashboard-imports/check',
    'checkDashboardImport',
    'Dashboard imports',
    'Validate sources and preview imported queries',
    create,
    'DashboardDiagnostic',
    'DashboardInput',
    'Checks a native draft with configured sources, resolves variables and runs panel queries. Unlike preview, this contacts InfluxDB. Returns diagnostics without saving or notifying.',
    [502, 504]
  ),
  op(
    'get',
    '/alert-rules',
    'listAlertRules',
    'Alert rules',
    'List permitted alert rules',
    signedIn,
    'AlertRule[]',
    undefined,
    'Permission-filtered JSON array with evaluation state/history when available. No server-side page/limit/filter parameters.'
  ),
  op(
    'post',
    '/alert-rules',
    'createAlertRule',
    'Alert rules',
    'Create an alert rule',
    create,
    'AlertRule',
    'AlertRuleInput',
    'Creates the rule and a creator Edit grant atomically. In-app delivery is automatic for users with alert access. enabled=true allows scheduler evaluation and real configured email delivery; use enabled=false for draft-only tests.'
  ),
  op(
    'get',
    '/alert-rules/{id}',
    'getAlertRule',
    'Alert rules',
    'Read an alert rule',
    viewAlert,
    'AlertRule',
    undefined,
    'Returns saved configuration and available evaluation state/history. Contains email recipients, but never SMTP passwords.'
  ),
  op(
    'put',
    '/alert-rules/{id}',
    'updateAlertRule',
    'Alert rules',
    'Update an alert rule',
    editAlert,
    'AlertRule',
    'AlertRuleInput',
    'Full replacement of rule settings. Changing the query/condition resets active state. Evaluation locking can return 409. Disabling scheduled evaluation is per rule; there is no global scheduler-disable flag.',
    [409]
  ),
  op(
    'delete',
    '/alert-rules/{id}',
    'deleteAlertRule',
    'Alert rules',
    'Remove an alert rule',
    'Administrator, or its creator with current Edit access (and an Editor role).',
    'Empty',
    undefined,
    'Removes the rule under its evaluation lock and returns 204. An ongoing evaluation can cause 409.',
    [409]
  ),
  op(
    'post',
    '/alert-rules/preview',
    'previewAlertRule',
    'Alert rules',
    'Preview a condition without notifying',
    create,
    'AlertPreview',
    'AlertPreviewInput',
    'Runs the selected source query and reduces/evaluates a draft. Returns queryResult and evaluation. Never saves, sends email, or creates in-app firing/recovery events. Query failures may throw or appear as error state, depending on the failure.',
    [502, 504]
  ),
  op(
    'post',
    '/alert-rules/{id}/evaluate',
    'evaluateAlertRule',
    'Alert rules',
    'Evaluate a saved alert rule now',
    editAlert,
    'AlertEvaluation',
    undefined,
    'No body. This is a REAL evaluation, not preview. Enabled/unmuted rules may deliver email and in-app firing/recovery events when conditions transition. Respects pending duration, no-data semantics, per-recipient delivery and evaluation locking. Paused/muted rules can be evaluated without notification delivery.',
    [409, 502, 504]
  ),
  op(
    'get',
    '/notifications',
    'getNotifications',
    'Notifications',
    'Read inbox updates or older history',
    signedIn,
    'NotificationReadResult',
    undefined,
    'Notifications follow alert access without a separate ACL. Default mode returns up to 50 latest visible items, unread count, cursor and events. after replays at most 100 events; omission suppresses replay. history=true selects a newest-first page of 25 items, with optional before. history cannot be combined with after; before requires history=true. Unknown page/limit parameters do not change limits.'
  ),
  op(
    'post',
    '/notifications/read',
    'markNotificationsRead',
    'Notifications',
    'Mark your notifications read',
    signedIn,
    'Saved',
    'NotificationReadInput',
    'Use id for one visible notification or through to mark visible events through a bigint string cursor. Read state is per user; other users are unaffected.'
  ),
  op(
    'get',
    '/notifications/stream',
    'streamNotifications',
    'Notifications',
    'Stream realtime notification updates',
    signedIn,
    'EventStream',
    undefined,
    'Long-lived text/event-stream. Sends event: notifications followed by JSON NotificationUpdate and a blank line; unchanged snapshots use : heartbeat comments. Polls about every two seconds and rechecks authentication/access. Cursor is in JSON, not an SSE id: header; reconnect with ?after=cursor (Last-Event-ID alone is not supported). No initial after means no replayed historical toasts. Disconnect, expired credentials or revoked access closes the stream. Swagger UI is not a full SSE consumer; use curl -N or a fetch/EventSource client. EventSource cannot set a Bearer header, so use cookies or fetch streaming.'
  )
]
