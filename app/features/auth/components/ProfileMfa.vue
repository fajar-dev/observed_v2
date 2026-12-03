<script setup lang="ts">
import { mfaPasswordSchema, mfaManageSchema, mfaConfirmSchema } from '#shared/domain/mfa'

const {
  status,
  loadError,
  busy,
  error,
  open,
  action,
  phase,
  enrollment,
  recoveryCodes,
  form,
  state,
  title,
  start,
  submit,
  copyText,
  download
} = useMfa()
const useRecovery = ref(false)
watch([open, action, phase], () => {
  useRecovery.value = false
})

function toggleRecovery() {
  useRecovery.value = !useRecovery.value
  form.code = ''
}

useErrorToast(() => loadError.value || error.value, 'MFA action failed')
</script>

<template>
  <ContentPanel title="Security">
    <div class="flex flex-wrap items-center justify-between gap-space-lg p-space-lg">
      <div class="min-w-none space-y-space-xs">
        <div class="flex flex-wrap items-center gap-space-sm">
          <h3 class="text-sm font-medium">
            Authenticator MFA
          </h3>
          <UBadge
            v-if="status"
            :label="status.enabled ? 'Enabled' : 'Not enabled'"
            :color="status?.enabled ? 'success' : 'neutral'"
            variant="subtle"
          />
        </div>
        <p class="text-sm text-muted">
          Optional verification for email and password sign-ins.
        </p>
        <p
          v-if="status?.enabled"
          class="text-xs text-muted"
        >
          {{ status.recoveryCodesRemaining }} recovery codes remaining.
        </p>
        <p
          v-else-if="status && !status.hasPassword"
          class="text-xs text-muted"
        >
          Google and Microsoft use their provider's security. A local password is needed to set up
          authenticator MFA.
        </p>
      </div>
      <div
        v-if="status"
        class="flex flex-wrap gap-space-sm"
      >
        <template v-if="status.enabled">
          <UButton
            label="New recovery codes"
            size="sm"
            color="neutral"
            variant="outline"
            @click="start('regenerate')"
          />
          <UButton
            label="Turn off MFA"
            size="sm"
            color="neutral"
            variant="outline"
            @click="start('disable')"
          />
        </template>
        <UButton
          v-else-if="status.hasPassword"
          label="Set up authenticator"
          size="sm"
          icon="i-lucide-shield-check"
          color="neutral"
          variant="outline"
          @click="start('setup')"
        />
      </div>
    </div>
  </ContentPanel>
  <UModal
    v-model:open="open"
    :title="title"
    :dismissible="!busy && phase!=='recovery'"
    :close="phase==='recovery' ? false : { disabled: busy }"
    :ui="{ content: 'sm:max-w-modal' }"
  >
    <template #body>
      <div
        v-if="phase==='recovery'"
        class="space-y-space-lg"
      >
        <p class="text-sm text-muted">
          Save these codes now. Each works once if you cannot use your authenticator.
        </p>
        <div
          class="grid gap-space-sm rounded-md bg-muted p-space-md font-mono text-sm sm:grid-cols-pair"
          aria-label="Recovery codes"
        >
          <code
            v-for="code in recoveryCodes"
            :key="code"
          >{{ code }}</code>
        </div>
        <div class="flex flex-wrap gap-space-sm">
          <UButton
            label="Copy codes"
            icon="i-lucide-copy"
            size="sm"
            color="neutral"
            variant="outline"
            :disabled="busy"
            @click="copyText(recoveryCodes.join('\n'), 'Recovery codes copied. Store them securely.')"
          />
          <UButton
            label="Download codes"
            icon="i-lucide-download"
            size="sm"
            color="neutral"
            variant="outline"
            @click="download"
          />
        </div>
        <div class="flex justify-end">
          <UButton
            label="I saved my codes"
            size="sm"
            :disabled="busy"
            @click="open=false"
          />
        </div>
      </div>
      <UForm
        v-else
        :schema="phase==='enroll' ? mfaConfirmSchema : action==='setup' ? mfaPasswordSchema : mfaManageSchema"
        :state="state"
        class="space-y-space-lg"
        @submit="submit"
      >
        <template v-if="phase==='enroll' && enrollment">
          <p class="text-sm text-muted">
            Scan this QR code with your authenticator app, then enter its current code.
          </p>
          <img
            :src="enrollment.qrCode"
            alt="Authenticator setup QR code"
            class="mx-auto size-field max-w-full rounded-md"
          >
          <UFormField
            label="Setup key"
            help="Use this key if you cannot scan the QR code."
          >
            <div class="flex gap-space-sm">
              <UInput
                :model-value="enrollment.secret"
                readonly
                placeholder="Authenticator setup key"
                aria-label="Authenticator setup key"
                class="min-w-none flex-fill font-mono"
              />
              <UButton
                icon="i-lucide-copy"
                aria-label="Copy setup key"
                color="neutral"
                variant="outline"
                :disabled="busy"
                @click="copyText(enrollment.secret, 'Setup key copied. Keep it private.')"
              />
            </div>
          </UFormField>
        </template>
        <UFormField
          v-else
          name="password"
          label="Current password"
          required
        >
          <PasswordInput
            v-model="form.password"
            visibility-label="current password"
            placeholder="Enter your current password"
            autocomplete="current-password"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="phase==='enroll' || action!=='setup'"
          name="code"
          :label="useRecovery ? 'Recovery code' : 'Authenticator code'"
          required
        >
          <UInput
            v-if="useRecovery"
            v-model="form.code"
            placeholder="xxxxx-xxxxx-xxxxx-xxxxx"
            autocomplete="one-time-code"
            :disabled="busy"
            class="w-full"
          />
          <AuthenticatorCodeInput
            v-else
            v-model="form.code"
            :disabled="busy"
          />
          <div
            v-if="phase !== 'enroll'"
            class="mt-space-sm"
          >
            <UButton
              :label="useRecovery ? 'Use authenticator' : 'Use a recovery code'"
              size="sm"
              color="neutral"
              variant="link"
              class="p-none"
              :disabled="busy"
              @click="toggleRecovery"
            />
          </div>
        </UFormField>
        <p
          v-if="action==='regenerate'"
          class="text-sm text-muted"
        >
          New codes replace all previous recovery codes.
        </p>
        <div class="flex justify-end gap-space-sm">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            size="sm"
            :disabled="busy"
            @click="open=false"
          />
          <UButton
            type="submit"
            :label="phase==='enroll' ? 'Enable MFA' : action==='setup' ? 'Continue' : action==='disable' ? 'Turn off MFA' : 'Generate codes'"
            :color="action==='disable' ? 'error' : 'primary'"
            size="sm"
            :loading="busy"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
