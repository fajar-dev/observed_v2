<script setup lang="ts">
const { t } = useLocalization()

const {
  route,
  configuration,
  refreshConfiguration,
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
  route.query.error === 'sso'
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
  <AuthLayout :company="configuration?.company">
    <div class="auth-form-content">
      <div class="auth-form-heading">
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
      <AuthVerificationForm
        v-if="challenge"
        v-model:recovery="recovery"
        v-model:code="verification.code"
        :busy="busy"
        @submit="verify"
        @back="back"
      />
      <AuthCredentialsForm
        v-else-if="configuration"
        v-model:email="form.email"
        v-model:password="form.password"
        v-model:name="form.name"
        v-model:remember-me="form.rememberMe"
        :setting-up="settingUp"
        :busy="busy"
        @submit="submit"
      />
      <UButton
        v-else-if="loadError"
        :label="t('overview.tryAgain')"
        color="neutral"
        variant="soft"
        size="md"
        block
        @click="refreshConfiguration()"
      />
      <div
        v-else
        class="space-y-space-lg"
        role="status"
        :aria-label="t('auth.loadingSignInOptions')"
      >
        <USkeleton class="h-control-md w-full" /><USkeleton class="h-control-md w-full" /><USkeleton
          class="h-control-md w-full"
        />
      </div>
      <template v-if="!challenge && !settingUp && configuration?.providers.length">
        <USeparator
          class="auth-provider-separator"
          :label="t('common.or')"
        />
        <div
          class="auth-providers"
          :class="{ 'auth-providers-grid': configuration.providers.length > 2 }"
        >
          <AuthProviderButton
            v-for="provider in configuration.providers"
            :key="provider.id"
            :provider="provider"
          />
        </div>
      </template>
    </div>
  </AuthLayout>
</template>
