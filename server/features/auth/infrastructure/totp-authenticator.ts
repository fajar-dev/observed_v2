import { Secret, TOTP } from 'otpauth'
import QRCode from 'qrcode'
import type { Authenticator } from '../domain/mfa.ports'
import { product } from '#shared/config/product'

export class TotpAuthenticator implements Authenticator {
  private totp(secret: string, email = '') {
    return new TOTP({
      issuer: product.name,
      label: email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secret)
    })
  }

  async enroll(email: string) {
    const secret = new Secret({ size: 20 }).base32
    const uri = this.totp(secret, email).toString()

    return {
      secret,
      uri,
      qrCode: await QRCode.toDataURL(uri, {
        errorCorrectionLevel: 'M',
        margin: 4,
        width: 256
      })
    }
  }

  verify(secret: string, code: string, timestamp: number) {
    if (!/^\d{6}$/.test(code)) {
      return null
    }

    const delta = this.totp(secret).validate({
      token: code,
      timestamp,
      window: 1
    })

    return delta === null ? null : Math.floor(timestamp / 30000) + delta
  }
}
