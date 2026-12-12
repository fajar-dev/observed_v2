<script setup lang="ts">
import { activityActorEmail, activityAreas } from '#shared/domain/activity'
import type { TableColumn } from '@nuxt/ui'
import type { ActivityEntry, ActivityChange } from '#shared/domain/activity'
import { formatDateTime } from '~/shared/utils/date-time'

const { t } = useLocalization()
const {
  data, status, error, search, page, limit, total, area, outcome, selected
} =
  useActivityLog()
useErrorToast(error, () => t('activity.loadFailed'))
const columns = computed<TableColumn<ActivityEntry>[]>(() => [
  {
    accessorKey: 'actor',
    header: t('activity.actor')
  },
  {
    accessorKey: 'occurredAt',
    header: t('activity.time')
  },
  {
    accessorKey: 'action',
    header: t('activity.action')
  },
  {
    accessorKey: 'outcome',
    header: t('activity.result')
  },
  {
    id: 'actions',
    header: t('settings.actions'),
    meta: {
      class: {
        th: 'w-compact text-right',
        td: 'w-compact text-right'
      }
    }
  }
])
const changeColumns = computed<TableColumn<ActivityChange>[]>(() => [
  {
    accessorKey: 'field',
    header: t('activity.field')
  },
  {
    accessorKey: 'before',
    header: t('activity.before')
  },
  {
    accessorKey: 'after',
    header: t('activity.after')
  }
])

function changeValue(value: ActivityChange['before']) {
  return value === null
    ? '—'
    : typeof value === 'boolean'
      ? t(value ? 'queries.yes' : 'queries.no')
      : String(value)
}

const areaItems = computed(() => [
  {
    label: t('activity.allAreas'),
    value: 'all'
  },
  ...activityAreas.map(value => ({
    label: t('activityAreas.' + value),
    value
  }))
])
const resultItems = computed(() => [
  {
    label: t('activity.allResults'),
    value: 'all'
  },
  ...['success', 'failure'].map(value => ({
    label: t('activity.' + value),
    value
  }))
])
const detailOpen = computed({
  get: () => !!selected.value,
  set: (value) => {
    if (!value) {
      selected.value = undefined
    }
  }
})
const view = ref('list')
</script>

<template>
  <section class="space-y-space-lg">
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <CollectionSearch
        v-model="search"
        :label="t('activity.search')"
      />
      <USelect
        v-model="area"
        :placeholder="t('common.selectFieldValue', { field: t('activity.area') })"
        :items="areaItems"
        :aria-label="t('activity.area')"
        size="sm"
      />
      <USelect
        v-model="outcome"
        :placeholder="t('common.selectFieldValue', { field: t('activity.result') })"
        :items="resultItems"
        :aria-label="t('activity.result')"
        size="sm"
      />
      <ViewToggle
        v-model="view"
        class="ms-auto"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !data.length"
      class="h-compact"
    />
    <UEmpty
      v-else-if="error && !data.length"
      variant="naked"
      size="sm"
      class="rounded-lg border border-muted bg-default py-space-lg shadow-card"
      :title="t('activity.loadFailed')"
    />
    <UEmpty
      v-else-if="!data.length"
      :title="t('activity.empty')"
      :description="t('activity.emptyHint')"
      icon="i-lucide-history"
      variant="naked"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
    />
    <CollectionRecords
      v-else
      :view="view"
      :data="data"
      :columns="columns"
    >
      <template #occurredAt-cell="{ row }">
        <time
          :datetime="row.original.occurredAt"
          class="whitespace-nowrap text-xs text-muted"
        >{{ formatDateTime(row.original.occurredAt) }}</time>
      </template>
      <template #actor-cell="{ row }">
        <TableRecord
          :title="row.original.actor?.name ?? t('activity.anonymous')"
          :description="activityActorEmail(row.original.actor)"
        />
      </template>
      <template #action-cell="{ row }">
        <p class="font-medium">
          {{ t('activityActions.' + row.original.action) }}
        </p>
        <p class="mt-space-xs block text-xs text-muted">
          {{ t('activityAreas.' + row.original.area) }}
        </p>
      </template>
      <template #outcome-cell="{ row }">
        <UBadge
          :color="row.original.outcome === 'success' ? 'success' : 'error'"
          variant="soft"
        >
          {{ t('activity.' + row.original.outcome) }}
        </UBadge>
      </template>
      <template #actions-cell="{ row }">
        <UDropdownMenu
          :items="[{ label: t('activity.details'), icon: 'i-lucide-info', onSelect: () => { selected = row.original } }]"
          :content="{ align: 'end' }"
        >
          <UButton
            :aria-label="t('activity.actionsMenu')"
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            size="sm"
          />
        </UDropdownMenu>
      </template>
    </CollectionRecords>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <USlideover
      v-model:open="detailOpen"
      :title="t('activity.details')"
    >
      <template #body>
        <dl
          v-if="selected"
          class="space-y-space-lg text-sm"
        >
          <div>
            <dt class="text-muted">
              {{ t('activity.time') }}
            </dt><dd>{{ formatDateTime(selected.occurredAt) }}</dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('activity.actor') }}
            </dt><dd>
              {{ selected.actor?.name ?? t('activity.anonymous')
              }}<p
                v-if="activityActorEmail(selected.actor)"
                class="mt-space-xs block text-xs text-muted"
              >
                {{ activityActorEmail(selected.actor) }}
              </p>
            </dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('activity.action') }}
            </dt><dd>{{ t('activityActions.' + selected.action) }}</dd>
          </div>
          <div v-if="selected.action !== 'signIn'">
            <dt class="mb-space-sm font-medium">
              {{ t('activity.changes') }}
            </dt>
            <dd>
              <UTable
                v-if="selected.changes?.length"
                :data="selected.changes"
                :columns="changeColumns"
              >
                <template #field-cell="{ row }">
                  <span class="break-all text-xs">{{ row.original.field }}</span>
                  <p
                    v-if="row.original.redacted"
                    class="text-xs text-muted"
                  >
                    {{ t('activity.privateChange') }}
                  </p>
                </template>
                <template #before-cell="{ row }">
                  <span
                    class="whitespace-pre-wrap break-all text-xs"
                  >{{ row.original.redacted ? '—' : changeValue(row.original.before) }}</span>
                </template>
                <template #after-cell="{ row }">
                  <span
                    class="whitespace-pre-wrap break-all text-xs"
                  >{{ row.original.redacted ? t('activity.changed') : changeValue(row.original.after) }}</span>
                </template>
              </UTable>
              <p
                v-else
                class="text-muted"
              >
                {{ t('activity.noChangeDetails') }}
              </p>
            </dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('activity.request') }}
            </dt><dd class="break-all font-mono text-xs">
              {{ selected.method }} {{ selected.route }}
            </dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('activity.status') }}
            </dt><dd>{{ selected.status }}</dd>
          </div>
          <div v-if="selected.resourceId">
            <dt class="text-muted">
              {{ t('activity.resource') }}
            </dt><dd class="break-all font-mono text-xs">
              {{ selected.resourceId }}
            </dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('activity.eventId') }}
            </dt><dd class="break-all font-mono text-xs">
              {{ selected.id }}
            </dd>
          </div>
        </dl>
      </template>
    </USlideover>
  </section>
</template>
