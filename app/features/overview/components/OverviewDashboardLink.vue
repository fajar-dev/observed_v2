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
    class="flex min-w-none items-center gap-space-md px-space-lg py-space-md hover:bg-muted"
  >
    <TableRecord
      :title="dashboard.name"
      :description="dashboard.description"
      class="flex-fill"
    >
      <template #metadata>
        <span
          class="mt-space-xs block max-w-summary truncate text-xs text-muted"
          :title="dashboard.folder || t('overview.general')"
        >
          {{ dashboard.folder || t('overview.general') }}
        </span>
      </template>
    </TableRecord>
    <time
      :datetime="dashboard.updatedAt"
      class="hidden shrink-none text-xs text-muted sm:block"
    >{{ formatDate(dashboard.updatedAt, { month: 'short', day: 'numeric', year: 'numeric' }) }}</time>
    <UIcon
      name="i-lucide-arrow-up-right"
      class="size-icon-sm shrink-none text-dimmed"
    />
  </NuxtLink>
</template>
