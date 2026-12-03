<script setup lang="ts">
import { z } from 'zod'
import { name } from '#shared/domain/common'
import { rowWidths, rowWidthItems } from '#shared/domain/dashboard'

const { sectionOpen, sectionId, sectionForm, saveSection } = useDashboardEditor()
const schema = z.object({
  title: name,
  width: z.enum(rowWidths)
})
</script>

<template>
  <UModal
    v-model:open="sectionOpen"
    :title="sectionId ? 'Edit row' : 'Add row'"
  >
    <template #body>
      <UForm
        :schema="schema"
        :state="sectionForm"
        class="flex flex-col gap-space-lg"
        @submit="saveSection"
      >
        <UFormField
          label="Row title"
          name="title"
          required
        >
          <UInput
            v-model="sectionForm.title"
            class="w-full"
            autofocus
            placeholder="Overview metrics"
          />
        </UFormField>
        <UFormField
          label="Row width"
          name="width"
          required
        >
          <USelect
            v-model="sectionForm.width"
            aria-label="Row width"
            :items="rowWidthItems"
            placeholder="Select row width"
            class="w-full"
          />
        </UFormField>
        <div class="flex justify-end gap-space-sm">
          <UButton
            label="Cancel"
            size="sm"
            color="neutral"
            variant="outline"
            @click="sectionOpen = false"
          />
          <UButton
            :label="sectionId ? 'Save row' : 'Add row'"
            size="sm"
            type="submit"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
