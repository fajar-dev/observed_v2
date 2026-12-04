<script setup lang="ts">
import { z } from 'zod'
import { name } from '#shared/domain/common'
import { rowWidths, rowWidthItems } from '#shared/domain/dashboard'

const localizedSchema = useLocalizedSchema()
const { t, localizeOptions } = useLocalization()

const { sectionOpen, sectionId, sectionForm, saveSection } = useDashboardEditor()
const schema = z.object({
  title: name,
  width: z.enum(rowWidths)
})
</script>

<template>
  <UModal
    v-model:open="sectionOpen"
    :title="sectionId ? t('dashboards.editRow') : t('dashboards.addRow')"
  >
    <template #body>
      <UForm
        novalidate
        :schema="localizedSchema(schema)"
        :state="sectionForm"
        class="flex flex-col gap-space-lg"
        @submit="saveSection"
      >
        <UFormField
          :label="t('dashboards.rowTitle')"
          name="title"
          required
        >
          <UInput
            v-model="sectionForm.title"
            class="w-full"
            autofocus
            :placeholder="t('dashboards.sensorOverviewExample')"
          />
        </UFormField>
        <UFormField
          :label="t('dashboards.rowWidth')"
          name="width"
          required
        >
          <USelect
            v-model="sectionForm.width"
            :aria-label="t('dashboards.rowWidth')"
            :items="localizeOptions(rowWidthItems)"
            :placeholder="t('common.selectRowWidth')"
            class="w-full"
          />
        </UFormField>
        <div class="flex justify-end gap-space-sm">
          <UButton
            :label="t('dashboards.cancel')"
            size="sm"
            color="neutral"
            variant="ghost"
            @click="sectionOpen = false"
          />
          <UButton
            :label="sectionId ? t('dashboards.saveRow') : t('dashboards.addRow')"
            size="sm"
            type="submit"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
