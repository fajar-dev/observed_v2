<script setup lang="ts">
const {
  greeting,
  canWrite,
  sources,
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
          label: 'New dashboard',
          disabled: !sources.value.length,
          icon: 'i-lucide-layout-dashboard',
          to: '/dashboards/new'
        }
      ]
    : []),
  ...(canWrite.value
    ? [
        {
          label: 'New alert rule',
          icon: 'i-lucide-bell-plus',
          to: '/alerts?new=1',
          disabled: !sources.value.length
        }
      ]
    : [])
])
usePageSeo('Overview', 'Saved dashboards and monitoring summaries in Observed.')
</script>

<template>
  <ApplicationPage :title="greeting">
    <template #header>
      <ContentToolbar
        :title="greeting"
        description="Open your dashboards and review monitoring summaries."
      >
        <UDropdownMenu
          v-if="quickAccessItems.length"
          :items="quickAccessItems"
          :content="{ align: 'end' }"
        >
          <UButton
            label="Quick access"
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
        aria-label="Monitoring summary"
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
            {{ item.failed ? '—' : item.value.toLocaleString('en') }}
          </p>
          <p class="mt-space-xs text-xs text-muted">
            {{ item.failed ? 'Temporarily unavailable' : item.hint }}
          </p>
        </UCard>
      </section>
      <ContentPanel
        title="Dashboards"
        role="region"
        aria-label="Dashboards"
      >
        <template #actions>
          <UButton
            label="Browse all"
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
            Dashboards are unavailable
          </p>
          <UButton
            label="Try again"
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
            No dashboards yet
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
