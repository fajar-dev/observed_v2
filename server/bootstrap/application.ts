import { ApiKeyService } from '~~/server/features/auth/application/api-key.service'
import { HashedApiKeyVerifier } from '~~/server/features/auth/infrastructure/api-key-verifier'
import { QueryPresentationService } from '~~/server/features/queries/application/query-presentation.service'
import { DiskQueryResultStore } from '~~/server/features/queries/infrastructure/disk-query-result-store'
import { QueryStreamCache } from '~~/server/features/queries/application/query-stream-cache'
import { DisplayQueryCoordinator } from '~~/server/features/queries/application/display-query-coordinator'
import { ActivityCapture } from '~~/server/features/activity/infrastructure/activity-capture'
import { ActivityService } from '~~/server/features/activity/application/activity.service'
import { PostgresActivityRepository } from '~~/server/features/activity/infrastructure/activity.repository'
import { CatalogService } from '~~/server/features/catalog/application/catalog.service'
import { PostgresCatalogRepository } from '~~/server/features/catalog/infrastructure/catalog.repository'
import { sql } from 'drizzle-orm'
import { HttpAccessPolicy } from '~~/server/http/access-policy'
import { getApplicationLogger } from './logging'
import { FederationService } from '~~/server/features/auth-providers/application/federation.service'
import { AuthProviderService } from '~~/server/features/auth-providers/application/auth-provider.service'
import { PostgresAuthProviderRepository } from '~~/server/features/auth-providers/infrastructure/auth-provider.repository'
import { PostgresExpiringAuthStore } from '~~/server/features/auth-providers/infrastructure/expiring-auth-store'
import { OidcIdentityGateway } from '~~/server/features/auth-providers/infrastructure/oidc-identity.gateway'
import { SamlIdentityGateway } from '~~/server/features/auth-providers/infrastructure/saml-identity.gateway'
import { MfaService } from '~~/server/features/auth/application/mfa.service'
import { PostgresMfaRepository } from '~~/server/features/auth/infrastructure/mfa.repository'
import { TotpAuthenticator } from '~~/server/features/auth/infrastructure/totp-authenticator'
import { HealthService } from '~~/server/features/health/application/health.service'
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
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { SystemClock } from '~~/server/platform/time/system-clock'
import { TelegramGateway } from '~~/server/features/alert-hooks/infrastructure/telegram-gateway'
import { SmtpGateway } from '~~/server/features/alert-hooks/infrastructure/smtp-gateway'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { InfluxClient } from '~~/server/features/queries/infrastructure/influx-client'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { DashboardService } from '~~/server/features/dashboards/application/dashboard.service'
import { AlertService } from '~~/server/features/alerts/application/alert.service'
import { AlertHookService } from '~~/server/features/alert-hooks/application/alert-hook.service'

export function createApplication(configuration: ApplicationConfiguration) {
  const logger = getApplicationLogger(configuration.environment)
  const database = new PostgresDatabase(configuration.databaseUrl, undefined, logger)
  const health = new HealthService(() => database.read(db => db.execute(sql`select 1`)))
  const activityCapture = new ActivityCapture()
  const repository = createResourceRepository(database, activityCapture)
  const clock = new SystemClock()
  const vault = new CredentialVault(configuration.secretKey)
  const dataSources = new DataSourceService(
    repository,
    vault,
    new InfluxClient(undefined, configuration.queryLimits),
    logger,
    new DisplayQueryCoordinator(),
    new QueryStreamCache()
  )
  const alertHooks = new AlertHookService(
    repository,
    vault,
    new SmtpGateway(),
    new TelegramGateway()
  )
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
    alertHooks,
    clock,
    configuration.timeZone,
    logger
  )
  const authenticationRepository = createAuthenticationRepository(database, activityCapture)
  const passwords = new ScryptPasswordHasher()
  const mfa = new MfaService(
    new PostgresMfaRepository(database, activityCapture),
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
    mfa
  )
  const authProviders = new AuthProviderService(
    new PostgresAuthProviderRepository(database, activityCapture),
    vault,
    clock,
    configuration.publicUrl
  )
  const authStore = new PostgresExpiringAuthStore(database)
  const saml = new SamlIdentityGateway(authStore)
  const federation = new FederationService(
    auth,
    authProviders,
    new OidcIdentityGateway(),
    saml,
    authStore,
    vault,
    clock
  )

  return {
    queryPresentation: new QueryPresentationService(
      new DiskQueryResultStore(),
      (input, signal, context) => dataSources.streamForDisplay(input, signal, context),
      Date.now,
      input => dataSources.getRollingPolicy(input)
    ),
    apiKey: new ApiKeyService(
      new HashedApiKeyVerifier(configuration.apiKey),
      authenticationRepository
    ),
    activityCapture,
    activity: new ActivityService(new PostgresActivityRepository(database), () => clock.now()),
    catalog: new CatalogService(new PostgresCatalogRepository(database)),
    company: configuration.company,
    database,
    health,
    dataSources,
    alertHooks,
    dashboards,
    alerts,
    notifications,
    httpAccess: new HttpAccessPolicy(),
    auth,
    mfa,
    authProviders,
    saml,
    federation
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
  await application?.queryPresentation.close()
  await application?.database.close()
  application = undefined
}
