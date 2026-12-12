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
    class="group block h-full min-w-none rounded-xl focus-visible:outline-primary"
  >
    <UCard class="h-full min-w-none">
      <h3
        class="truncate text-sm font-medium text-highlighted group-hover:text-primary"
        :title="dashboard.name"
      >{{ dashboard.name }}</h3>
      <p
        v-if="dashboard.description"
        class="mt-space-xs line-clamp-summary break-words text-xs text-muted"
        :title="dashboard.description"
      >{{ dashboard.description }}</p>
      <div
        class="mt-space-sm flex min-w-none flex-wrap items-center justify-between gap-space-sm text-xs text-dimmed"
      >
        <span
          class="min-w-none flex-fill truncate"
          :title="dashboard.folder || t('overview.general')"
        >{{ dashboard.folder || t('overview.general') }}</span>
        <time
          class="shrink-none"
          :datetime="dashboard.updatedAt"
          :title="t('overview.lastUpdated')"
        >{{ formatDate(dashboard.updatedAt, { month: 'short', day: 'numeric', year: 'numeric' }) }}</time>
      </div>
    </UCard>
  </NuxtLink>
</template>
