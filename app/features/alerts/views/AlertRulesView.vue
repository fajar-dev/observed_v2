<script setup lang="ts">
import { durationLabel } from '#shared/utils/data-availability'
import { formatDateTime } from '~/core/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AlertRule } from '#shared/domain/alert-rule'

const { canCreateAlert: canWrite, canEditAlert } = useAccessPermissions()
const {
  alerts,
  loadError,
  status,
  sources,
  sourcesError,
  smtpAccountsError,
  busy,
  error,
  search,
  stateFilter,
  open,
  removeOpen,
  editing,
  evaluating,
  filtered,
  edit,
  indicator,
  evaluate,
  remove,
  menu
} = provideAlertRules()
const { page, limit, total, items: pageItems } = useListPagination(filtered, [search, stateFilter])
const columns: TableColumn<AlertRule>[] = [
  {
    id: 'state',
    header: 'State',
    meta: {
      class: {
        th: 'w-compact',
        td: 'whitespace-nowrap'
      }
    }
  },
  {
    accessorKey: 'name',
    header: 'Alert rule',
    meta: {
      class: {
        th: 'w-full',
        td: 'min-w-field'
      }
    }
  },
  {
    id: 'condition',
    header: 'Condition',
    meta: { class: { td: 'whitespace-nowrap' } }
  },
  {
    id: 'email',
    header: 'Email',
    meta: { class: { td: 'min-w-field-sm' } }
  },
  {
    id: 'evaluation',
    header: 'Last evaluation',
    meta: { class: { td: 'whitespace-nowrap' } }
  },
  {
    id: 'actions',
    header: 'Actions',
    meta: {
      class: {
        th: 'w-compact text-right',
        td: 'w-compact text-right'
      }
    }
  }
]
const operatorSymbols = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤'
}
const reducerLabels = {
  last: 'Last',
  mean: 'Mean',
  min: 'Min',
  max: 'Max'
}

function duration(seconds: number) {
  if (seconds >= 3600 && seconds % 3600 === 0) {
    return `${seconds / 3600}h`
  }

  if (seconds >= 60 && seconds % 60 === 0) {
    return `${seconds / 60}m`
  }

  return `${seconds}s`
}

function recipientLabels(rule: AlertRule) {
  return rule.emailRecipients?.join(', ') ?? ''
}

useErrorToast(
  () =>
    loadError.value
    || sourcesError.value
    || smtpAccountsError.value
    || (!open.value && !removeOpen.value ? error.value : '')
)

useDataSourceRequirement(canWrite)
</script>

