<script setup lang="ts">
import { mfaPasswordSchema, mfaManageSchema, mfaConfirmSchema } from '#shared/domain/mfa'

const localizedSchema = useLocalizedSchema()
const { t } = useLocalization()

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

useErrorToast(
  () => loadError.value || error.value,
  () => t('auth.mfaActionFailed')
)
</script>

<template>
  <ContentPanel :title="t('auth.security')">
    <div class="flex flex-wrap items-center justify-between gap-space-lg p-space-lg">
      <div class="min-w-none space-y-space-xs">
        <div class="flex flex-wrap items-center gap-space-sm">
          <h3 class="text-sm font-medium">
            {{ t('auth.authenticatorMfa') }}
          </h3>
          <UBadge
            v-if="status"
            :label="status.enabled ? t('auth.enabled') : t('auth.notEnabled')"
            :color="status?.enabled ? 'success' : 'neutral'"
            variant="soft"
          />
        </div>
        <p class="text-sm text-muted">
          {{ t('auth.optionalVerificationForEmailAndPasswordSignIns') }}
        </p>
        <p
          v-if="status?.enabled"
          class="text-xs text-muted"
        >
          {{ status.recoveryCodesRemaining }} {{ t('common.recoveryCodesRemaining') }}
        </p>
        <p
          v-else-if="status && !status.hasPassword"
          class="text-xs text-muted"
        >
          {{ t('auth.googleAndMicrosoftUseTheirProviderSSecurityALocalPasswordIsNeeded') }}
        </p>
      </div>
      <div
        v-if="status"
        class="flex flex-wrap gap-space-sm"
      >
        <template v-if="status.enabled">
          <UButton
            :label="t('auth.newRecoveryCodes')"
            size="sm"
            color="neutral"
            variant="soft"
            @click="start('regenerate')"
          />
          <UButton
            :label="t('auth.turnOffMfa')"
            size="sm"
            color="neutral"
            variant="soft"
            @click="start('disable')"
          />
        </template>
        <UButton
          v-else-if="status.hasPassword"
          :label="t('auth.setUpAuthenticator')"
          size="sm"
          icon="i-lucide-shield-check"
          color="neutral"
          variant="soft"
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
          {{ t('auth.saveTheseCodesNowEachWorksOnceIfYouCannotUseYourAuthenticator') }}
        </p>
        <div
          class="grid gap-space-sm rounded-md bg-muted p-space-md font-mono text-sm sm:grid-cols-pair"
          :aria-label="t('auth.recoveryCodes')"
        >
          <code
            v-for="code in recoveryCodes"
            :key="code"
          >{{ code }}</code>
        </div>
        <div class="flex flex-wrap gap-space-sm">
          <UButton
            :label="t('auth.copyCodes')"
            icon="i-lucide-copy"
            size="sm"
            color="neutral"
            variant="soft"
            :disabled="busy"
            @click="copyText(recoveryCodes.join('\n'), 'Recovery codes copied. Store them securely.')"
          />
          <UButton
            :label="t('auth.downloadCodes')"
            icon="i-lucide-download"
            size="sm"
            color="neutral"
            variant="soft"
            @click="download"
          />
        </div>
        <div class="flex justify-end">
          <UButton
            :label="t('auth.iSavedMyCodes')"
            size="sm"
            :disabled="busy"
            @click="open=false"
          />
        </div>
      </div>
      <UForm
        v-else
        novalidate
        :schema="localizedSchema(phase==='enroll' ? mfaConfirmSchema : action==='setup' ? mfaPasswordSchema : mfaManageSchema)"
        :state="state"
        class="space-y-space-lg"
        @submit="submit"
      >
        <template v-if="phase==='enroll' && enrollment">
          <p class="text-sm text-muted">
            {{ t('auth.scanThisQrCodeWithYourAuthenticatorAppThenEnterItsCurrentCode') }}
          </p>
          <img
            :src="enrollment.qrCode"
            :alt="t('auth.authenticatorSetupQrCode')"
            class="mx-auto size-field max-w-full rounded-md"
          >
          <UFormField
            :label="t('auth.setupKey')"
            help="Use this key if you cannot scan the QR code."
          >
            <div class="flex gap-space-sm">
              <UInput
                :model-value="enrollment.secret"
                readonly
                :placeholder="t('auth.authenticatorSetupKey')"
                :aria-label="t('auth.authenticatorSetupKey')"
                class="min-w-none flex-fill font-mono"
              />
              <UButton
                icon="i-lucide-copy"
                :aria-label="t('auth.copySetupKey')"
                color="neutral"
                variant="ghost"
                :disabled="busy"
                @click="copyText(enrollment.secret, 'Setup key copied. Keep it private.')"
              />
            </div>
          </UFormField>
        </template>
        <UFormField
          v-else
          name="password"
          :label="t('auth.currentPassword')"
          required
        >
          <PasswordInput
            v-model="form.password"
            visibility-label="current password"
            :placeholder="t('auth.enterYourCurrentPassword')"
            autocomplete="current-password"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="phase==='enroll' || action!=='setup'"
          name="code"
          :label="useRecovery ? t('auth.recoveryCode') : t('auth.authenticatorCode')"
          required
        >
          <UInput
            v-if="useRecovery"
            v-model="form.code"
            :placeholder="t('common.xxxxxXxxxxXxxxxXxxxx')"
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
              :label="useRecovery ? t('auth.useAuthenticator') : t('auth.useARecoveryCode')"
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
          {{ t('auth.newCodesReplaceAllPreviousRecoveryCodes') }}
        </p>
        <div class="flex justify-end gap-space-sm">
          <UButton
            :label="t('auth.cancel')"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="busy"
            @click="open=false"
          />
          <UButton
            type="submit"
            :label="phase==='enroll' ? t('auth.enableMfa') : action==='setup' ? t('auth.continue') : action==='disable' ? t('auth.turnOffMfa') : t('auth.generateCodes')"
            :color="action==='disable' ? 'error' : 'primary'"
            size="sm"
            :loading="busy"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
