<template>
  <div class="recovery-groups-bar">
    <div class="recovery-group-tabs">
      <span
        v-for="(group, index) in groups"
        :key="'rg-' + index"
        :class="['recovery-group-tab', { active: index === activeIndex }]"
        @click="emit('select', index)"
        >{{ group.name || '未命名组' + (index + 1) }}（{{ group.staffIds.length }}人）</span
      >
      <el-button
        link
        type="primary"
        size="small"
        :icon="Plus"
        :disabled="locked"
        @click="emit('add')"
      >
        新增发布组
      </el-button>
    </div>
    <el-button
      v-if="groups.length > 0"
      link
      type="primary"
      size="small"
      class="recovery-group-remove"
      :disabled="locked"
      @click="emit('remove')"
      >删除当前组</el-button
    >
  </div>
</template>

<script setup lang="ts">
/**
 * 恢复草案组页签栏（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:551-575：组页签
 * `{{name||'未命名组'+(idx+1)}}（{{staffIds.length}}人）`、新增发布组与
 * 删除当前组（均受 recoveryLocked 冻结）。
 */
import { Plus } from '@element-plus/icons-vue'
import type { RecoveryDraftRow } from '../../models/recovery-draft'

defineProps<{
  /** 恢复草案行 */
  groups: RecoveryDraftRow[]
  /** 当前激活组下标 */
  activeIndex: number
  /** recoveryLocked 冻结 */
  locked: boolean
}>()

const emit = defineEmits<{
  /** 选中组 */
  (e: 'select', index: number): void
  /** 新增发布组 */
  (e: 'add'): void
  /** 删除当前组 */
  (e: 'remove'): void
}>()
</script>

<style scoped>
.recovery-groups-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.recovery-group-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.recovery-group-tab {
  padding: 2px 8px;
  border: 1px solid var(--line);
  border-radius: 4px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  cursor: pointer;
}

.recovery-group-tab.active {
  border-color: var(--blue);
  color: var(--blue);
}
</style>
