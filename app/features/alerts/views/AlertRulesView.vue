<script setup lang="ts">
import { alertStateOptions } from '../domain/alert-presentation'
import { durationLabel } from '#shared/utils/data-availability'
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AlertRule } from '#shared/domain/alert-rule'

const { t, translate, localizeOptions } = useLocalization()

const { canWrite } = useAuthentication()
const {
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

function deliveryLabel(rule: AlertRule) {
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
      <UInput
        v-model="search"
        size="sm"
        icon="i-lucide-search"
        :placeholder="t('alerts.searchAlertRules')"
        :aria-label="t('alerts.searchAlertRules')"
        class="w-full sm:max-w-search"
      /><USelect
        v-model="stateFilter"
        :placeholder="t('alerts.filterByState')"
        size="sm"
        :items="localizeOptions(alertStateOptions)"
        :aria-label="t('alerts.filterAlertState')"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !alerts.length"
      class="h-field-sm"
    />
    <UEmpty
      v-else-if="!filtered.length && !loadError"
      variant="naked"
      :title="alerts.length ? t('alerts.noMatchingRules') : t('alerts.createYourFirstAlert')"
      :description="alerts.length ? t('alerts.tryADifferentSearchOrFilter') : t('alerts.monitorReadingsAndMissingData')"
      :actions="alerts.length || !canWrite ? [] : [{ label: 'Create alert rule', icon: 'i-lucide-plus', size: 'sm', disabled: !sources.length, onClick: () => edit() }]"
      icon="i-lucide-bell-ring"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
    />
    <ContentPanel v-else>
      <UTable
        :data="pageItems"
        :columns="columns"
      >
        <template #state-cell="{ row }">
          <UBadge
            :label="translate(indicator(row.original).label)"
            :color="indicator(row.original).color"
            variant="soft"
          />
        </template>
        <template #name-cell="{ row }">
          <button
            class="block max-w-summary truncate text-left text-sm font-medium text-highlighted hover:text-primary"
            :title="row.original.summary || row.original.name"
            @click="canWrite ? edit(row.original) : undefined"
          >
            {{ row.original.name }}
          </button>
          <p class="mt-space-xs flex items-center gap-space-sm text-xs text-muted">
            <span>{{ sources.find(source => source.id === row.original.dataSourceId)?.name ?? t('alerts.unavailableDataSource') }}</span>
            <span
              v-if="row.original.severity"
              class="capitalize"
            >· {{ row.original.severity }}</span>
          </p>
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
            <UIcon
              name="i-lucide-mail"
              class="size-icon-xs shrink-none"
            />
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
              v-if="canWrite"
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
