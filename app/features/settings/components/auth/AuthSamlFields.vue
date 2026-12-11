<script setup lang="ts">
import type { AuthProviderSettings } from '#shared/domain/auth-provider'

const { t, translate } = useLocalization()
defineProps<{
  hasKey: boolean
  enabled: boolean
}>()
const settings = defineModel<AuthProviderSettings>({ required: true })
const fields = [
  {
    key: 'idpEntityId',
    label: 'Identity provider entity ID',
    placeholder: 'https://identity.example.com/entity'
  },
  {
    key: 'entryPoint',
    label: 'Identity provider sign-in URL',
    placeholder: 'https://identity.example.com/saml/sso'
  },
  {
    key: 'spEntityId',
    label: 'Service provider entity ID',
    placeholder: 'https://monitoring.example.com/saml'
  },
  {
    key: 'emailClaim',
    label: 'Email attribute',
    placeholder: 'email'
  },
  {
    key: 'nameClaim',
    label: 'Name attribute',
    placeholder: 'name'
  }
] as const
</script>

<template>
  <div class="space-y-space-lg">
    <UFormField
      v-for="field in fields"
      :key="field.key"
      :label="translate(field.label)"
      :name="'settings.'+field.key"
      :required="enabled && !['emailClaim', 'nameClaim'].includes(field.key)"
    >
      <UInput
        v-model="settings[field.key]"
        :placeholder="field.placeholder"
        class="w-full"
      />
    </UFormField>
    <UFormField
      :label="translate('Identity provider signing certificate')"
      name="settings.idpCert"
      :required="enabled"
    >
      <template #hint>
        <FieldHelp
          :text="translate('Paste the trusted PEM certificate. Signed responses and assertions are required.') || ''"
        />
      </template>
      <UTextarea
        v-model="settings.idpCert"
        :rows="5"
        class="w-full font-mono"
        placeholder="-----BEGIN CERTIFICATE-----"
      />
    </UFormField>
    <div class="flex items-center gap-space-sm">
      <USwitch
        v-model="settings.signRequests"
        :label="translate('Sign authentication requests')"
      /><FieldHelp
        :text="translate('Enable when your identity provider requires signed AuthnRequest messages.')"
      />
    </div>
    <template v-if="settings.signRequests">
      <UFormField
        :label="translate('Service provider signing certificate')"
        name="settings.signingCert"
        :required="enabled"
      >
        <UTextarea
          v-model="settings.signingCert"
          placeholder="-----BEGIN CERTIFICATE-----"
          :rows="5"
          class="w-full font-mono"
        />
      </UFormField>
      <UFormField
        :label="translate('Service provider private key')"
        name="settings.privateKey"
        :required="enabled && !hasKey"
      >
        <template
          v-if="hasKey"
          #hint
        >
          <FieldHelp
            :text="translate('A private key is saved. Leave blank to keep it; enter a new value to rotate it.')"
          />
        </template>
        <UTextarea
          v-model="settings.privateKey"
          :placeholder="hasKey ? t('sso.savedSecretPlaceholder') : '-----BEGIN PRIVATE KEY-----'"
          :rows="5"
          autocomplete="off"
          class="w-full font-mono"
        />
      </UFormField>
    </template>
  </div>
</template>
