<script setup lang="ts">
import { z } from 'zod'
import { authenticatorCodeSchema, mfaProofSchema } from '#shared/domain/mfa'
import type { VerificationFormState } from '../domain/auth-form'

const props = defineProps<{
  busy: boolean
}>()
const code = defineModel<string>('code', { required: true })
const state = computed<VerificationFormState>(() => ({ code: code.value }))
const recovery = defineModel<boolean>('recovery', { required: true })
const emit = defineEmits<{
  submit: []
  back: []
}>()
const { t } = useLocalization()
const localizedSchema = useLocalizedSchema()
const schema = computed(() =>
  z.object({ code: recovery.value ? mfaProofSchema : authenticatorCodeSchema })
)

function toggleRecovery() {
  recovery.value = !recovery.value
  code.value = ''
}
</script>

<template>
  <UForm
    novalidate
    :schema="localizedSchema(schema)"
    :state="state"
    class="auth-form"
    @submit="emit('submit')"
  >
    <UFormField
      name="code"
      :label="recovery ? t('auth.recoveryCode') : t('auth.authenticatorCode')"
      required
    >
      <UInput
        v-if="recovery"
        v-model="code"
        :placeholder="t('common.xxxxxXxxxxXxxxxXxxxx')"
        autocomplete="one-time-code"
        autofocus
        :disabled="props.busy"
        class="w-full"
      />
      <AuthenticatorCodeInput
        v-else
        v-model="code"
        autofocus
        :disabled="props.busy"
      />
    </UFormField>
    <UButton
      type="submit"
      size="md"
      :label="t('auth.verifyAndSignIn')"
      block
      :loading="props.busy"
    />
    <div class="flex flex-wrap items-center justify-between gap-space-sm">
      <UButton
        :label="recovery ? t('auth.useAuthenticator') : t('auth.useARecoveryCode')"
        color="neutral"
        variant="link"
        size="sm"
        :disabled="props.busy"
        @click="toggleRecovery"
      />
      <UButton
        :label="t('auth.backToSignIn')"
        color="neutral"
        variant="link"
        size="sm"
        :disabled="props.busy"
        @click="emit('back')"
      />
    </div>
  </UForm>
</template>
