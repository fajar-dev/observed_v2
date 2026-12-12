<script setup lang="ts">
import type { EmailHookInput } from '#shared/domain/alert-hook'

const { t } = useLocalization()
const props = defineProps<{
  state: EmailHookInput
  hasSecret: boolean
}>()
const emit = defineEmits<{ change: [patch: Partial<EmailHookInput>] }>()

function setSecurity(security: EmailHookInput['security']) {
  const ports = {
    starttls: 587,
    tls: 465,
    none: 25
  }
  emit('change', {
    security,
    ...(props.state.port === ports[props.state.security] ? { port: ports[security] } : {})
  })
}
</script>

<template>
  <UFormField
    name="host"
    :label="t('alertHooks.smtpHost')"
    required
  >
    <UInput
      :model-value="state.host"
      :placeholder="t('common.smtpExampleCom')"
      class="w-full"
      @update:model-value="$emit('change', { host: String($event) })"
    />
  </UFormField>
  <FormFieldGrid class="grid-cols-pair gap-space-md">
    <UFormField
      name="port"
      :label="t('alertHooks.port')"
      required
    >
      <UInput
        :model-value="state.port"
        type="number"
        :min="1"
        :max="65535"
        placeholder="587"
        class="w-full"
        @update:model-value="$emit('change', { port: Number($event) })"
      />
    </UFormField>
    <UFormField
      name="security"
      :label="t('alertHooks.encryption')"
      required
    >
      <USelect
        :model-value="state.security"
        :items="[{ label: 'STARTTLS', value: 'starttls' }, { label: 'TLS', value: 'tls' }, { label: t('alertHooks.none'), value: 'none' }]"
        :placeholder="t('alertHooks.chooseEncryption')"
        class="w-full"
        @update:model-value="setSecurity($event as EmailHookInput['security'])"
      />
    </UFormField>
  </FormFieldGrid>
  <UFormField
    name="username"
    :label="t('alertHooks.username')"
  >
    <template #hint>
      <FieldHelp :text="t('alertHooks.relayHelp')" />
    </template>
    <UInput
      :model-value="state.username"
      placeholder="alerts@example.com"
      autocomplete="off"
      class="w-full"
      @update:model-value="$emit('change', { username: String($event) })"
    />
  </UFormField>
  <UFormField
    v-if="state.username"
    name="password"
    :label="t('alertHooks.password')"
    :required="!hasSecret"
    :hint="hasSecret ? t('alertHooks.secretStored') : undefined"
  >
    <PasswordInput
      :model-value="state.password"
      :placeholder="hasSecret ? t('alertHooks.leaveBlankToKeepSavedPassword') : t('alertHooks.enterTheSmtpPasswordOrAppPassword')"
      autocomplete="new-password"
      class="w-full"
      @update:model-value="$emit('change', { password: String($event || '') || undefined })"
    />
  </UFormField>
  <UFormField
    name="fromAddress"
    :label="t('alertHooks.senderEmail')"
    required
  >
    <UInput
      :model-value="state.fromAddress"
      type="email"
      placeholder="alerts@example.com"
      class="w-full"
      @update:model-value="$emit('change', { fromAddress: String($event) })"
    />
  </UFormField>
  <UFormField
    name="fromName"
    :label="t('alertHooks.senderName')"
  >
    <UInput
      :model-value="state.fromName"
      placeholder="Observed"
      class="w-full"
      @update:model-value="$emit('change', { fromName: String($event) })"
    />
  </UFormField>
</template>
