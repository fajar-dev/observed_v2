<script setup lang="ts">
import 'swagger-ui-dist/swagger-ui.css'

const { t } = useLocalization()

const host = useTemplateRef('swaggerHost')
const loading = ref(true)
const notices = useNotifications()
let disposed = false
usePageSeo(
  () => t('apiDocumentation.apiReference'),
  () => t('apiDocumentation.observedHttpApiReferenceSchemasAuthenticationAndRequestExamples')
)

onMounted(async () => {
  try {
    const { default: SwaggerUI } = await import('swagger-ui-dist/swagger-ui-bundle.js')

    if (disposed || !host.value) {
      return
    }

    SwaggerUI({
      domNode: host.value,
      url: '/swagger.yml',
      layout: 'BaseLayout',
      deepLinking: true,
      filter: true,
      displayRequestDuration: true,
      docExpansion: 'none',
      defaultModelsExpandDepth: 0,
      tryItOutEnabled: false,
      persistAuthorization: false,
      queryConfigEnabled: false,
      withCredentials: true,
      validatorUrl: 'none',
      onComplete: () => {
        loading.value = false
      }
    })
  } catch {
    loading.value = false
    notices.add({
      get title() {
        return t('apiDocumentation.couldNotLoadApiReference')
      },
      get description() {
        return t('apiDocumentation.reloadThisPageToTryAgain')
      },
      color: 'error'
    })
  }
})
onBeforeUnmount(() => {
  disposed = true
})
</script>

<template>
  <div
    data-api-documentation
    class="documentation-shell min-h-dvh"
  >
    <DocumentationHeader api />
    <main>
      <UContainer class="flex justify-end py-space-sm">
        <UButton
          href="/swagger.yml"
          :label="t('common.swaggerYml')"
          icon="i-lucide-download"
          download="swagger.yml"
          color="neutral"
          variant="ghost"
          size="sm"
        />
      </UContainer>
      <p
        v-if="loading"
        role="status"
        class="p-space-lg text-center text-sm text-muted"
      >
        {{ t('apiDocumentation.loadingApiReference') }}
      </p>
      <div
        ref="swaggerHost"
        :aria-label="t('apiDocumentation.observedSwaggerUi')"
      />
    </main>
  </div>
</template>

<style scoped>
[data-api-documentation] {
  background: var(--color-white);
  color-scheme: light;
}
[data-api-documentation] :deep(.swagger-ui) {
  font-family: var(--font-sans);
}
</style>
