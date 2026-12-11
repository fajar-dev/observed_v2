<script setup lang="ts">
import { parseDateTime, toCalendarDate } from '@internationalized/date'
import type { CalendarDateTime, DateValue } from '@internationalized/date'
import { getTimeZone } from '~/shared/utils/date-time'
import { zonedDateTimeInput } from '#shared/utils/time-zone'

const { t } = useLocalization()

const model = defineModel<string>({ required: true })
defineProps<{ label: string }>()
const emit = defineEmits<{ escape: [] }>()
const calendarOpen = ref(false)
const dateTime = computed({
  get() {
    try {
      return model.value ? parseDateTime(model.value) : undefined
    } catch {
      return undefined
    }
  },
  set(value: CalendarDateTime | undefined) {
    model.value = value?.toString() ?? ''
  }
})
const lastComplete = shallowRef(
  parseDateTime(zonedDateTimeInput(new Date().toISOString(), getTimeZone()))
)
watch(
  dateTime,
  (value) => {
    if (value) {
      lastComplete.value = value
    }
  },
  { immediate: true }
)
const calendarBase = computed(() => dateTime.value ?? lastComplete.value)
const calendarPlaceholder = computed(() => toCalendarDate(calendarBase.value))
const timeParts = (
  [
    {
      key: 'hour',
      get label() {
        return t('common.hour')
      },
      count: 24
    },
    {
      key: 'minute',
      get label() {
        return t('common.minute')
      },
      count: 60
    },
    {
      key: 'second',
      get label() {
        return t('common.second')
      },
      count: 60
    }
  ] as const
).map(part => ({
  ...part,
  items: Array.from({ length: part.count }, (_, value) => ({
    label: String(value).padStart(2, '0'),
    value
  }))
}))

function selectTime(part: 'hour' | 'minute' | 'second', value: number | undefined) {
  if (value !== undefined) {
    dateTime.value = calendarBase.value.set({ [part]: value })
  }
}

const calendarDate = computed(() => (dateTime.value ? toCalendarDate(dateTime.value) : undefined))

function dismissOverlay() {
  if (calendarOpen.value) {
    calendarOpen.value = false
  } else {
    emit('escape')
  }
}

function selectDate(value: DateValue | undefined) {
  if (!value) {
    return
  }

  dateTime.value = calendarBase.value.set({
    year: value.year,
    month: value.month,
    day: value.day
  })
}
</script>

<template>
  <UInputDate
    v-model="dateTime"
    :aria-label="label"
    :locale="getFormattingLocale() === 'id' ? 'id-ID' : 'en-GB'"
    granularity="second"
    :hour-cycle="24"
    class="w-full"
    :ui="{ base: 'gap-space-xxs pe-space-page tabular-nums', segment: 'data-[segment=day]:w-auto data-[segment=month]:w-auto data-[segment=year]:w-auto', trailing: 'pe-space-xs' }"
    @keydown.esc.capture.stop.prevent="dismissOverlay"
  >
    <template #trailing>
      <UPopover
        v-model:open="calendarOpen"
        :content="{ align: 'end' }"
      >
        <UButton
          icon="i-lucide-calendar-days"
          :aria-label="t('common.chooseDateTime', { label: label.toLowerCase() })"
          type="button"
          size="sm"
          color="neutral"
          variant="ghost"
          square
        />
        <template #content>
          <section :aria-label="t('common.dateTimeFor', { label })">
            <UCalendar
              :model-value="calendarDate"
              :default-placeholder="calendarPlaceholder"
              :range="false"
              :multiple="false"
              :locale="getFormattingLocale() === 'id' ? 'id-ID' : 'en-GB'"
              prevent-deselect
              class="p-space-sm"
              @update:model-value="selectDate"
            />
            <div class="space-y-space-md border-t border-muted p-space-md">
              <div class="grid grid-cols-trio gap-space-sm">
                <UFormField
                  v-for="part in timeParts"
                  :key="part.key"
                  :label="part.label"
                >
                  <USelect
                    :placeholder="t('common.selectFieldValue', { field: part.label })"
                    :model-value="calendarBase[part.key]"
                    :items="part.items"
                    :aria-label="part.label"
                    size="sm"
                    class="w-full"
                    @update:model-value="selectTime(part.key, $event)"
                  />
                </UFormField>
              </div>
              <UButton
                :label="t('common.done')"
                size="sm"
                block
                @click="calendarOpen = false"
              />
            </div>
          </section>
        </template>
      </UPopover>
    </template>
  </UInputDate>
</template>
