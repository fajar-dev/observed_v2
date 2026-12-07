<script setup lang="ts">
import { formatDate } from '~/shared/utils/date-time'

import type { DashboardSummary } from '#shared/domain/catalog'

const { t } = useLocalization()

defineProps<{ dashboard: DashboardSummary }>()
</script>

<template>
  <NuxtLink
    :to="'/dashboards/' + dashboard.id"
    :aria-label="dashboard.name"
    class="flex min-w-none items-center gap-space-lg px-space-lg py-space-md hover:bg-muted"
  >
    <UIcon
      name="i-lucide-layout-dashboard"
      class="size-icon-md shrink-none text-primary"
    />
    <div class="min-w-none flex-fill">
      <p class="truncate text-sm font-semibold text-highlighted">{{ dashboard.name }}</p>
      <p
        v-if="dashboard.description"
        :title="dashboard.description"
        class="mt-space-xs truncate text-xs text-muted"
      >{{ dashboard.description }}</p>
      <p class="mt-space-xs truncate text-xs text-dimmed">
        {{ dashboard.folder || t('overview.general') }} · {{ dashboard.panelCount }}
        {{ dashboard.panelCount === 1 ? 'panel' : 'panels' }}
      </p>
    </div>
    <time
      :datetime="dashboard.updatedAt"
      class="hidden shrink-none text-xs text-dimmed sm:block"
    >{{ formatDate(dashboard.updatedAt, { month: 'short', day: 'numeric', year: 'numeric' }) }}</time>
    <UIcon
      name="i-lucide-arrow-up-right"
      class="size-icon-sm shrink-none text-dimmed"
    />
  </NuxtLink>
</template>