<template>
  <ApplicationPage
    compact
    icon="i-lucide-bell"
    title="Alerts"
    description="Manage alert rules and email notifications."
  >
    <template #actions>
      <UButton
        v-if="canWrite"
        size="sm"
        label="New alert rule"
        icon="i-lucide-plus"
        :disabled="!sources.length"
        @click="edit()"
      />
    </template>
    <div class="toolbar">
      <UInput
        v-model="search"
        size="sm"
        icon="i-lucide-search"
        placeholder="Search alert rules"
        aria-label="Search alert rules"
        class="w-full sm:max-w-search"
      /><USelect
        v-model="stateFilter"
        placeholder="Filter by state"
        size="sm"
        :items="[{ label: 'All states', value: 'all' }, { label: 'Firing', value: 'firing' }, { label: 'Normal', value: 'normal' }, { label: 'Pending', value: 'pending' }, { label: 'No data', value: 'no_data' }, { label: 'Error', value: 'error' }, { label: 'Paused', value: 'paused' }]"
        aria-label="Filter alert state"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !alerts.length"
      class="h-field-sm"
    />
    <UEmpty
      v-else-if="!filtered.length && !loadError"
      variant="naked"
      :title="alerts.length ? 'No matching rules' : 'Create your first alert'"
      :description="alerts.length ? 'Try a different search or filter.' : 'Monitor readings and missing data.'"
      :actions="alerts.length || !canWrite ? [] : [{ label: 'Create alert rule', icon: 'i-lucide-plus', size: 'sm', disabled: !sources.length, onClick: () => edit() }]"
      icon="i-lucide-bell-ring"
      size="sm"
      class="surface py-space-lg"
    />
    <ContentPanel v-else>
      <UTable
        :data="pageItems"
        :columns="columns"
      >
        <template #state-cell="{ row }">
          <UBadge
            :label="indicator(row.original).label"
            :color="indicator(row.original).color"
            variant="subtle"
          />
        </template>
        <template #name-cell="{ row }">
          <button
            class="block max-w-summary truncate text-left text-sm font-medium text-highlighted hover:text-primary"
            :title="row.original.summary || row.original.name"
            @click="canEditAlert(row.original.id) ? edit(row.original) : undefined"
          >
            {{ row.original.name }}
          </button>
          <p class="mt-space-xs flex items-center gap-space-sm text-xs text-muted">
            <span>{{ sources.find(source => source.id === row.original.dataSourceId)?.name ?? 'Unavailable data source' }}</span>
            <span
              v-if="row.original.severity"
              class="capitalize"
            >· {{ row.original.severity }}</span>
          </p>
        </template>
        <template #condition-cell="{ row }">
          <p class="text-sm text-highlighted">
            <template v-if="row.original.condition === 'no_data'">
              No data for {{ durationLabel(row.original.noDataFor!) }}
            </template>
            <template v-else>
              {{ reducerLabels[row.original.reducer] }} {{ operatorSymbols[row.original.operator] }}
              {{ row.original.threshold.toLocaleString('en') }}
            </template>
          </p>
          <p class="mt-space-xs text-xs text-muted">
            Every {{ duration(row.original.interval) }} ·
            {{ row.original.pendingFor ? 'For ' + duration(row.original.pendingFor) : 'Immediate' }}
          </p>
        </template>
        <template #email-cell="{ row }">
          <p
            class="flex items-center gap-space-sm text-sm text-muted"
            :title="recipientLabels(row.original)"
          >
            <UIcon
              name="i-lucide-mail"
              class="size-icon-xs shrink-none"
            />
            <span
              class="max-w-field-sm truncate"
            >{{ recipientLabels(row.original) || 'In-app only' }}</span>
          </p>
          <p
            v-if="row.original.muteUntil && Date.parse(row.original.muteUntil) > Date.now()"
            class="mt-space-xs text-xs text-muted"
            :title="'Muted until ' + formatDateTime(row.original.muteUntil)"
          >
            Notifications muted
          </p>
        </template>
        <template #evaluation-cell="{ row }">
          <template v-if="row.original.evaluation">
            <div class="flex items-center gap-space-sm">
              <span
                class="text-sm font-medium tabular-nums text-highlighted"
              >{{ row.original.evaluation.value === null ? '—' : row.original.condition === 'no_data' ? durationLabel(row.original.evaluation.value) : row.original.evaluation.value.toLocaleString('en', { maximumSignificantDigits: 4 }) }}</span>
              <UTooltip
                v-if="row.original.evaluation.message || row.original.evaluation.deliveryError"
                :text="row.original.evaluation.message || row.original.evaluation.deliveryError"
              >
                <UIcon
                  name="i-lucide-circle-alert"
                  class="size-icon-sm text-error"
                  :aria-label="row.original.evaluation.message || row.original.evaluation.deliveryError"
                />
              </UTooltip>
            </div>
            <time
              :datetime="row.original.evaluation.time"
              :title="formatDateTime(row.original.evaluation.time)"
              class="mt-space-xs block text-xs text-muted"
            >{{ formatDateTime(row.original.evaluation.time, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }}</time>
          </template>
          <span
            v-else
            class="text-xs text-dimmed"
          >Not evaluated</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex items-center justify-end gap-space-xs">
            <UTooltip
              v-if="canEditAlert(row.original.id)"
              text="Evaluate now"
            >
              <UButton
                size="sm"
                icon="i-lucide-play"
                aria-label="Evaluate now"
                color="neutral"
                variant="ghost"
                :loading="evaluating === row.original.id"
                :disabled="busy"
                @click="evaluate(row.original)"
              />
            </UTooltip>
            <UDropdownMenu
              :items="menu(row.original)"
              :content="{ align: 'end' }"
            >
              <UButton
                size="sm"
                icon="i-lucide-ellipsis-vertical"
                aria-label="Alert actions"
                color="neutral"
                variant="ghost"
              />
            </UDropdownMenu>
          </div>
        </template>
      </UTable>
    </ContentPanel>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <AlertRuleEditor />
    <AlertHistoryDrawer />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="alert rule"
      :label="editing?.name ?? 'alert rule'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
