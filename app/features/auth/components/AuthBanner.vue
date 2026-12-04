<script setup lang="ts">
const { t } = useLocalization()
defineProps<{ company?: string }>()
</script>

<template>
  <aside
    class="auth-story"
    :aria-label="t('auth.aboutObserved')"
  >
    <div class="auth-story-content">
      <p
        v-if="company"
        class="auth-eyebrow"
      >
        {{ company }}
      </p>
      <h2 class="auth-headline">
        {{ t('auth.structureHealthHeadline')
        }}<br><span>{{ t('auth.monitoringSystemHeadline') }}</span>
      </h2>
      <p class="auth-story-description">
        {{ t('auth.visualizeSensorReadings') }} {{ t('auth.monitoringAlertsDescription') }}
      </p>
    </div>
    <AuthSensorCharts />
  </aside>
</template>
