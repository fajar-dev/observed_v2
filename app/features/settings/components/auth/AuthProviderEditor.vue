<script setup lang="ts">
import { authProviderInputSchema } from '#shared/domain/auth-provider'
import type { AuthProviderInput, AuthProviderDetail } from '#shared/domain/auth-provider'

const { translate } = useLocalization()
defineProps<{
  editing?: AuthProviderDetail
  busy: boolean
}>()
const open = defineModel<boolean>('open', { required: true })
const form = defineModel<AuthProviderInput>({ required: true })
defineEmits<{ save: [] }>()
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="translate('Edit sign-in provider')"
    :save-label="translate('Save provider')"
    :schema="authProviderInputSchema"
    :state="form"
    :busy="busy"
    @save="$emit('save')"
  >
    <UFormField
      :label="translate('Name')"
      name="name"
      required
    >
      <UInput
        v-model="form.name"
        class="w-full"
      />
    </UFormField>
    <USwitch
      v-model="form.enabled"
      :label="translate('Enabled')"
    />
    <USwitch
      v-model="form.allowSignup"
      :label="translate('Allow new Viewer accounts')"
    />

    <UFormField
      v-if="editing?.metadataUrl"
      :label="translate('Service provider metadata URL')"
    >
      <UInput
        :model-value="editing.metadataUrl"
        readonly
        class="w-full"
      />
    </UFormField>
    <AuthSamlFields
      v-if="form.kind==='saml'"
      v-model="form.settings"
      :has-key="editing?.hasPrivateKey??false"
    />
    <AuthOAuthFields
      v-else
      v-model="form.settings"
      :kind="form.kind"
      :has-secret="editing?.hasClientSecret??false"
    />
  </FormDialog>
</template>
