<script setup lang="ts">
const { t } = useLocalization()

const {
  greeting,
  isAdmin,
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
      <header
        class="relative mx-space-lg mt-space-lg overflow-hidden rounded-xl border border-primary/15 bg-primary lg:mx-space-xl"
      >
        <img
          src="/images/overview-bridge-sensors.jpg"
          alt=""
          class="absolute inset-none h-full w-full object-cover object-overview-focus"
        >
        <div class="absolute inset-none bg-linear-to-r from-primary via-primary/85 to-primary/20" />
        <div
          class="relative flex min-w-none flex-wrap items-center justify-between gap-space-lg p-space-xl"
        >
          <div class="min-w-none flex-fill">
            <h1
              :title="greeting"
              class="line-clamp-summary break-words font-heading text-title font-semibold leading-tight text-inverted"
            >
              {{ greeting }}
            </h1>
            <p class="mt-space-sm text-sm leading-relaxed text-inverted/85">
              {{ t('overview.openYourDashboardsAndReviewMonitoringSummaries') }}
            </p>
          </div>
          <div class="flex min-w-none flex-wrap gap-space-sm">
            <UButton
              v-if="recent[0]"
              :label="t('overview.openDashboard')"
              :to="'/dashboards/' + recent[0].id"
              trailing-icon="i-lucide-arrow-up-right"
              size="sm"
              color="neutral"
              class="bg-default text-primary hover:bg-muted"
            />
            <UDropdownMenu
              v-if="quickAccessItems.length"
              :items="quickAccessItems"
              :content="{ align: 'end' }"
            >
              <UButton
                :label="t('overview.quickAccess')"
                icon="i-lucide-plus"
                trailing-icon="i-lucide-chevron-down"
                color="neutral"
                variant="soft"
                size="sm"
                class="bg-default/90 text-primary hover:bg-default"
              />
            </UDropdownMenu>
          </div>
        </div>
      </header>
    </template>
    <section
      :aria-label="t('overview.monitoringSummary')"
      class="grid gap-space-md sm:grid-cols-trio"
    >
      <NuxtLink
        v-for="(item, index) in summaries"
        :key="item.label"
        :to="item.to"
        class="min-w-none rounded-xl focus-visible:outline-primary"
        :aria-label="item.label"
      >
        <UCard
          :data-overview-summary="item.label"
          :ui="{ body: 'p-space-xl sm:p-space-xl' }"
          class="bg-linear-to-t from-primary/5 to-default dark:from-primary/10 dark:to-elevated"
        >
          <div class="flex items-start justify-between gap-space-md">
            <div class="min-w-none">
              <p class="text-sm font-medium text-muted">{{ item.label }}</p>
              <USkeleton
                v-if="item.loading"
                class="mt-space-md h-control-sm w-compact"
              />
              <p
                v-else
                class="mt-space-sm font-heading text-title font-semibold tabular-nums"
                :class="item.attention ? 'text-error' : 'text-primary'"
              >{{ item.failed ? '—' : item.value.toLocaleString(getFormattingLocale()) }}</p>
            </div>
            <span
              class="flex size-control-xs shrink-none items-center justify-center rounded-lg bg-primary/10 text-primary"
            >
              <UIcon
                :name="index === 0 ? 'i-lucide-layout-dashboard' : index === 1 ? 'i-lucide-activity' : 'i-lucide-bell-ring'"
                class="size-icon-sm"
              />
            </span>
          </div>
          <p
            class="mt-space-xs text-xs text-muted"
          >{{ item.failed ? t('overview.temporarilyUnavailable') : item.hint }}</p>
        </UCard>
      </NuxtLink>
    </section>
    <section
      role="region"
      :aria-label="t('overview.recentDashboards')"
      class="min-w-none space-y-space-lg"
    >
      <div
        v-if="recent.length"
        class="flex flex-wrap items-start justify-between gap-space-md"
      >
        <div class="min-w-none">
          <h2 class="font-heading text-heading font-semibold text-highlighted">
            {{ t('overview.recentDashboards') }}
          </h2>
          <p
            v-if="recent.length"
            class="mt-space-xs text-xs leading-relaxed text-muted"
          >
            {{ t('overview.recentDashboardHint') }}
          </p>
        </div>
        <UButton
          v-if="recent.length"
          :label="t('overview.browseAll')"
          to="/dashboards"
          color="neutral"
          variant="ghost"
          size="sm"
          trailing-icon="i-lucide-arrow-right"
        />
      </div>
      <USkeleton
        v-if="dashboardsStatus === 'pending' && !recent.length"
        class="h-chart"
      />
      <UCard v-else-if="dashboardsError && !recent.length">
        <div class="flex flex-wrap items-center justify-between gap-space-md">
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
      </UCard>
      <OverviewEmptyDashboards
        v-else-if="!recent.length"
        :can-write="canWrite"
        :is-admin="isAdmin"
        :has-data-sources="hasDataSources"
      />
      <ul
        v-else
        class="grid gap-space-lg"
        :class="recent.length > 1 ? 'lg:grid-cols-pair' : undefined"
      >
        <li
          v-for="dashboard in recent"
          :key="dashboard.id"
          class="min-w-none"
        >
          <OverviewDashboardLink :dashboard="dashboard" />
        </li>
      </ul>
    </section>
  </ApplicationPage>
</template>
