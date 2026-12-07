<script setup lang="ts">
import type { AuthProvider } from '#shared/domain/auth'

const { t } = useLocalization()

defineProps<{ provider: AuthProvider }>()
const labels = {
  google: 'Google',
  microsoft: 'Microsoft'
}
</script>

<template>
  <UButton
    :href="'/api/auth/oauth/' + provider"
    external
    :aria-label="t('auth.continueWithProvider', { provider: labels[provider] })"
    size="md"
    color="neutral"
    variant="soft"
    class="bg-accented text-highlighted hover:bg-accented/80"
    block
  >
    <template #leading>
      <AuthProviderLogo :provider="provider" />
    </template>
    <span><span class="auth-provider-prefix">{{ t('auth.continueWithLabel') + ' ' }}</span>{{ labels[provider] }}</span>
  </UButton>
</template>
