import { notificationCondition } from '#shared/utils/alert-condition'
import type { AuthUser } from '#shared/domain/auth'
import type { NotificationSnapshot } from '#shared/domain/notification'
import { NotificationSound } from '~/features/notifications/infrastructure/notification-sound'
import { NotificationStream } from '~/features/notifications/utils/notification-stream'

export default defineNuxtPlugin({
  dependsOn: ['localization'],
  setup(app) {
    const { t, translate } = useLocalization()
    const route = useRouter().currentRoute
    const user = useState<AuthUser | null>('auth-user', () => null)
    const signingOut = useState('auth-signing-out', () => false)
    const snapshot = useState<NotificationSnapshot>('alert-notifications', () => ({
      items: [],
      cursor: '0'
    }))
    const dismissedCursor = useState<string | null>(
      'alert-notifications-dismissed-cursor',
      () => null
    )
    const loading = useState('alert-notifications-loading', () => true)
    const toast = useNotifications()
    const sound = new NotificationSound(() =>
      typeof window.AudioContext === 'function' ? new AudioContext() : undefined
    )
    const unlockSound = (event: Event) => {
      if (
        event.isTrusted
        && user.value?.realtimeAlertToasts !== false
        && !isDocumentationRoute(route.value.path)
      ) {
        void sound.unlock()
      }
    }

    document.addEventListener('pointerdown', unlockSound)
    document.addEventListener('keydown', unlockSound)
    app.vueApp.onUnmount(() => {
      document.removeEventListener('pointerdown', unlockSound)
      document.removeEventListener('keydown', unlockSound)
      sound.dispose()
    })
    watch(
      () => user.value?.id,
      () => {
        dismissedCursor.value = null
      },
      { flush: 'sync' }
    )
    watch(
      () =>
        signingOut.value || isDocumentationRoute(route.value.path) ? undefined : user.value?.id,
      (id, _previous, cleanup) => {
        snapshot.value = {
          items: [],
          cursor: '0'
        }
        loading.value = !!id

        if (!id) {
          return
        }

        const controller = new AbortController()
        const seen = new Set<string>()
        const toastIds = new Set<string | number>()
        const stream = new NotificationStream(app.$applicationApi, (update) => {
          if (controller.signal.aborted) {
            return
          }

          snapshot.value = {
            items: update.items,
            cursor: update.cursor
          }
          loading.value = false
          const changed = update.events.some(item => !seen.has(item.id))

          if (changed && user.value?.realtimeAlertToasts !== false) {
            sound.play()
          }

          if (changed) {
            void app.runWithContext(() => refreshServerCollections('alert-rules'))
          }

          for (const item of update.events) {
            if (seen.has(item.id)) {
              continue
            }

            seen.add(item.id)

            if (seen.size > 500) {
              seen.delete(seen.values().next().value!)
            }

            if (user.value?.realtimeAlertToasts === false) {
              continue
            }

            const notice = toast.add({
              title: `${item.state === 'firing' ? t('notifications.firing') : t('notifications.recovered')} · ${item.alertName}`,
              description: `${item.sourceName} · ${translate(notificationCondition(item).valueLabel)} ${notificationCondition(item).value} · ${translate(notificationCondition(item).conditionLabel)} ${notificationCondition(item).condition}`,
              color: item.state === 'recovered' ? 'success' : 'error',
              actions: [
                {
                  label: t('notifications.viewAlerts'),
                  to: '/alerts'
                }
              ]
            })
            toastIds.add(notice.id)

            if (toastIds.size > 500) {
              toastIds.delete(toastIds.values().next().value!)
            }
          }
        })
        const stopPreferenceWatch = watch(
          () => user.value?.realtimeAlertToasts,
          (enabled) => {
            if (enabled !== false) {
              return
            }

            sound.dispose()

            for (const id of toastIds) {
              toast.remove(id)
            }

            toastIds.clear()
          }
        )
        void stream.run(controller.signal)
        cleanup(() => {
          stopPreferenceWatch()
          controller.abort()
          sound.dispose()

          for (const id of toastIds) {
            toast.remove(id)
          }

          toastIds.clear()
        })
      },
      {
        immediate: true,
        flush: 'sync'
      }
    )

    return { provide: { notificationSound: sound } }
  }
})
