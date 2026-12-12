<script setup lang="ts">
defineProps<{
  canWrite: boolean
  isAdmin: boolean
  hasDataSources: boolean
}>()
const { t } = useLocalization()
</script>

<template>
  <UCard
    class="bg-linear-to-br from-primary/5 via-default to-default"
    :ui="{ body: 'p-space-xl sm:p-space-section' }"
  >
    <div class="grid items-center gap-space-section lg:grid-cols-pair">
      <div class="min-w-none">
        <p class="mb-space-md text-xs font-semibold uppercase tracking-wide text-primary">
          {{ t('overview.getStarted') }}
        </p>
        <h3
          class="max-w-summary break-words font-heading text-title font-semibold text-highlighted"
        >
          {{ canWrite ? t('overview.createFirstMonitoringDashboard') : t('overview.noDashboardsYet') }}
        </h3>
        <p class="mt-space-md max-w-summary text-sm leading-relaxed text-muted">
          {{ !canWrite ? t('overview.waitingForTeam') : hasDataSources ? t('overview.sourcesConfiguredStartDashboard') : isAdmin ? t('overview.connectSourceToStart') : t('overview.askAdminForSource') }}
        </p>
        <div
          v-if="canWrite && (hasDataSources || isAdmin)"
          class="mt-space-xl flex flex-wrap gap-space-sm"
        >
          <template v-if="hasDataSources">
            <UButton
              :label="t('overview.createDashboard')"
              to="/dashboards/new"
              size="sm"
            />
            <UButton
              :label="t('overview.importDashboard')"
              to="/dashboards?import=1"
              color="neutral"
              variant="outline"
              size="sm"
            />
          </template>
          <UButton
            v-else
            :label="t('overview.addDataSource')"
            to="/settings"
            size="sm"
          />
        </div>
      </div>
      <ol
        v-if="canWrite"
        class="space-y-space-md"
        :aria-label="t('overview.setupProgress')"
      >
        <li class="rounded-lg border border-default bg-default p-space-lg">
          <div class="flex items-center justify-between gap-space-sm">
            <p class="text-sm font-medium text-highlighted">
              {{ t('overview.configureSourceStep') }}
            </p>
            <UBadge
              :label="hasDataSources ? t('overview.configured') : t('overview.nextStep')"
              :color="hasDataSources ? 'primary' : 'neutral'"
              variant="subtle"
              size="sm"
            />
          </div>
          <p class="mt-space-xs text-xs text-muted">
            {{ t('overview.sourceStepHint') }}
          </p>
        </li>
        <li class="rounded-lg border border-default bg-default p-space-lg">
          <div class="flex items-center justify-between gap-space-sm">
            <p class="text-sm font-medium text-highlighted">
              {{ t('overview.createDashboardStep') }}
            </p>
            <UBadge
              :label="hasDataSources ? t('overview.nextStep') : t('overview.notStarted')"
              color="neutral"
              variant="subtle"
              size="sm"
            />
          </div>
          <p class="mt-space-xs text-xs text-muted">
            {{ t('overview.dashboardStepHint') }}
          </p>
        </li>
      </ol>
    </div>
  </UCard>
</template>
