<script setup lang="ts">
import type { AuthProvider } from '#shared/domain/auth'

const { t } = useLocalization()
defineProps<{
  providers: AuthProvider[]
  linked: AuthProvider[]
}>()
const labels = {
  google: 'Google',
  microsoft: 'Microsoft'
}
</script>

<template>
  <ContentPanel :title="t('auth.signInMethods')">
    <div class="space-y-space-md p-space-lg">
      <p class="text-xs leading-relaxed text-muted">
        {{ t('auth.linkAccountDescription') }}
      </p>
      <div class="space-y-space-sm">
        <div
          v-for="provider in providers"
          :key="provider"
          class="flex flex-wrap items-center gap-space-md rounded-lg bg-muted/60 p-space-md"
        >
          <div
            class="flex size-control-lg shrink-none items-center justify-center rounded-md bg-default"
          >
            <AuthProviderLogo :provider="provider" />
          </div>
          <div class="min-w-none flex-fill">
            <p class="text-sm font-medium text-highlighted">
              {{ labels[provider] }}
            </p>
            <p class="mt-space-xxs text-xs text-muted">
              {{ linked.includes(provider) ? t('auth.accountConnected') : t('auth.notLinked') }}
            </p>
          </div>
          <UBadge
            v-if="linked.includes(provider)"
            :label="t('auth.linked')"
            icon="i-lucide-check"
            color="success"
            variant="soft"
            size="sm"
          />
          <UButton
            v-else
            :href="'/api/auth/oauth/' + provider + '?link=1'"
            external
            :label="t('auth.linkAccount')"
            :aria-label="provider === 'google' ? t('auth.linkGoogle') : t('auth.linkMicrosoft')"
            icon="i-lucide-link-2"
            color="primary"
            variant="soft"
            size="sm"
          />
        </div>
      </div>
    </div>
  </ContentPanel>
</template>
