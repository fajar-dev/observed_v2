<script setup lang="ts">
import { smtpAccountSchema } from '#shared/domain/smtp-account'
import type { SmtpAccount, SmtpAccountInput } from '#shared/domain/smtp-account'

const props = defineProps<{
  account?: SmtpAccount
  state: SmtpAccountInput
  busy: boolean
  error: string
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  save: []
  change: [patch: Partial<SmtpAccountInput>]
}>()
const schema = computed(() =>
  smtpAccountSchema.superRefine((value, context) => {
    if (value.username && !props.account?.hasPassword && !value.password) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Enter the SMTP account password.'
      })
    }
  })
)
useErrorToast(() => (open.value ? props.error : ''))

function setSecurity(security: SmtpAccountInput['security']) {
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
  <FormDialog
    v-model:open="open"
    :title="account ? 'Edit SMTP account' : 'Add SMTP account'"
    save-label="Save account"
    :schema="schema"
    :state="state"
    :busy="busy"
    @save="$emit('save')"
  >
    <UFormField
      name="name"
      label="Name"
      required
    >
      <UInput
        :model-value="state.name"
        placeholder="Operations email"
        class="w-full"
        @update:model-value="$emit('change', { name: String($event) })"
      />
    </UFormField>
    <UFormField
      name="host"
      label="SMTP host"
      required
    >
      <UInput
        :model-value="state.host"
        placeholder="smtp.example.com"
        class="w-full"
        @update:model-value="$emit('change', { host: String($event) })"
      />
    </UFormField>
    <div class="grid grid-cols-pair gap-space-md">
      <UFormField
        name="port"
        label="Port"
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
        label="Encryption"
        required
      >
        <USelect
          :model-value="state.security"
          :items="[{ label: 'STARTTLS', value: 'starttls' }, { label: 'TLS', value: 'tls' }, { label: 'None', value: 'none' }]"
          placeholder="Choose encryption"
          class="w-full"
          @update:model-value="setSecurity($event as SmtpAccountInput['security'])"
        />
      </UFormField>
    </div>
    <UFormField
      name="username"
      label="Username"
      help="Leave blank for a relay that does not require authentication."
    >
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
      label="Password"
      :required="!account?.hasPassword"
      :hint="account?.hasPassword ? 'Password stored' : undefined"
    >
      <PasswordInput
        :model-value="state.password"
        :placeholder="account?.hasPassword ? 'Leave blank to keep saved password' : 'Enter the SMTP password or app password'"
        autocomplete="new-password"
        class="w-full"
        @update:model-value="$emit('change', { password: String($event || '') || undefined })"
      />
    </UFormField>
    <UFormField
      name="fromAddress"
      label="Sender email"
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
      label="Sender name"
    >
      <UInput
        :model-value="state.fromName"
        placeholder="Observed"
        class="w-full"
        @update:model-value="$emit('change', { fromName: String($event) })"
      />
    </UFormField>
  </FormDialog>
</template>
