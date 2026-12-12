<script setup lang="ts">
import { alertHookSchema } from '#shared/domain/alert-hook'
import type { AlertHook, AlertHookInput } from '#shared/domain/alert-hook'

const { t } = useLocalization()
const props = defineProps<{
  hook?: AlertHook
  state: AlertHookInput
  busy: boolean
  error: string
}>()
const open = defineModel<boolean>('open', { required: true })
defineEmits<{
  save: []
  change: [patch: Partial<AlertHookInput>]
}>()
const schema = computed(() =>
  alertHookSchema.superRefine((value, context) => {
    if (
      !props.hook?.hasSecret
      && (value.type === 'telegram' ? !value.botToken : value.username && !value.password)
    ) {
      context.addIssue({
        code: 'custom',
        path: [value.type === 'email' ? 'password' : 'botToken'],
        message: t('alertHooks.secretRequired')
      })
    }
  })
)
useErrorToast(() => (open.value ? props.error : ''))
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="hook ? t('alertHooks.editHook') : t('alertHooks.addHook')"
    :save-label="t('common.save')"
    :schema="schema"
    :state="state"
    :busy="busy"
    @save="$emit('save')"
  >
    <UFormField
      name="name"
      :label="t('alertHooks.name')"
      required
    >
      <UInput
        :model-value="state.name"
        :placeholder="t('alertHooks.namePlaceholder')"
        class="w-full"
        @update:model-value="$emit('change', { name: String($event) })"
      />
    </UFormField>
    <UFormField
      name="type"
      :label="t('alertHooks.type')"
      required
      :help="hook ? t('alertHooks.typeImmutable') : undefined"
    >
      <USelect
        :placeholder="t('common.selectFieldValue', { field: t('alertHooks.type') })"
        :model-value="state.type"
        :items="[{ label: 'Email', value: 'email' }, { label: 'Telegram', value: 'telegram' }]"
        :disabled="!!hook"
        class="w-full"
        @update:model-value="$emit('change', { type: $event as AlertHookInput['type'] })"
      />
    </UFormField>
    <template v-if="state.type === 'email'">
      <UFormField
        name="recipients"
        :label="t('alertHooks.emailRecipients')"
        required
      >
        <template #hint>
          <FieldHelp :text="t('alertHooks.emailRecipientsHelp')" />
        </template>
        <UInputTags
          :model-value="state.recipients"
          placeholder="alerts@example.com"
          :max="50"
          add-on-blur
          add-on-paste
          :delimiter="/[,;\s]+/"
          class="w-full"
          @update:model-value="$emit('change', { recipients: $event })"
        />
      </UFormField>
      <EmailHookFields
        :state="state"
        :has-secret="!!hook?.hasSecret"
        @change="$emit('change', $event)"
      />
    </template>
    <template v-else>
      <UFormField
        name="botToken"
        :label="t('alertHooks.botToken')"
        :required="!hook?.hasSecret"
      >
        <template #hint>
          <span class="inline-flex items-center gap-space-xs"><span v-if="hook?.hasSecret">{{ t('alertHooks.secretStored') }}</span><FieldHelp :text="t('alertHooks.botTokenHelp')" /></span>
        </template>
        <PasswordInput
          :model-value="state.botToken"
          :placeholder="hook?.hasSecret ? t('alertHooks.keepSecret') : t('alertHooks.enterBotToken')"
          autocomplete="new-password"
          class="w-full"
          @update:model-value="$emit('change', { botToken: String($event || '') || undefined })"
        />
      </UFormField>
      <UFormField
        name="chatIds"
        :label="t('alertHooks.chatIds')"
        required
      >
        <template #hint>
          <FieldHelp :text="t('alertHooks.chatIdsHelp', { prefix: '@' })" />
        </template>
        <UInputTags
          :model-value="state.chatIds"
          placeholder="-1001234567890"
          :max="50"
          add-on-blur
          add-on-paste
          :delimiter="/[,;\s]+/"
          class="w-full"
          @update:model-value="$emit('change', { chatIds: $event })"
        />
      </UFormField>
    </template>
  </FormDialog>
</template>
