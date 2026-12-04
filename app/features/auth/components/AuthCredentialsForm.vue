<script setup lang="ts">
import { signInSchema, setupSchema } from '#shared/domain/auth'
import type { SignInFormState } from '../domain/auth-form'

const props = defineProps<{
  settingUp?: boolean
  busy: boolean
}>()
const emit = defineEmits<{ submit: [] }>()
const email = defineModel<string>('email', { required: true })
const password = defineModel<string>('password', { required: true })
const name = defineModel<string>('name', { required: true })
const rememberMe = defineModel<boolean>('rememberMe', { required: true })
const state = computed<SignInFormState>(() => ({
  email: email.value,
  password: password.value,
  name: name.value,
  rememberMe: rememberMe.value
}))
const { t } = useLocalization()
const localizedSchema = useLocalizedSchema()
</script>

<template>
  <UForm
    novalidate
    :schema="localizedSchema(props.settingUp ? setupSchema : signInSchema)"
    :state="state"
    class="auth-form"
    :class="props.settingUp ? 'auth-form-setup' : undefined"
    @submit="emit('submit')"
  >
    <UFormField
      v-if="props.settingUp"
      name="name"
      :label="t('auth.name')"
      required
    >
      <UInput
        v-model="name"
        :placeholder="t('auth.yourName')"
        autocomplete="name"
        :disabled="props.busy"
        class="w-full"
      />
    </UFormField>
    <UFormField
      name="email"
      :label="t('auth.email')"
      required
    >
      <UInput
        v-model="email"
        placeholder="you@company.com"
        type="email"
        autocomplete="username"
        :disabled="props.busy"
        class="w-full"
      />
    </UFormField>
    <UFormField
      class="auth-field-password"
      name="password"
      :label="t('auth.password')"
      :help="props.settingUp ? t('auth.atLeast12Characters') : undefined"
      required
    >
      <PasswordInput
        v-model="password"
        :placeholder="t('auth.enterYourPassword')"
        :autocomplete="props.settingUp ? 'new-password' : 'current-password'"
        :disabled="props.busy"
        class="w-full"
      />
    </UFormField>
    <UCheckbox
      v-if="!props.settingUp"
      v-model="rememberMe"
      :label="t('auth.rememberMe')"
      :disabled="props.busy"
    />
    <UButton
      class="auth-submit"
      type="submit"
      size="md"
      :label="props.settingUp ? t('auth.createAdministrator') : t('auth.signIn')"
      block
      :loading="props.busy"
    />
  </UForm>
</template>
