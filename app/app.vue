<script setup lang="ts">
import { product } from '#shared/config/product'

const { locale } = useLocalization()
useHead(() => ({ htmlAttrs: { lang: locale.value } }))
const image = new URL(product.logo, useRequestURL().origin).href
useSeoMeta({
  ogImage: image,
  ogImageAlt: product.title,
  twitterImage: image,
  twitterImageAlt: product.title
})
</script>

<template>
  <UApp :toaster="{ position: 'bottom-right', progress: false, duration: 5000, max: 3 }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
