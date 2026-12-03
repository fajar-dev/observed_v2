<template>
  <main class="auth-layout">
    <header class="auth-brand">
      <ApplicationBrand />
      <span
        class="border-s border-default ps-space-lg text-heading font-medium tracking-tight text-highlighted"
      >Observed</span>
    </header>
    <UColorModeButton
      class="auth-theme"
      color="neutral"
      variant="ghost"
      aria-label="Change appearance"
    />
    <aside
      class="auth-story"
      aria-label="About Observed"
    >
      <div class="auth-story-content">
        <p class="auth-eyebrow">
          Custom dashboards
        </p>
        <h2 class="auth-headline">
          Your data.<br><span class="text-primary">Your dashboards.</span>
        </h2>
        <p class="auth-story-description">
          Build custom dashboards with InfluxDB data.<br>Explore trends and get email alerts when
          conditions change.
        </p>
        <AuthIllustration />
      </div>
      <ul class="auth-features">
        <li>
          <UIcon
            name="i-lucide-database"
            class="size-icon-sm text-primary"
          /><span>InfluxDB data</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-chart-no-axes-combined"
            class="size-icon-sm text-primary"
          /><span>Custom dashboards</span>
        </li>
        <li>
          <UIcon
            name="i-lucide-mail"
            class="size-icon-sm text-primary"
          /><span>Email alerts</span>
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
