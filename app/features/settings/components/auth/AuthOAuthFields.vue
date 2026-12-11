<script setup lang="ts">
import type { AuthProviderInput } from '#shared/domain/auth-provider'

const { translate } = useLocalization()
defineProps<{
  kind: AuthProviderInput['kind']
  hasSecret: boolean
}>()
const settings = defineModel<AuthProviderInput['settings']>({ required: true })
const claimFields = [
  {
    key: 'emailClaim',
    label: 'Email claim'
  },
  {
    key: 'nameClaim',
    label: 'Name claim'
  },
  {
    key: 'emailVerifiedClaim',
    label: 'Verified email claim'
  }
] as const
</script>

<template>
  <div class="space-y-space-lg">
    <UFormField
      v-if="kind==='microsoft'"
      :label="translate('Tenant ID')"
      name="settings.tenantId"
    >
      <template #hint>
        <FieldHelp
          :text="translate('Use a specific Microsoft Entra tenant UUID. Multi-tenant common and organizations are not supported.') || ''"
        />
      </template>
      <UInput
        v-model="settings.tenantId"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="kind==='oidc'"
      :label="translate('Issuer URL')"
      name="settings.issuer"
    >
      <UInput
        v-model="settings.issuer"
        placeholder="https://identity.example.com"
        class="w-full"
      />
    </UFormField>
    <UFormField
      :label="translate('Client ID')"
      name="settings.clientId"
    >
      <UInput
        v-model="settings.clientId"
        autocomplete="off"
        class="w-full"
      />
    </UFormField>
    <UFormField
      :label="translate('Client secret')"
      name="settings.clientSecret"
    >
      <template
        v-if="hasSecret"
        #hint
      >
        <FieldHelp
          :text="translate('A secret is saved. Leave blank to keep it; enter a new value to rotate it.')"
        />
      </template>
      <UInput
        v-model="settings.clientSecret"
        type="password"
        autocomplete="new-password"
        class="w-full"
      />
    </UFormField>
    <UFormField
      :label="translate('Scopes')"
      name="settings.scope"
    >
      <template #hint>
        <FieldHelp
          :text="translate('Space-separated scopes. OIDC providers must include openid.') || ''"
        />
      </template>
      <UInput
        v-model="settings.scope"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="kind==='oidc'"
      :label="translate('Token endpoint authentication')"
      name="settings.tokenEndpointAuthMethod"
    >
      <USelect
        v-model="settings.tokenEndpointAuthMethod"
        :items="[{ label: 'Client secret POST', value: 'client_secret_post' }, { label: 'Client secret Basic', value: 'client_secret_basic' }]"
        class="w-full"
      />
    </UFormField>
    <UAccordion
      v-if="kind==='oidc'"
      :items="[{ label: translate('Identity claims'), slot: 'claims' }]"
    >
      <template #claims-body>
        <div class="space-y-space-lg">
          <UFormField
            v-for="claim in claimFields"
            :key="claim.key"
            :label="translate(claim.label)"
            :name="'settings.'+claim.key"
          >
            <UInput
              v-model="settings[claim.key]"
              class="w-full"
            />
          </UFormField>
          <div class="flex items-center gap-space-sm">
            <USwitch
              v-model="settings.requireVerifiedEmail"
              :label="translate('Require verified email')"
            /><FieldHelp
              :text="translate('Reject identities unless the configured verification claim is true. Disable only when your trusted provider does not expose this claim.')"
            />
          </div>
        </div>
      </template>
    </UAccordion>
  </div>
</template>
