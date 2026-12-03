import type { PostgresDatabase } from '~~/server/platform/database/database'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import { ApplicationError } from '~~/server/domain/application-error'

export class PostgresAttemptRepository implements Pick<
  AuthenticationRepository,
  'resetThrottle' | 'throttle'
> {
  constructor(private readonly database: PostgresDatabase) {}

  async resetThrottle(key: string) {
    await this.database.query('DELETE FROM observe.auth_throttles WHERE key=$1', [key])
  }

  async throttle(key: string, limit: number) {
    const { rows } = await this.database.query(
      'INSERT INTO observe.auth_throttles(key,attempts,resets_at) VALUES($1,1,now()+interval \'15 minutes\') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN auth_throttles.resets_at<now() THEN 1 ELSE auth_throttles.attempts+1 END,resets_at=CASE WHEN auth_throttles.resets_at<now() THEN now()+interval \'15 minutes\' ELSE auth_throttles.resets_at END RETURNING attempts',
      [key]
    )

    if (rows[0]!.attempts > limit) {
      throw new ApplicationError({
        statusCode: 429,
        statusMessage: 'Too many attempts. Try again in 15 minutes.'
      })
    }
  }
}
