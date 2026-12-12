import { ApplicationError } from '~~/server/domain/application-error'
import type { ApiKeyVerifier, ExternalPrincipal } from '../domain/api-key'
import type { AuthenticationRepository } from '../domain/authentication.ports'

export class ApiKeyService {
  constructor(
    private readonly verifier: ApiKeyVerifier,
    private readonly accounts: Pick<AuthenticationRepository, 'isSetupComplete'>
  ) {}

  async authenticate(credential: string): Promise<ExternalPrincipal> {
    if (!this.verifier.verify(credential)) {
      throw new ApplicationError({
        statusCode: 401,
        statusMessage: 'Invalid API key'
      })
    }

    if (!(await this.accounts.isSetupComplete())) {
      throw new ApplicationError({
        statusCode: 403,
        statusMessage: 'Complete initial administrator setup before using the external API'
      })
    }

    return {
      actor: {
        type: 'external',
        name: 'External System'
      },
      queryOwner: this.verifier.queryOwner
    }
  }
}
