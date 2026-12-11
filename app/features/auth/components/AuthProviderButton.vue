<script setup lang="ts">
import type { AuthProviderOption } from '#shared/domain/auth-provider'

const { t } = useLocalization()
defineProps<{ provider: AuthProviderOption }>()
</script>

<template>
  <UButton
    :href="'/api/auth/sso/' + provider.id"
    external
    :aria-label="t('auth.continueWithProvider', { provider: provider.name })"
    size="md"
    color="neutral"
    variant="soft"
    class="bg-accented text-highlighted hover:bg-accented/80"
    block
  >
    <template #leading>
      <AuthProviderLogo :provider="provider.kind" />
    </template>
    <span><span class="auth-provider-prefix">{{ t('auth.continueWithLabel') + ' ' }}</span>{{ provider.name }}</span>
  </UButton>
</template>
