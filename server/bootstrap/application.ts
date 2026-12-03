import { HttpPermissionPolicy } from '~~/server/http/permission-policy'
import { getApplicationLogger } from './logging'
import { OAuthService } from '~~/server/features/auth/application/oauth.service'
import { MfaService } from '~~/server/features/auth/application/mfa.service'
import { PostgresMfaRepository } from '~~/server/features/auth/infrastructure/mfa.repository'
import { TotpAuthenticator } from '~~/server/features/auth/infrastructure/totp-authenticator'
import { HealthService } from '~~/server/features/health/application/health.service'
import { PermissionService } from '~~/server/features/permissions/application/permission.service'
import { PostgresPermissionRepository } from '~~/server/features/permissions/infrastructure/permission.repository'
import { NotificationService } from '~~/server/features/notifications/application/notification.service'
import { PostgresNotificationRepository } from '~~/server/features/notifications/infrastructure/notification.repository'
import { readApplicationConfiguration } from './configuration'
import type { ApplicationConfiguration } from './configuration'
import { DashboardDiagnostics } from '~~/server/features/dashboards/application/dashboard-diagnostics'
import { VariableResolver } from '~~/server/features/queries/application/variable-resolver'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { AuthService } from '~~/server/features/auth/application/auth.service'
import { createAuthenticationRepository } from '~~/server/bootstrap/authentication'
import { ScryptPasswordHasher } from '~~/server/features/auth/infrastructure/scrypt-password-hasher'
import { JwtAccessTokens } from '~~/server/features/auth/infrastructure/jwt-access-tokens'
import { OidcProviders } from '~~/server/features/auth/infrastructure/oidc-providers'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { SystemClock } from '~~/server/platform/time/system-clock'
import { SmtpGateway } from '~~/server/features/smtp-accounts/infrastructure/smtp-gateway'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { InfluxClient } from '~~/server/features/queries/infrastructure/influx-client'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { DashboardService } from '~~/server/features/dashboards/application/dashboard.service'
import { AlertService } from '~~/server/features/alerts/application/alert.service'
import { SmtpAccountService } from '~~/server/features/smtp-accounts/application/smtp-account.service'

export function createApplication(configuration: ApplicationConfiguration) {
  const logger = getApplicationLogger(configuration.environment)
  const database = new PostgresDatabase(configuration.databaseUrl, undefined, logger)
  const health = new HealthService(() => database.query('SELECT 1'))
  const repository = createResourceRepository(database)
  const clock = new SystemClock()
  const vault = new CredentialVault(configuration.secretKey)
  const dataSources = new DataSourceService(
    repository,
    vault,
    new InfluxClient(undefined, configuration.queryLimits),
    logger
  )
  const smtpAccounts = new SmtpAccountService(repository, vault, new SmtpGateway())
  const variables = new VariableResolver(
    input => dataSources.query(input),
    () => dataSources.listSources()
  )
  const diagnostics = new DashboardDiagnostics(
    input => dataSources.query(input),
    input => variables.resolve(input)
  )
  const dashboards = new DashboardService(
    repository,
    dataSources,
    new DashboardJsonImporter(),
    variables,
    diagnostics
  )
  const notifications = new NotificationService(new PostgresNotificationRepository(database))
  const alerts = new AlertService(
    repository,
    dataSources,
    smtpAccounts,
    clock,
    configuration.timeZone,
    logger
  )
  const permissions = new PermissionService(new PostgresPermissionRepository(database), repository)
  const authenticationRepository = createAuthenticationRepository(database)
  const passwords = new ScryptPasswordHasher()
  const mfa = new MfaService(
    new PostgresMfaRepository(database),
    authenticationRepository,
    passwords,
    vault,
    new TotpAuthenticator(),
    clock
  )
  const auth = new AuthService(
    authenticationRepository,
    passwords,
    new JwtAccessTokens(configuration.secretKey),
    configuration.allowOAuthSignup,
    permissions,
    mfa
  )
  const oauth = new OAuthService(auth, new OidcProviders(configuration.environment), vault, clock)

  return {
    database,
    health,
    dataSources,
    smtpAccounts,
    dashboards,
    alerts,
    notifications,
    permissions,
    httpPermissions: new HttpPermissionPolicy(permissions),
    auth,
    mfa,
    oauth
  }
}

export type Application = ReturnType<typeof createApplication>
let application: Application | undefined
export function getApplication(): Application {
  if (application) {
    return application
  }

  return (application = createApplication(readApplicationConfiguration()))
}

export async function closeApplication() {
  await application?.database.close()
  application = undefined
}
