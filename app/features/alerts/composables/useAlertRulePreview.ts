import type { Ref } from 'vue'
import type { AlertRuleInput, AlertRulePreview } from '#shared/domain/alert-rule'
import { alertPreviewSchema } from '#shared/domain/alert-rule'
import { LatestRequest } from '~/shared/application/latest-request'

export function useAlertRulePreview(form: AlertRuleInput, error: Ref<string>) {
  const api = useApiRequest()
  const request = new LatestRequest()
  const preview = ref<AlertRulePreview>()
  const previewLoading = ref(false)

  function resetPreview() {
    request.cancel()
    preview.value = undefined
    previewLoading.value = false
  }

  async function previewCondition() {
    previewLoading.value = true
    preview.value = undefined
    error.value = ''

    try {
      const result = await request.run(signal =>
        api<AlertRulePreview>('alert-rules/preview', {
          method: 'POST',
          body: alertPreviewSchema.parse(form),
          signal
        })
      )

      if (result) {
        preview.value = result
      }
    } catch (failure) {
      error.value = apiErrorMessage(failure)
    } finally {
      previewLoading.value = request.running
    }
  }

  watch(
    () => [
      form.condition,
      form.noDataFor,
      form.timestampField,
      form.query,
      form.field,
      form.threshold,
      form.operator,
      form.reducer,
      form.dataSourceId,
      form.range
    ],
    resetPreview
  )
  onScopeDispose(resetPreview)

  return {
    preview,
    previewLoading,
    previewCondition,
    resetPreview
  }
}
