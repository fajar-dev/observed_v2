import type { SnapshotFormat } from '../infrastructure/dashboard-snapshot'
import { renderDashboardSnapshot, snapshotFilename } from '../infrastructure/dashboard-snapshot'

export function useDashboardSnapshot(target: () => HTMLElement | null, name: () => string) {
  const { t } = useLocalization()

  const busy = useState('dashboard-snapshot-busy', () => false)
  const toast = useNotifications()
  const activity = useActivityEvents()

  async function save(format: SnapshotFormat) {
    if (busy.value) {
      return
    }

    const element = target()

    if (!element) {
      return
    }

    busy.value = true
    const title = name()
    const time = new Date()

    try {
      const blob = await renderDashboardSnapshot(element, format)
      downloadBlob(snapshotFilename(title, format, time), blob)
      activity.record(format === 'png' ? 'exportPng' : 'exportSvg')
      toast.add({
        get title() {
          return t('dashboards.snapshotSaved')
        },
        description: t('dashboards.snapshotDownloaded', {
          title,
          format: format.toUpperCase()
        }),
        color: 'success'
      })
    } catch (error) {
      toast.add({
        get title() {
          return t('dashboards.snapshotCouldNotBeSaved')
        },
        description:
          error instanceof Error ? error.message : t('dashboards.tryExportingASmallerPanel'),
        color: 'error'
      })
    } finally {
      busy.value = false
    }
  }

  const menu = computed(() => ({
    get label() {
      return t('dashboards.saveAs')
    },
    icon: 'i-lucide-image-down',
    disabled: busy.value,
    children: (['png', 'svg'] as const).map(format => ({
      label: format.toUpperCase(),
      icon: format === 'png' ? 'i-lucide-image' : 'i-lucide-file-image',
      onSelect: () => {
        void save(format)
      }
    }))
  }))

  return {
    menu,
    busy
  }
}
