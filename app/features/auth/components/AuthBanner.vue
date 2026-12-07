<script setup lang="ts">
const { t } = useLocalization()
defineProps<{ company?: string }>()
</script>

<template>
  <aside
    class="auth-story"
    :aria-label="t('auth.aboutObserved')"
  >
    <div class="relative z-raised flex items-start justify-between gap-space-lg">
      <span
        v-if="company"
        class="shrink-none rounded-full border border-white/25 px-space-md py-space-xs text-xs tracking-wide text-white/80"
      >
        {{ company }}</span>
    </div>
    <div class="auth-story-content">
      <h2 class="auth-headline">
        {{ t('auth.structureHealthHeadline')
        }}<br><span>{{ t('auth.monitoringSystemHeadline') }}</span>
      </h2>
      <p class="auth-story-description">
        {{ t('auth.visualizeSensorReadings') }} {{ t('auth.monitoringAlertsDescription') }}
      </p>
      <AuthSignalPreview />
    </div>
  </aside>
</template>
