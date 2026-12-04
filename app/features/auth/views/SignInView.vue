<script setup lang="ts">
import { authenticatorCodeSchema, mfaProofSchema } from '#shared/domain/mfa'
import { z } from 'zod'
import { signInSchema, setupSchema } from '#shared/domain/auth'

const localizedSchema = useLocalizedSchema()
const { t } = useLocalization()

const {
  route,
  configuration,
  loadError,
  busy,
  error,
  form,
  settingUp,
  submit,
  challenge,
  verification,
  recovery,
  verify,
  back
} = useSignIn()
usePageSeo(() => (settingUp.value ? t('auth.initialSetup') : t('auth.signIn')))
useNotice(() => {
  const message = loadError.value || error.value

  return message
    ? {
        title: loadError.value
          ? t('auth.couldNotLoadSignInOptions')
          : settingUp.value
            ? t('auth.setupFailed')
            : t('auth.signInFailed'),
        description: typeof message === 'string' ? message : apiErrorMessage(message),
        color: 'error'
      }
    : undefined
})

useNotice(() =>
  route.query.error === 'oauth'
    ? {
        get title() {
          return t('auth.couldNotSignIn')
        },
        get description() {
          return t('auth.tryAgainOrContactAnAdministratorToUseAnExistingAccountLinkThis')
        },
        color: 'error'
      }
    : undefined
)
</script>

<template>
  <AuthLayout>
    <div class="auth-form-content">
      <div class="auth-form-heading">
        <UIcon
          name="i-lucide-fingerprint"
          class="size-icon-xl text-primary"
        />
        <h1
          id="auth-title"
          class="auth-form-title"
        >
          {{ challenge ? t('auth.verifyYourSignIn') : settingUp ? t('auth.setUpObserved') : t('auth.welcomeBack') }}
        </h1>
        <p class="auth-form-description">
          {{ challenge ? recovery ? t('auth.useOneOfYourSavedRecoveryCodes') : t('auth.enterTheCodeFromYourAuthenticatorApp') : settingUp ? t('auth.createTheFirstAdministratorAccountForObserved') : t('auth.signInToAccessYourDashboards') }}
        </p>
      </div>
      <UForm
        v-if="challenge"
        novalidate
        :schema="localizedSchema(z.object({ code: recovery ? mfaProofSchema : authenticatorCodeSchema }))"
        :state="verification"
        class="auth-form"
        @submit="verify"
      >
        <UFormField
          name="code"
          :label="recovery ? t('auth.recoveryCode') : t('auth.authenticatorCode')"
          required
        >
          <UInput
            v-if="recovery"
            v-model="verification.code"
            :placeholder="t('common.xxxxxXxxxxXxxxxXxxxx')"
            autocomplete="one-time-code"
            autofocus
            :disabled="busy"
            class="w-full"
          />
          <AuthenticatorCodeInput
            v-else
            v-model="verification.code"
            autofocus
            :disabled="busy"
          />
        </UFormField>
        <UButton
          type="submit"
          :label="t('auth.verifyAndSignIn')"
          block
          :loading="busy"
        />
        <div class="flex flex-wrap items-center justify-between gap-space-sm">
          <UButton
            :label="recovery ? t('auth.useAuthenticator') : t('auth.useARecoveryCode')"
            color="neutral"
            variant="link"
            size="sm"
            :disabled="busy"
            @click="recovery=!recovery; verification.code=''"
          />
          <UButton
            :label="t('auth.backToSignIn')"
            color="neutral"
            variant="link"
            size="sm"
            :disabled="busy"
            @click="back"
          />
        </div>
      </UForm>
      <UForm
        v-else-if="configuration"
        novalidate
        :schema="localizedSchema(settingUp ? setupSchema : signInSchema)"
        :state="form"
        class="auth-form"
        :class="settingUp ? 'auth-form-setup' : undefined"
        @submit="submit"
      >
        <UFormField
          v-if="settingUp"
          name="name"
          :label="t('auth.name')"
          required
        >
          <UInput
            v-model="form.name"
            :placeholder="t('auth.yourName')"
            autocomplete="name"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="email"
          :label="t('auth.email')"
          required
        >
          <UInput
            v-model="form.email"
            placeholder="you@company.com"
            type="email"
            autocomplete="username"
            class="w-full"
          />
        </UFormField>
        <UFormField
          class="auth-field-password"
          name="password"
          :label="t('auth.password')"
          :help="settingUp ? 'At least 12 characters.' : undefined"
          required
        >
          <PasswordInput
            v-model="form.password"
            :placeholder="t('auth.enterYourPassword')"
            :autocomplete="settingUp ? 'new-password' : 'current-password'"
            class="w-full"
          />
        </UFormField>
        <UCheckbox
          v-if="!settingUp"
          v-model="form.rememberMe"
          :label="t('auth.rememberMe')"
          :disabled="busy"
        />
        <UButton
          class="auth-submit"
          type="submit"
          size="md"
          :label="settingUp ? t('auth.createAdministrator') : t('auth.signIn')"
          block
          :loading="busy"
        />
      </UForm>
      <template v-if="!challenge && !settingUp && configuration?.providers.length">
        <USeparator :label="t('common.or')" />
        <div class="auth-providers">
          <AuthProviderButton
            v-for="provider in configuration.providers"
            :key="provider"
            :provider="provider"
          />
        </div>
      </template>
    </div>
  </AuthLayout>
</template>
