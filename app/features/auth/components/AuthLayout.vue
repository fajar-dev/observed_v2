<script setup lang="ts">
const { t } = useLocalization()
</script>

<template>
  <main class="auth-layout">
    <header class="auth-brand">
      <ApplicationBrand />
      <span
        class="border-s border-default ps-space-lg text-heading font-medium tracking-tight text-highlighted"
      >Observed</span>
    </header>
    <div class="auth-theme flex items-center gap-space-xs">
      <AppearanceMenu /><LanguageMenu />
    </div>
    <aside
      class="auth-story"
      :aria-label="t('auth.aboutObserved')"
    >
      <div class="auth-story-content">
        <p class="auth-eyebrow">
          {{ t('auth.customDashboards') }}
        </p>
        <h2 class="auth-headline">
          {{ t('auth.yourData') }}<br><span
            class="text-primary"
          >{{ t('auth.yourDashboards') }}</span>
        </h2>
        <p class="auth-story-description">
          {{ t('auth.buildCustomDashboardsWithInfluxdbData')
          }}<br>{{ t('auth.exploreTrendsAndGetEmailAlertsWhenConditionsChange') }}
        </p>
        <AuthIllustration />
      </div>
      <ul class="auth-features">
        <li>
          <UIcon
            name="i-lucide-database"
            class="size-icon-sm text-primary"
          /><span>{{ t('auth.influxdbData') }}</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-chart-no-axes-combined"
            class="size-icon-sm text-primary"
          /><span>{{ t('auth.customDashboards') }}</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-mail"
            class="size-icon-sm text-primary"
          /><span>{{ t('auth.emailAlertsLabel') }}</span>
        </li>
      </ul>
    </aside>
    <section
      class="auth-entry"
      aria-labelledby="auth-title"
    >
      <div class="auth-form-container">
        <slot />
      </div>
    </section>
  </main>
</template>
