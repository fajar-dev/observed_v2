<script setup lang="ts">
const { t } = useLocalization()

const {
  greeting,
  canWrite,
  hasDataSources,
  dashboardsStatus,
  dashboardsError,
  refreshDashboards,
  recent,
  summaries
} = useOverview()
const quickAccessItems = computed(() => [
  ...(canWrite.value
    ? [
        {
          get label() {
            return t('overview.newDashboard')
          },
          disabled: !hasDataSources.value,
          icon: 'i-lucide-layout-dashboard',
          to: '/dashboards/new'
        }
      ]
    : []),
  ...(canWrite.value
    ? [
        {
          get label() {
            return t('overview.newAlertRule')
          },
          icon: 'i-lucide-bell-plus',
          to: '/alerts?new=1',
          disabled: !hasDataSources.value
        }
      ]
    : [])
])
usePageSeo(
  () => t('overview.overview'),
  () => t('overview.savedDashboardsAndMonitoringSummariesInObserved')
)
</script>

<template>
  <ApplicationPage :title="greeting">
    <template #header>
      <ContentToolbar
        :title="greeting"
        :description="t('overview.openYourDashboardsAndReviewMonitoringSummaries')"
      >
        <UDropdownMenu
          v-if="quickAccessItems.length"
          :items="quickAccessItems"
          :content="{ align: 'end' }"
        >
          <UButton
            :label="t('overview.quickAccess')"
            icon="i-lucide-plus"
            trailing-icon="i-lucide-chevron-down"
            size="sm"
          />
        </UDropdownMenu>
      </ContentToolbar>
    </template>
    <div class="space-y-space-lg">
      <section
        v-if="summaries.length"
        :aria-label="t('overview.monitoringSummary')"
        class="grid gap-space-md"
        :class="[summaries.length > 1 ? 'grid-cols-pair' : undefined, summaries.length === 4 ? 'lg:grid-cols-quartet' : summaries.length === 3 ? 'lg:grid-cols-trio' : undefined]"
      >
        <UCard
          v-for="item in summaries"
          :key="item.label"
          class="bg-linear-to-t from-primary/5 to-default dark:from-primary/10 dark:to-elevated"
        >
          <div class="flex items-center justify-between gap-space-md">
            <p class="text-xs font-medium text-muted">
              {{ item.label }}
            </p>
            <UIcon
              :name="item.icon"
              class="size-icon-sm shrink-none text-dimmed"
            />
          </div>
          <USkeleton
            v-if="item.loading"
            class="mt-space-md h-control-sm w-compact"
          />
          <p
            v-else
            class="mt-space-sm font-heading text-title font-semibold tabular-nums text-highlighted"
          >
            {{ item.failed ? '—' : item.value.toLocaleString(getFormattingLocale()) }}
          </p>
          <p class="mt-space-xs text-xs text-muted">
            {{ item.failed ? t('overview.temporarilyUnavailable') : item.hint }}
          </p>
        </UCard>
      </section>
      <ContentPanel
        :title="t('overview.recentDashboards')"
        role="region"
        :aria-label="t('overview.recentDashboards')"
      >
        <template #actions>
          <UButton
            :label="t('overview.browseAll')"
            to="/dashboards"
            color="neutral"
            variant="ghost"
            size="sm"
            trailing-icon="i-lucide-arrow-right"
          />
        </template>
        <USkeleton
          v-if="dashboardsStatus === 'pending' && !recent.length"
          class="m-space-lg h-compact"
        />
        <div
          v-else-if="dashboardsError && !recent.length"
          class="flex flex-wrap items-center justify-between gap-space-md p-space-lg"
        >
          <p class="text-sm text-muted">
            {{ t('overview.dashboardsAreUnavailable') }}
          </p>
          <UButton
            :label="t('overview.tryAgain')"
            color="neutral"
            variant="soft"
            size="sm"
            @click="refreshDashboards()"
          />
        </div>
        <div
          v-else-if="!recent.length"
          class="flex flex-wrap items-center justify-between gap-space-md p-space-lg"
        >
          <p class="text-sm text-muted">
            {{ t('overview.noDashboardsYet') }}
          </p>
        </div>
        <ul
          v-else
          class="divide-y divide-default"
        >
          <li
            v-for="dashboard in recent"
            :key="dashboard.id"
          >
            <OverviewDashboardLink :dashboard="dashboard" />
          </li>
        </ul>
      </ContentPanel>
    </div>
  </ApplicationPage>
</template>
