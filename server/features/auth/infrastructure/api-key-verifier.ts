import { createHash, timingSafeEqual } from 'node:crypto'
import type { ApiKeyVerifier } from '../domain/api-key'
import { isApiKeyCredential } from '../domain/api-key'

export class HashedApiKeyVerifier implements ApiKeyVerifier {
  private readonly expected: Buffer | undefined

  readonly queryOwner: string

  constructor(credential: string) {
    this.expected = credential ? createHash('sha256').update(credential).digest() : undefined
    this.queryOwner = this.expected ? 'external-system:' + this.expected.toString('hex') : ''
  }

  verify(credential: string) {
    if (!this.expected || !isApiKeyCredential(credential)) {
      return false
    }

    return timingSafeEqual(this.expected, createHash('sha256').update(credential).digest())
  }
}
