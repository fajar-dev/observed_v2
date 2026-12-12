<script setup lang="ts">
import { notificationCondition } from '#shared/utils/alert-condition'
import { useIntersectionObserver } from '@vueuse/core'
import { formatDateTime } from '~/shared/utils/date-time'

const { t, translate } = useLocalization()

const {
  items,
  loading,
  startHistory,
  loadMore,
  loadingMore,
  historyError,
  nextBefore,
  hasIndicator,
  dismissIndicator
} = useAlertNotifications()
const open = ref(false)
const scrollArea = useTemplateRef('scrollArea')
const sentinel = useTemplateRef('sentinel')
const sentinelVisible = ref(false)
watch(open, (value) => {
  if (value) {
    dismissIndicator()
    void startHistory()
  }
})
useIntersectionObserver(
  sentinel,
  ([entry]) => {
    sentinelVisible.value = !!entry?.isIntersecting
  },
  { root: scrollArea }
)
watch(
  [sentinelVisible, open, loadingMore, nextBefore, historyError],
  ([visible, opened, pending, cursor, failure]) => {
    if (visible && opened && !pending && cursor && !failure) {
      void loadMore()
    }
  },
  { flush: 'post' }
)
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end', collisionPadding: 12 }"
    :ui="{ content: 'w-notification-panel' }"
  >
    <UChip
      :show="hasIndicator"
      color="error"
      size="sm"
      inset
    >
      <UButton
        size="sm"
        icon="i-lucide-bell"
        :aria-label="t('notifications.notifications')"
        color="neutral"
        variant="ghost"
        square
        @click="dismissIndicator"
      />
      <template #content>
        <span class="sr-only">{{ t('notifications.notificationsAvailable') }}</span>
      </template>
    </UChip>
    <template #content>
      <section :aria-label="t('notifications.alertNotifications')">
        <header
          class="flex items-center justify-between gap-space-md border-b border-default px-space-lg py-space-md"
        >
          <h2 class="text-sm font-semibold text-highlighted">
            {{ t('notifications.notifications') }}
          </h2>
        </header>
        <div
          ref="scrollArea"
          class="max-h-notification-list overflow-y-auto overscroll-y-contain"
        >
          <p
            v-if="loading && !items.length"
            class="p-space-lg text-sm text-muted"
          >
            {{ t('notifications.loadingNotifications') }}
          </p>
          <p
            v-else-if="!items.length"
            class="p-space-lg text-sm text-muted"
          >
            {{ t('notifications.noNotificationsYet') }}
          </p>
          <ul
            v-else
            class="divide-y divide-default"
          >
            <li
              v-for="item in items"
              :key="item.id"
              class="flex items-start gap-space-md px-space-lg py-space-md"
            >
              <UIcon
                :name="item.state === 'firing' ? 'i-lucide-bell-ring' : 'i-lucide-circle-check'"
                class="mt-space-xs size-icon-md shrink-none"
                :class="item.state === 'firing' ? 'text-error' : 'text-success'"
              />
              <div class="min-w-none flex-fill space-y-space-xs">
                <p
                  class="text-xs font-medium"
                  :class="item.state === 'firing' ? 'text-error' : 'text-success'"
                >
                  {{ item.state === 'firing' ? t('notifications.firing') : t('notifications.recovered') }}
                </p>
                <p class="text-sm font-semibold break-words text-highlighted">
                  {{ item.alertName }}
                </p>
                <p class="text-xs break-words text-muted">
                  {{ item.sourceName }}
                </p>
                <p
                  class="flex flex-wrap gap-x-space-sm gap-y-space-xxs text-xs text-default tabular-nums"
                >
                  <span>{{ translate(notificationCondition(item).valueLabel) }}
                    {{ translate(notificationCondition(item).value) }}</span>
                  <span>· {{ translate(notificationCondition(item).conditionLabel) }}
                    {{ notificationCondition(item).condition }}</span>
                </p>
                <p
                  v-if="item.summary"
                  class="text-xs break-words text-muted"
                >
                  {{ item.summary }}
                </p>
                <time
                  :datetime="item.occurredAt"
                  class="block pt-space-xs text-xs text-dimmed"
                >{{ formatDateTime(item.occurredAt) }}</time>
              </div>
            </li>
          </ul>
          <div
            v-if="loadingMore || nextBefore || historyError"
            ref="sentinel"
            class="flex justify-center p-space-md"
          >
            <span
              v-if="loadingMore"
              role="status"
              class="text-xs text-muted"
            >{{ t('notifications.loadingNotifications') }}</span>
            <UButton
              v-else-if="historyError"
              :label="t('notifications.retryLoadingNotifications')"
              size="xs"
              color="neutral"
              variant="ghost"
              @click="loadMore()"
            />
            <UButton
              v-else
              :label="t('notifications.loadMore')"
              size="xs"
              color="neutral"
              variant="ghost"
              @click="loadMore()"
            />
          </div>
        </div>
      </section>
    </template>
  </UPopover>
</template>
