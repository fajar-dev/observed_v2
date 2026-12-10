const adapterPackages = [
  'ofetch',
  'undici',
  'axios',
  'h3',
  'pg',
  'drizzle-orm',
  'nodemailer',
  'openid-client',
  'otpauth',
  'qrcode',
  'vue',
  'vue-router',
  'nuxt',
  '#app',
  '#imports',
  'fs',
  'http',
  'https',
  'net',
  'tls',
  'child_process',
  'worker_threads',
  'node:fs',
  'node:http',
  'node:https',
  'node:net',
  'node:tls',
  'node:child_process',
  'node:worker_threads'
]

export function protectedLayer(file) {
  return (
    file.startsWith('shared/')
    || file.startsWith('server/domain/')
    || /^server\/features\/[^/]+\/domain\//.test(file)
    || /^app\/features\/[^/]+\/domain\//.test(file)
    || file.includes('/application/')
  )
}

/** Apply the same boundary policy to runtime, dynamic and type-only imports. */
export function dependencyIssues(file, specifier) {
  const issues = []

  if (file.startsWith('app/') && specifier.includes('server/')) {
    issues.push('frontend imports backend')
  }

  if (file.startsWith('shared/') && /(?:server|app)\//.test(specifier)) {
    issues.push('shared contract imports an application layer')
  }

  const adapter = adapterPackages.some(
    name => specifier === name || specifier.startsWith(name + '/')
  )

  if (adapter && protectedLayer(file)) {
    issues.push('domain/application imports framework or adapter package ' + specifier)
  }

  if (
    file.includes('/application/')
    && /\/(?:infrastructure|platform|bootstrap|http|api)\//.test(specifier)
  ) {
    issues.push('application imports an outer layer')
  }

  if (
    (file.startsWith('server/domain/') || /^server\/features\/[^/]+\/domain\//.test(file))
    && /\/(?:application|infrastructure|platform|bootstrap|http|api)\//.test(specifier)
  ) {
    issues.push('server domain imports an outer layer')
  }

  if (
    file.startsWith('app/features/')
    && file.includes('/domain/')
    && /\/(?:components|composables|views)\//.test(specifier)
  ) {
    issues.push('frontend domain imports presentation')
  }

  if (/^server\/(api|routes)\//.test(file) && /\/(?:infrastructure|platform)\//.test(specifier)) {
    issues.push('HTTP controller imports an adapter')
  }

  return issues
}
