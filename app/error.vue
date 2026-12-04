<script setup lang="ts">
import type { NuxtError } from '#app'

const { t } = useLocalization()

const props = defineProps<{ error: NuxtError }>()
const documentation = isDocumentationRoute(useRequestURL().pathname)
const missing = computed(() => props.error.statusCode === 404)
const forbidden = computed(() => props.error.statusCode === 403)
usePageSeo(() =>
  missing.value
    ? t('common.pageNotFound')
    : forbidden.value
      ? t('common.accessDenied')
      : t('common.unableToLoadPage')
)
</script>

<template>
  <UApp>
    <main class="flex min-h-dvh items-center justify-center bg-default p-space-xl text-default">
      <div class="max-w-summary text-center">
        <p class="font-mono text-status tracking-tight text-dimmed">
          {{ error.statusCode || 500 }}
        </p>
        <h1 class="mt-space-sm text-title font-semibold tracking-tight text-highlighted">
          {{ missing ? t('common.pageNotFound') : forbidden ? t('common.accessDenied') : t('common.unableToLoadThisPage') }}
        </h1>
        <p class="mt-space-sm text-sm text-muted">
          {{ missing ? t('common.thePageYouAreLookingForDoesNotExist') : forbidden ? t('common.youDoNotHavePermissionToViewThisPageAskAnAdministratorFor') : t('common.pleaseTryAgainOrReturnToTheOverview') }}
        </p>
        <UButton
          size="sm"
          :label="documentation ? t('common.backToDocumentation') : t('common.backToOverview')"
          color="neutral"
          variant="ghost"
          class="mt-space-xl"
          @click="clearError({ redirect: documentation ? '/docs' : '/' })"
        />
      </div>
    </main>
  </UApp>
</template>
