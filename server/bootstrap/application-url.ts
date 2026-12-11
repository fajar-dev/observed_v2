import { ApplicationError } from '~~/server/domain/application-error'

export function readApplicationUrl(environment: NodeJS.ProcessEnv) {
  try {
    const url = new URL(environment.APP_URL?.trim() || 'http://localhost:3000')

    if (
      (url.protocol !== 'https:'
        && !(
          url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
        ))
        || url.username
        || url.password
        || url.pathname !== '/'
        || url.search
        || url.hash
    ) {
      throw new Error('Invalid origin')
    }

    return url.origin
  } catch {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage:
        'Set APP_URL to the public HTTPS application origin (HTTP is allowed only on localhost)'
    })
  }
}
