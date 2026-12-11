import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { SignedXml } from 'xml-crypto'

export function certificates() {
  const directory = mkdtempSync(join(tmpdir(), 'observed-saml-unit-'))

  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-keyout',
        join(directory, 'key.pem'),
        '-out',
        join(directory, 'cert.pem'),
        '-nodes',
        '-subj',
        '/CN=synthetic-saml.example.test',
        '-days',
        '1'
      ],
      { stdio: 'ignore' }
    )

    return {
      key: readFileSync(join(directory, 'key.pem'), 'utf8'),
      cert: readFileSync(join(directory, 'cert.pem'), 'utf8')
    }
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    })
  }
}

function sign(xml: string, element: string, credentials: ReturnType<typeof certificates>) {
  const signature = new SignedXml({
    privateKey: credentials.key,
    publicCert: credentials.cert,
    canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
    signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256'
  })
  signature.addReference({
    xpath: `//*[local-name(.)='${element}']`,
    transforms: [
      'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
      'http://www.w3.org/2001/10/xml-exc-c14n#'
    ],
    digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256'
  })
  signature.computeSignature(xml, {
    location: {
      reference: `//*[local-name(.)='${element}']/*[local-name(.)='Issuer']`,
      action: 'after'
    }
  })

  return signature.getSignedXml()
}

export function samlResponse(
  request: string,
  callback: string,
  credentials: ReturnType<typeof certificates>,
  patch: {
    recipient?: string
    audience?: string
    issuer?: string
    expired?: boolean
    assertionId?: string
  } = {}
) {
  const now = new Date(Date.now() - 1000).toISOString()
  const expiry = new Date(Date.now() + (patch.expired ? -600000 : 180000)).toISOString()
  const issuer = patch.issuer ?? 'https://identity.example.test/entity'
  const assertion = sign(
    `<saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${patch.assertionId ?? '_' + randomUUID()}" Version="2.0" IssueInstant="${now}"><saml:Issuer>${issuer}</saml:Issuer><saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:2.0:nameid-format:persistent">stable-sensor-engineer</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData InResponseTo="${request}" Recipient="${patch.recipient ?? callback}" NotOnOrAfter="${expiry}" /></saml:SubjectConfirmation></saml:Subject><saml:Conditions NotBefore="${now}" NotOnOrAfter="${expiry}"><saml:AudienceRestriction><saml:Audience>${patch.audience ?? 'https://observed.example.test/sp'}</saml:Audience></saml:AudienceRestriction></saml:Conditions><saml:AuthnStatement AuthnInstant="${now}" SessionIndex="synthetic-session"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement><saml:AttributeStatement><saml:Attribute Name="email"><saml:AttributeValue>engineer@example.test</saml:AttributeValue></saml:Attribute><saml:Attribute Name="name"><saml:AttributeValue>Engineer</saml:AttributeValue></saml:Attribute></saml:AttributeStatement></saml:Assertion>`,
    'Assertion',
    credentials
  )

  return Buffer.from(
    sign(
      `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_${randomUUID()}" Version="2.0" IssueInstant="${now}" Destination="${callback}" InResponseTo="${request}"><saml:Issuer>${issuer}</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success" /></samlp:Status>${assertion}</samlp:Response>`,
      'Response',
      credentials
    )
  ).toString('base64')
}
