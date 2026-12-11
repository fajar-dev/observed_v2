<script setup lang="ts">
import type { AuthProvider } from '#shared/domain/auth'
import type { AuthProviderOption } from '#shared/domain/auth-provider'

const { t } = useLocalization()
defineProps<{
  providers: AuthProviderOption[]
  linked: AuthProvider[]
}>()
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
          :key="provider.id"
          class="flex flex-wrap items-center gap-space-md rounded-lg bg-muted/60 p-space-md"
        >
          <div
            class="flex size-control-lg shrink-none items-center justify-center rounded-md bg-default"
          >
            <AuthProviderLogo :provider="provider.kind" />
          </div>
          <div class="min-w-none flex-fill">
            <p class="text-sm font-medium text-highlighted">
              {{ provider.name }}
            </p>
            <p class="mt-space-xxs text-xs text-muted">
              {{ linked.includes(provider.id) ? t('auth.accountConnected') : t('auth.notLinked') }}
            </p>
          </div>
          <UBadge
            v-if="linked.includes(provider.id)"
            :label="t('auth.linked')"
            icon="i-lucide-check"
            color="success"
            variant="soft"
            size="sm"
          />
          <UButton
            v-else
            :href="'/api/auth/sso/' + provider.id + '?link=1'"
            external
            :label="t('auth.linkAccount')"
            :aria-label="t('auth.linkProvider', { provider: provider.name })"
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
