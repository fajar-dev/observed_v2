import { createHash, X509Certificate, createPrivateKey } from 'node:crypto'
import type { AuthProviderInput, AuthProviderSettings } from '#shared/domain/auth-provider'
import { ApplicationError } from '~~/server/domain/application-error'

const fail = (message: string): never => {
  throw new ApplicationError({
    statusCode: 422,
    statusMessage: message
  })
}

export function validateProvider(input: AuthProviderInput, publicUrl: string) {
  const s = input.settings
  const url = (value: string, label: string, originOnly = false) => {
    let result: URL

    try {
      result = new URL(value)
    } catch {
      return fail('Enter a valid ' + label)
    }

    if (
      (result.protocol !== 'https:'
        && !(
          result.protocol === 'http:'
          && ['localhost', '127.0.0.1', '[::1]'].includes(result.hostname)
        ))
        || result.username
        || result.password
        || result.hash
        || result.search
        || (originOnly && result.pathname !== '/')
    ) {
      fail('Use HTTPS for ' + label + ' (HTTP is allowed only on localhost)')
    }

    return result
  }

  if (!input.enabled) {
    return
  }

  url(publicUrl, 'public application URL', true)

  if (input.kind === 'saml') {
    if (new URL(publicUrl).protocol !== 'https:') {
      fail('SAML requires an HTTPS public application URL')
    }

    url(s.entryPoint, 'SAML sign-in URL')

    if (!s.idpEntityId || !s.spEntityId || !s.idpCert.includes('-----BEGIN CERTIFICATE-----')) {
      fail('Enter the IdP entity ID, service provider entity ID and IdP signing certificate')
    }

    if (
      s.signRequests
      && (!s.privateKey || !s.signingCert.includes('-----BEGIN CERTIFICATE-----'))
    ) {
      fail('Signed SAML requests require a private key and signing certificate')
    }

    try {
      const certificates =
        s.idpCert.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []

      if (!certificates.length) {
        fail('Enter a valid IdP signing certificate')
      }

      for (const certificate of certificates) {
        new X509Certificate(certificate)
      }

      if (
        s.signRequests
        && !new X509Certificate(s.signingCert).checkPrivateKey(createPrivateKey(s.privateKey!))
      ) {
        fail('The signing certificate and private key do not match')
      }
    } catch {
      fail('Enter valid PEM certificates and a matching private key')
    }
  } else {
    if (!s.clientId || !s.clientSecret) {
      fail('Enter the client ID and client secret')
    }

    if (
      input.kind === 'microsoft'
      && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.tenantId)
    ) {
      fail('Enter a specific Microsoft tenant UUID')
    }

    if (input.kind === 'oidc') {
      url(s.issuer, 'OIDC issuer')
    }

    if (!s.scope.split(/\s+/).includes('openid')) {
      fail('OIDC scopes must include openid')
    }
  }
}

export function providerIdentityScope(kind: AuthProviderInput['kind'], s: AuthProviderSettings) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        kind,
        kind === 'google'
          ? 'https://accounts.google.com'
          : kind === 'microsoft'
            ? s.tenantId
            : kind === 'saml'
              ? s.idpEntityId
              : s.issuer,
        s.clientId,
        kind === 'saml' ? s.spEntityId : 'sub'
      ])
    )
    .digest('hex')
}

export function providerIssuer(kind: AuthProviderInput['kind'], s: AuthProviderSettings) {
  return kind === 'google'
    ? 'https://accounts.google.com'
    : kind === 'microsoft'
      ? `https://login.microsoftonline.com/${s.tenantId}/v2.0`
      : s.issuer
}
