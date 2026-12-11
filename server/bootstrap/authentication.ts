import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import type { AuthenticationRepository } from '~~/server/features/auth/domain/authentication.ports'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresAccountRepository } from '~~/server/features/auth/infrastructure/account.repository'
import { PostgresSessionRepository } from '~~/server/features/auth/infrastructure/session.repository'
import { PostgresIdentityRepository } from '~~/server/features/auth/infrastructure/identity.repository'
import { PostgresAttemptRepository } from '~~/server/features/auth/infrastructure/attempt.repository'

export function createAuthenticationRepository(
  database: PostgresDatabase,
  activity?: ActivityMutationSink
): AuthenticationRepository {
  const account = new PostgresAccountRepository(database, activity)
  const session = new PostgresSessionRepository(database, activity)
  const identity = new PostgresIdentityRepository(database, activity)
  const attempt = new PostgresAttemptRepository(database)

  return {
    isSetupComplete: account.isSetupComplete.bind(account),
    findUser: account.findUser.bind(account),
    getUser: account.getUser.bind(account),
    saveUser: account.saveUser.bind(account),
    deleteUser: account.deleteUser.bind(account),
    updateProfile: account.updateProfile.bind(account),
    updateNotificationPreferences: account.updateNotificationPreferences.bind(account),
    createSession: session.createSession.bind(session),
    rotateSession: session.rotateSession.bind(session),
    sessionUser: session.sessionUser.bind(session),
    revokeSession: session.revokeSession.bind(session),
    revokeRefresh: session.revokeRefresh.bind(session),
    federatedUser: identity.federatedUser.bind(identity),
    linkedProviders: identity.linkedProviders.bind(identity),
    resetThrottle: attempt.resetThrottle.bind(attempt),
    throttle: attempt.throttle.bind(attempt)
  }
}
