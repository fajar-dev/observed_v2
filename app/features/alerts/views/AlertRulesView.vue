<script setup lang="ts">
import { alertStateOptions } from '../domain/alert-presentation'
import { durationLabel } from '#shared/utils/data-availability'
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AlertRuleSummary } from '#shared/domain/catalog'

const { t, translate, localizeOptions } = useLocalization()

const { canWrite } = useAuthentication()
const {
  lifecycle,
  alerts,
  loadError,
  status,
  sources,
  sourcesError,
  alertHooksError,
  busy,
  error,
  search,
  stateFilter,
  open,
  removeOpen,
  removing,
  evaluating,
  page,
  limit,
  total,
  edit,
  indicator,
  evaluate,
  remove,
  menu
} = provideAlertRules()
const columns = computed<TableColumn<AlertRuleSummary>[]>(() => [
  {
    accessorKey: 'name',
    get header() {
      return t('alerts.alertRule')
    },
    meta: {
      class: {
        th: 'w-full',
        td: 'min-w-field'
      }
    }
  },
  ...(lifecycle.value === 'deleted'
    ? [
        {
          accessorKey: 'deletedAt' as const,
          header: t('common.deletedAt')
        }
      ]
    : []),
  {
    id: 'state',
    get header() {
      return t('alerts.state')
    },
    meta: {
      class: {
        th: 'w-compact',
        td: 'whitespace-nowrap'
      }
    }
  },
  {
    id: 'condition',
    get header() {
      return t('alerts.condition')
    },
    meta: { class: { td: 'whitespace-nowrap' } }
  },
  {
    id: 'delivery',
    get header() {
      return t('alerts.deliveryMethod')
    },
    meta: { class: { td: 'min-w-field-sm' } }
  },
  {
    id: 'evaluation',
    get header() {
      return t('alerts.lastEvaluation')
    },
    meta: { class: { td: 'whitespace-nowrap' } }
  },
  {
    id: 'actions',
    get header() {
      return t('alerts.actions')
    },
    meta: {
      class: {
        th: 'w-compact text-right',
        td: 'w-compact text-right'
      }
    }
  }
])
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

function deliveryLabel(rule: AlertRuleSummary) {
  const selected = rule.delivery

  return selected.method === 'in-app'
    ? t('alerts.inAppOnly')
    : selected.method === 'both'
      ? 'Email + Telegram'
      : selected.method === 'email'
        ? 'Email'
        : 'Telegram'
}

useErrorToast(
  () =>
    loadError.value
    || sourcesError.value
    || alertHooksError.value
    || (!open.value && !removeOpen.value ? error.value : '')
)

useDataSourceRequirement(canWrite)
const view = ref('list')
</script>

