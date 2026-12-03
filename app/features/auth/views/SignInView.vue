<script setup lang="ts">
import { authenticatorCodeSchema, mfaProofSchema } from '#shared/domain/mfa'
import { z } from 'zod'
import { signInSchema, setupSchema } from '#shared/domain/auth'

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
usePageSeo(() => (settingUp.value ? 'Initial setup' : 'Sign in'))
useNotice(() => {
  const message = loadError.value || error.value

  return message
    ? {
        title: loadError.value
          ? 'Could not load sign-in options'
          : settingUp.value
            ? 'Setup failed'
            : 'Sign-in failed',
        description: typeof message === 'string' ? message : apiErrorMessage(message),
        color: 'error'
      }
    : undefined
})

useNotice(() =>
  route.query.error === 'oauth'
    ? {
        title: 'Could not sign in',
        description:
          'Try again or contact an administrator. To use an existing account, link this sign-in method from Profile first.',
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
          {{ challenge ? 'Verify your sign-in' : settingUp ? 'Set up Observed' : 'Welcome back.' }}
        </h1>
        <p class="auth-form-description">
          {{ challenge ? recovery ? 'Use one of your saved recovery codes.' : 'Enter the code from your authenticator app.' : settingUp ? 'Create the first administrator account for Observed.' : 'Sign in to access your dashboards.' }}
        </p>
      </div>
      <UForm
        v-if="challenge"
        :schema="z.object({ code: recovery ? mfaProofSchema : authenticatorCodeSchema })"
        :state="verification"
        class="auth-form"
        @submit="verify"
      >
        <UFormField
          name="code"
          :label="recovery ? 'Recovery code' : 'Authenticator code'"
          required
        >
          <UInput
            v-if="recovery"
            v-model="verification.code"
            placeholder="xxxxx-xxxxx-xxxxx-xxxxx"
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
          label="Verify and sign in"
          block
          :loading="busy"
        />
        <div class="flex flex-wrap items-center justify-between gap-space-sm">
          <UButton
            :label="recovery ? 'Use authenticator' : 'Use a recovery code'"
            color="neutral"
            variant="link"
            size="sm"
            :disabled="busy"
            @click="recovery=!recovery; verification.code=''"
          />
          <UButton
            label="Back to sign in"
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
        :schema="settingUp ? setupSchema : signInSchema"
        :state="form"
        class="auth-form"
        :class="settingUp ? 'auth-form-setup' : undefined"
        @submit="submit"
      >
        <UFormField
          v-if="settingUp"
          name="name"
          label="Name"
          required
        >
          <UInput
            v-model="form.name"
            placeholder="Your name"
            autocomplete="name"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="email"
          label="Email"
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
          label="Password"
          :help="settingUp ? 'At least 12 characters.' : undefined"
          required
        >
          <PasswordInput
            v-model="form.password"
            placeholder="Enter your password"
            :autocomplete="settingUp ? 'new-password' : 'current-password'"
            class="w-full"
          />
        </UFormField>
        <UCheckbox
          v-if="!settingUp"
          v-model="form.rememberMe"
          label="Remember me"
          :disabled="busy"
        />
        <UButton
          class="auth-submit"
          type="submit"
          size="md"
          :label="settingUp ? 'Create administrator' : 'Sign in'"
          block
          :loading="busy"
        />
      </UForm>
      <template v-if="!challenge && !settingUp && configuration?.providers.length">
        <USeparator label="OR" />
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
