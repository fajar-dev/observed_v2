import { randomUUID } from 'node:crypto'
import {
  authProviderIdSchema,
  authProviderSettingsSchema,
  providerCallbackPath
} from '#shared/domain/auth-provider'
import type {
  AuthProviderInput,
  AuthProviderDetail,
  AuthProviderSettings
} from '#shared/domain/auth-provider'
import type { CollectionQuery } from '#shared/domain/collection'
import type {
  AuthProviderRepository,
  ProviderRecord,
  ProviderConfiguration
} from '../domain/auth-provider.ports'
import { validateProvider, providerIdentityScope } from '../domain/provider-settings'
import type { SecretVault, Clock } from '~~/server/domain/ports'
import { ApplicationError } from '~~/server/domain/application-error'

export class AuthProviderService {
  constructor(
    private readonly repository: AuthProviderRepository,
    private readonly vault: SecretVault,
    private readonly clock: Clock,
    private readonly publicUrl: string
  ) {}

  async list(query: CollectionQuery) {
    const page = await this.repository.list(query)

    return {
      ...page,
      items: page.items.map(provider => ({
        ...provider,
        callbackUrl: this.publicUrl + providerCallbackPath(provider)
      }))
    }
  }

  async options() {
    return (await this.repository.enabled()).map(({ id, name, kind }) => ({
      id,
      name,
      kind
    }))
  }

  private decode(record: ProviderRecord): ProviderConfiguration {
    return {
      id: record.id,
      revision: record.revision,
      identityScope: record.identityScope,
      publicUrl: this.publicUrl,
      name: record.name,
      kind: record.kind,
      enabled: record.enabled,
      allowSignup: record.allowSignup,
      settings: authProviderSettingsSchema.parse(
        record.settingsCiphertext ? JSON.parse(this.vault.decrypt(record.settingsCiphertext)) : {}
      )
    }
  }

  async get(id: string): Promise<ProviderConfiguration> {
    const record = await this.repository.get(id)

    if (!record) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Sign-in provider not found'
      })
    }

    return this.decode(record)
  }

  async active(id: string, kind?: 'oidc' | 'saml') {
    const provider = await this.get(id)

    if (!provider.enabled || (kind && (provider.kind === 'saml') !== (kind === 'saml'))) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Sign-in provider is disabled'
      })
    }

    return provider
  }

  async detail(id: string): Promise<AuthProviderDetail> {
    const record = await this.repository.get(id)

    if (!record) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Sign-in provider not found'
      })
    }

    const { settings } = this.decode(record)
    const { clientSecret, privateKey, ...visible } = settings

    return {
      id: record.id,
      revision: record.revision,
      name: record.name,
      kind: record.kind,
      enabled: record.enabled,
      allowSignup: record.allowSignup,
      updatedAt: record.updatedAt,
      settings: visible,
      hasClientSecret: !!clientSecret,
      hasPrivateKey: !!privateKey,
      callbackUrl: this.publicUrl
        ? this.publicUrl.replace(/\/$/, '') + providerCallbackPath(record)
        : '',
      ...(record.kind === 'saml' && this.publicUrl
        ? { metadataUrl: this.publicUrl.replace(/\/$/, '') + `/api/auth/sso/${id}/metadata` }
        : {})
    }
  }

  async save(input: AuthProviderInput, id: string) {
    const previous = await this.repository.get(id)

    if (!previous) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Sign-in provider not found'
      })
    }

    if (input.kind !== id) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Provider type must match its fixed identifier.'
      })
    }

    if (input.revision && input.revision !== previous.revision) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Provider settings changed. Reload before saving.'
      })
    }

    const old = this.decode(previous).settings
    const settings: AuthProviderSettings = {
      ...input.settings,
      clientSecret: input.settings.clientSecret || old.clientSecret,
      privateKey: input.settings.privateKey || old.privateKey
    }
    validateProvider(
      {
        ...input,
        settings
      },
      this.publicUrl
    )
    const ordered = (value: AuthProviderSettings) =>
      JSON.stringify(
        Object.entries(value)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
      )
    const unchangedSettings = ordered(old) === ordered(settings)

    if (
      previous
      && unchangedSettings
      && previous.name === input.name
      && previous.enabled === input.enabled
      && previous.allowSignup === input.allowSignup
    ) {
      return this.detail(id)
    }

    const providerId = authProviderIdSchema.parse(id)
    await this.repository.save(
      {
        id: providerId,
        identityScope: providerIdentityScope(input.kind, settings),
        auditId: previous.auditId,
        name: input.name,
        kind: input.kind,
        enabled: input.enabled,
        allowSignup: input.allowSignup,
        revision: randomUUID(),
        settingsCiphertext: unchangedSettings
          ? previous.settingsCiphertext
          : this.vault.encrypt(JSON.stringify(settings)),
        updatedAt: this.clock.now().toISOString()
      },
      providerIdentityScope(input.kind, settings),
      previous.revision
    )

    return this.detail(providerId)
  }
}
