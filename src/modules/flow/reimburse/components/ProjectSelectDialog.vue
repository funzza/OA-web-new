<template>
  <OaBuildProjectSelectDialog
    :visible="props.visible"
    :flag="props.flag"
    second-column="projectCateName"
    :show-reset="true"
    @update:visible="(val) => emit('update:visible', val)"
    @confirm="(project) => emit('confirm', project)"
    @cancel="emit('cancel')"
  />
</template>

<script setup lang="ts">
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    flag?: number
  }>(),
  {
    flag: 6
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BuildProjectItem): void
  (e: 'cancel'): void
}>()
</script>
