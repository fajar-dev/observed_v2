<script setup lang="ts">
import { formatDateTime, getTimeZone } from '~/shared/utils/date-time'

import { parseZonedDateTime, zonedDateTimeInput } from '#shared/utils/time-zone'
import { queryWindow } from '#shared/utils/query-interpolation'
import { ranges } from '#shared/domain/query'
import type { QueryRequest } from '#shared/domain/query'

const { t, translate } = useLocalization()

const range = defineModel<QueryRequest['range']>({ required: true })
const from = defineModel<string | undefined>('from')
const to = defineModel<string | undefined>('to')
const open = ref(false)
const start = ref('')
const stop = ref('')
const error = ref('')
const label = computed(() =>
  from.value && to.value
    ? formatDateTime(from.value) + ' — ' + formatDateTime(to.value)
    : translate(ranges.find(item => item.value === range.value)?.label ?? t('queries.timeRange'))
)
watch(open, (value) => {
  if (!value) {
    return
  }

  error.value = ''
  const window = queryWindow({
    range: range.value,
    from: from.value,
    to: to.value
  })
  start.value = zonedDateTimeInput(window.start, getTimeZone())
  stop.value = zonedDateTimeInput(window.stop, getTimeZone())
})

function relative(value: QueryRequest['range']) {
  range.value = value
  from.value = undefined
  to.value = undefined
  open.value = false
}

function absolute() {
  error.value = ''
  const first = parseZonedDateTime(start.value, getTimeZone())
  const last = parseZonedDateTime(stop.value, getTimeZone())

  if (!Number.isFinite(first) || !Number.isFinite(last) || first >= last) {
    error.value = t('queries.invalidTimeRange')

    return
  }

  if (last - first > 366 * 86400_000) {
    error.value = t('queries.chooseARangeWithin366Days')

    return
  }

  from.value = new Date(first).toISOString()
  to.value = new Date(last).toISOString()
  open.value = false
}
</script>

<template>
  <UPopover v-model:open="open">
    <UButton
      size="sm"
      :label="label"
      :title="label"
      icon="i-lucide-clock-3"
      trailing-icon="i-lucide-chevron-down"
      color="neutral"
      variant="soft"
      :aria-label="t('queries.timeRange')"
      class="min-w-none max-w-field flex-fill truncate"
    />
    <template #content>
      <div class="grid w-time-picker gap-none sm:grid-cols-pair">
        <div class="border-b border-default p-space-lg sm:border-r sm:border-b-0">
          <p class="mb-space-md font-medium text-highlighted">
            {{ t('queries.absoluteTimeRange') }}
          </p>
          <div class="space-y-space-md">
            <UFormField :label="t('queries.from')">
              <DateTimeInput
                v-model="start"
                :label="t('queries.from')"
                @escape="open = false"
              />
            </UFormField>
            <UFormField :label="t('queries.to')">
              <DateTimeInput
                v-model="stop"
                :label="t('queries.to')"
                @escape="open = false"
              />
            </UFormField>
            <p
              v-if="error"
              class="text-xs text-error"
            >
              {{ error }}
            </p>
            <UButton
              size="sm"
              :label="t('queries.applyTimeRange')"
              @click="absolute"
            />
          </div>
        </div>
        <div class="p-space-sm">
          <p class="px-space-sm py-space-sm text-xs text-dimmed">
            {{ t('queries.relativeTimeRanges') }}
          </p>
          <button
            v-for="option in [...ranges].sort((a, b) => a.seconds - b.seconds)"
            :key="option.value"
            class="flex w-full cursor-pointer items-center justify-between rounded-md px-space-md py-space-sm text-left text-sm hover:bg-elevated"
            :class="range === option.value && !from ? 'bg-primary-soft text-primary' : 'text-default'"
            @click="relative(option.value)"
          >
            {{ translate(option.label)
            }}<UIcon
              v-if="range === option.value && !from"
              name="i-lucide-check"
              class="size-icon-sm"
            />
          </button>
          <p
            class="mt-space-xs border-t border-default px-space-md pt-space-sm text-xs text-dimmed"
          >
            {{ t('queries.timeZone') }} {{ getTimeZone() }}
          </p>
        </div>
      </div>
    </template>
  </UPopover>
</template>
