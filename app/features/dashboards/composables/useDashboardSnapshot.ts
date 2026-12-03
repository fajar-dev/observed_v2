import type { SnapshotFormat } from '../infrastructure/dashboard-snapshot'
import { renderDashboardSnapshot, snapshotFilename } from '../infrastructure/dashboard-snapshot'

export function useDashboardSnapshot(target: () => HTMLElement | null, name: () => string) {
  const busy = useState('dashboard-snapshot-busy', () => false)
  const toast = useNotifications()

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
      toast.add({
        title: 'Snapshot saved',
        description: title + ' was downloaded as ' + format.toUpperCase() + '.',
        color: 'success'
      })
    } catch (error) {
      toast.add({
        title: 'Snapshot could not be saved',
        description: error instanceof Error ? error.message : 'Try exporting a smaller panel.',
        color: 'error'
      })
    } finally {
      busy.value = false
    }
  }

  const menu = computed(() => ({
    label: 'Save as',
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