<template>
  <ApplicationPage
    icon="i-lucide-bell"
    :title="t('alerts.alerts')"
    :description="t('alerts.manageAlertRules')"
  >
    <template #actions>
      <UButton
        v-if="canWrite"
        size="sm"
        :label="t('alerts.newAlertRule')"
        icon="i-lucide-plus"
        :disabled="!sources.length"
        @click="edit()"
      />
    </template>
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <CollectionSearch
        v-model="search"
        :label="t('alerts.searchAlertRules')"
      />
      <LifecycleFilter v-model="lifecycle" />
      <USelect
        v-if="lifecycle === 'active'"
        v-model="stateFilter"
        :placeholder="t('alerts.filterByState')"
        size="sm"
        :items="localizeOptions(alertStateOptions)"
        :aria-label="t('alerts.filterAlertState')"
      />
      <ViewToggle
        v-model="view"
        class="ms-auto"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !alerts.length"
      class="h-field-sm"
    />
    <UEmpty
      v-else-if="!alerts.length && !loadError"
      variant="naked"
      :title="lifecycle === 'deleted' ? t('common.noDeletedItems') : search || stateFilter !== 'all' ? t('alerts.noMatchingRules') : t('alerts.createYourFirstAlert')"
      :description="lifecycle === 'deleted' ? t('common.deletedItemsHint') : search || stateFilter !== 'all' ? t('alerts.tryADifferentSearchOrFilter') : t('alerts.monitorReadingsAndMissingData')"
      :actions="lifecycle === 'deleted' || search || stateFilter !== 'all' || !canWrite ? [] : [{ label: 'Create alert rule', icon: 'i-lucide-plus', size: 'sm', disabled: !sources.length, onClick: () => edit() }]"
      icon="i-lucide-bell-ring"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
    />
    <CollectionRecords
      v-else
      :view="view"
      :data="alerts"
      :columns="columns"
    >
      <template #deletedAt-cell="{ row }">
        <time
          v-if="row.original.deletedAt"
          :datetime="row.original.deletedAt"
          class="whitespace-nowrap text-xs text-muted"
        >{{ formatDateTime(row.original.deletedAt) }}</time>
      </template>
      <template #state-cell="{ row }">
        <UBadge
          :label="lifecycle === 'deleted' ? t('common.deletedItems') : translate(indicator(row.original).label)"
          :color="lifecycle === 'deleted' ? 'neutral' : indicator(row.original).color"
          variant="soft"
        />
      </template>
      <template #name-cell="{ row }">
        <TableRecord
          :title="row.original.name"
          :description="(row.original.dataSource.name ?? t('alerts.unavailableDataSource')) + (row.original.severity ? ' · ' + row.original.severity : '')"
          :clickable="canWrite && lifecycle === 'active'"
          @select="lifecycle === 'active' && edit(row.original)"
        />
      </template>
      <template #condition-cell="{ row }">
        <p class="text-sm text-highlighted">
          <template v-if="row.original.condition === 'no_data'">
            {{ t('alerts.noDataFor') }} {{ durationLabel(row.original.noDataFor!) }}
          </template>
          <template v-else>
            {{ reducerLabels[row.original.reducer] }} {{ operatorSymbols[row.original.operator] }}
            {{ row.original.threshold.toLocaleString(getFormattingLocale()) }}
          </template>
        </p>
        <p class="mt-space-xs text-xs text-muted">
          {{ t('alerts.every') }} {{ duration(row.original.interval) }} ·
          {{ row.original.pendingFor ? t('alerts.for') + duration(row.original.pendingFor) : t('alerts.immediate') }}
        </p>
      </template>
      <template #delivery-cell="{ row }">
        <p
          class="flex items-center gap-space-sm text-sm text-muted"
          :title="deliveryLabel(row.original)"
        >
          <span
            class="max-w-field-sm truncate"
          >{{ deliveryLabel(row.original) || t('alerts.inAppOnly') }}</span>
        </p>
        <p
          v-if="row.original.muteUntil && Date.parse(row.original.muteUntil) > Date.now()"
          class="mt-space-xs text-xs text-muted"
          :title="t('alerts.mutedUntil') + formatDateTime(row.original.muteUntil)"
        >
          {{ t('alerts.notificationsMuted') }}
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
        >{{ t('alerts.notEvaluated') }}</span>
      </template>
      <template #actions-cell="{ row }">
        <div class="flex items-center justify-end gap-space-xs">
          <UTooltip
            v-if="canWrite && lifecycle === 'active'"
            :text="t('alerts.evaluateNow')"
          >
            <UButton
              size="sm"
              icon="i-lucide-play"
              :aria-label="t('alerts.evaluateNow')"
              color="neutral"
              variant="ghost"
              :loading="evaluating === row.original.id"
              :disabled="busy"
              @click="evaluate(row.original)"
            />
          </UTooltip>
          <UDropdownMenu
            v-if="lifecycle === 'active' || canWrite"
            :items="menu(row.original)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('alerts.alertActions')"
              color="neutral"
              variant="ghost"
            />
          </UDropdownMenu>
        </div>
      </template>
    </CollectionRecords>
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
      :mode="lifecycle === 'deleted' ? 'permanent' : 'trash'"
      :label="removing?.name ?? 'alert rule'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
