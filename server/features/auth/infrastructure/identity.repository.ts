import type { PostgresDatabase } from '~~/server/platform/database/database'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import { randomUUID } from 'node:crypto'
import type { AuthProvider } from '#shared/domain/auth'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser, conflict } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresIdentityRepository implements Pick<
  AuthenticationRepository,
  'oauthUser' | 'linkedProviders'
> {
  constructor(private readonly database: PostgresDatabase) {}

  async oauthUser(
    provider: AuthProvider,
    subject: string,
    email: string,
    name: string,
    allowSignup: boolean,
    linkUserId?: string
  ) {
    return this.database.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:users\', 0))')
      const identity = await client.query<UserRow>(
        'SELECT u.* FROM observe.users u JOIN observe.auth_identities i ON i.user_id=u.id WHERE i.provider=$1 AND i.subject=$2',
        [provider, subject]
      )

      if (identity.rows[0]) {
        if (!identity.rows[0].enabled || (linkUserId && identity.rows[0].id !== linkUserId)) {
          throw conflict('Identity is unavailable')
        }

        return mapUser(identity.rows[0])
      }

      let user: UserRow | undefined

      if (linkUserId) {
        user = (
          await client.query<UserRow>('SELECT * FROM observe.users WHERE id=$1 AND enabled', [
            linkUserId
          ])
        ).rows[0]
      } else if (allowSignup) {
        if ((await client.query('SELECT 1 FROM observe.users WHERE email=$1', [email])).rowCount) {
          throw conflict(
            'Sign in to your existing account and link this provider from your profile'
          )
        }

        // Only local setup may create the first administrator.
        if (!(await client.query('SELECT 1 FROM observe.users LIMIT 1')).rowCount) {
          throw conflict('An administrator must complete initial setup first')
        }

        user = (
          await client.query<UserRow>(
            'INSERT INTO observe.users(id,email,name,role) VALUES($1,$2,$3,\'viewer\') RETURNING *',
            [randomUUID(), email, name]
          )
        ).rows[0]
      }

      if (!user) {
        throw new ApplicationError({
          statusCode: 403,
          statusMessage:
            'Ask an administrator for an account, then link your provider from your profile'
        })
      }

      await client.query(
        'INSERT INTO observe.auth_identities(provider,subject,user_id) VALUES($1,$2,$3)',
        [provider, subject, user.id]
      )

      return mapUser(user)
    })
  }

  async linkedProviders(userId: string) {
    const { rows } = await this.database.query(
      'SELECT provider FROM observe.auth_identities WHERE user_id=$1 ORDER BY provider',
      [userId]
    )

    return rows.map(row => row.provider as AuthProvider)
  }
}
