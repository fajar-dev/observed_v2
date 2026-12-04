import { PostgresDatabase } from '../../server/platform/database/database'

const connection = process.env.DATABASE_URL

if (!connection) {
  throw new Error('Configure DATABASE_URL before applying migrations')
}

const database = new PostgresDatabase(connection)

try {
  await database.ready()
  console.log('Database migrations applied.')
} catch {
  console.error('Database migration failed. Check configuration and schema compatibility.')
  process.exitCode = 1
} finally {
  await database.close()
}
