<script setup lang="ts">
/**
 * V1 合同台账品种明细编辑器（任务卡 T-0034）
 * 旧 Contract.vue:223-247,731-741：品种/单价/数量三列，可增加行，首行不可删除。
 */
import type { ConbookSpeciesItem } from '@/api/project/contract'

const props = defineProps<{ items: ConbookSpeciesItem[] }>()
const emit = defineEmits<{ (e: 'add'): void; (e: 'remove', index: number): void }>()
</script>

<template>
  <div class="species-editor">
    <div v-for="(item, index) in props.items" :key="index" class="species-row">
      <el-input v-model="item.species" placeholder="品种" />
      <el-input v-model="item.unitPrice" placeholder="单价" />
      <el-input v-model="item.num" placeholder="数量" />
      <el-button v-if="index > 0" type="danger" @click="emit('remove', index)">删除</el-button>
    </div>
    <el-button type="primary" plain size="small" @click="emit('add')">增加</el-button>
  </div>
</template>

<style scoped lang="scss">
.species-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.species-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr auto;
  gap: 8px;
}
</style>
