<script setup lang="ts">
import 'swagger-ui-dist/swagger-ui.css'

const host = useTemplateRef('swaggerHost')
const loading = ref(true)
const notices = useNotifications()
let disposed = false
usePageSeo(
  'API reference',
  'Observed HTTP API reference, schemas, authentication and request examples.'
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
      title: 'Could not load API reference',
      description: 'Reload this page to try again.',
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
          label="swagger.yml"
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
        Loading API reference…
      </p>
      <div
        ref="swaggerHost"
        aria-label="Observed Swagger UI"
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
