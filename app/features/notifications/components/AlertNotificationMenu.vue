<script setup lang="ts">
import { notificationCondition } from '#shared/utils/alert-condition'
import { useIntersectionObserver } from '@vueuse/core'
import { formatDateTime } from '~/core/utils/date-time'

const {
  snapshot,
  items,
  loading,
  busy,
  markRead,
  startHistory,
  loadMore,
  loadingMore,
  historyError,
  nextBefore
} = useAlertNotifications()
const open = ref(false)
const scrollArea = useTemplateRef('scrollArea')
const sentinel = useTemplateRef('sentinel')
watch(open, (value) => {
  if (value) {
    void startHistory()
  }
})
useIntersectionObserver(
  sentinel,
  ([entry]) => {
    if (entry?.isIntersecting && open.value && !historyError.value) {
      void loadMore()
    }
  },
  { root: scrollArea }
)
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end', collisionPadding: 12 }"
    :ui="{ content: 'w-notification-panel' }"
  >
    <UChip
      :show="snapshot.unread > 0"
      :text="snapshot.unread > 99 ? '99+' : snapshot.unread"
      color="error"
      size="lg"
    >
      <UButton
        size="sm"
        icon="i-lucide-bell"
        aria-label="Notifications"
        color="neutral"
        variant="outline"
        class="rounded-full"
        square
      />
    </UChip>
    <template #content>
      <section aria-label="Alert notifications">
        <header
          class="flex items-center justify-between gap-space-md border-b border-default px-space-lg py-space-md"
        >
          <h2 class="text-sm font-semibold text-highlighted">
            Notifications
          </h2>
          <UButton
            label="Mark all read"
            size="xs"
            color="neutral"
            variant="ghost"
            :disabled="!snapshot.unread || busy"
            @click="markRead()"
          />
        </header>
        <div
          ref="scrollArea"
          class="max-h-notification-list overflow-y-auto overscroll-y-contain"
        >
          <p
            v-if="loading && !items.length"
            class="p-space-lg text-sm text-muted"
          >
            Loading notifications…
          </p>
          <p
            v-else-if="!items.length"
            class="p-space-lg text-sm text-muted"
          >
            No notifications yet.
          </p>
          <ul
            v-else
            class="divide-y divide-default"
          >
            <li
              v-for="item in items"
              :key="item.id"
              class="flex items-start gap-space-md px-space-lg py-space-md"
              :class="!item.readAt ? 'bg-primary/5' : undefined"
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
                  {{ item.state === 'firing' ? 'Firing' : 'Recovered' }}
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
                  <span>{{ notificationCondition(item).valueLabel }}
                    {{ notificationCondition(item).value }}</span>
                  <span>· {{ notificationCondition(item).conditionLabel }}
                    {{ notificationCondition(item).condition }}</span>
                </p>
                <p
                  v-if="item.summary"
                  class="text-xs break-words text-muted"
                >
                  {{ item.summary }}
                </p>
                <div
                  class="flex flex-wrap items-center justify-between gap-x-space-md gap-y-space-xs pt-space-xs"
                >
                  <time
                    :datetime="item.occurredAt"
                    class="text-xs text-dimmed"
                  >{{ formatDateTime(item.occurredAt) }}</time>
                  <UButton
                    v-if="!item.readAt"
                    label="Mark as read"
                    size="xs"
                    color="neutral"
                    variant="link"
                    class="p-none"
                    :disabled="busy"
                    @click="markRead(item)"
                  />
                </div>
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
            >Loading notifications…</span>
            <UButton
              v-else-if="historyError"
              label="Retry loading notifications"
              size="xs"
              color="neutral"
              variant="ghost"
              @click="loadMore()"
            />
            <UButton
              v-else
              label="Load more"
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
