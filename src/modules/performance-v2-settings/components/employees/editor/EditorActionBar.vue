<template>
  <div v-if="!readOnly" class="action-bar">
    <!-- 保存阻断原因（旧 :437-442）：按钮旁以业务语言逐条解释，修复输入即恢复 -->
    <div v-if="blockers.length" class="save-blockers" data-test="save-blockers">
      <div class="save-blockers-title">
        <el-icon><Warning /></el-icon> 暂不能保存，请先处理：
      </div>
      <div v-for="(err, idx) in blockers" :key="idx" class="save-blocker-item">
        {{ err.message }}
      </div>
    </div>
    <div class="action-buttons">
      <el-button @click="emit('cancel')">取消</el-button>
      <el-button
        type="primary"
        :loading="saving"
        :disabled="!canSave"
        data-test="save-button"
        @click="emit('save')"
        >保存配置</el-button
      >
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——操作栏（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :431-452 的操作栏等价改写（只读参照 76d3468 基准）：非只读时显示；
 * 保存被阻断时在按钮旁逐条展示阻断原因（2026-09-06 UAT 结论：仅禁用
 * 按钮会让用户以为"点了没反应"，修复输入后原因消失并恢复原确认流程）；
 * 取消→返回列表；保存按钮 loading=saving、disabled=!canSave。
 */
import { Warning } from '@element-plus/icons-vue'
import type { ConfigError } from '../../../models/employee-config-validation'

defineProps<{
  /** 只读时整条操作栏不渲染（旧 v-if="!isReadOnly"） */
  readOnly: boolean
  /** 保存阻断原因列表（旧 evaluatorErrors） */
  blockers: ConfigError[]
  /** 保存请求进行中（旧 saving） */
  saving: boolean
  /** 保存能力汇总闸门（旧 canSave） */
  canSave: boolean
}>()

const emit = defineEmits<{
  /** 取消（旧 goBack） */
  (e: 'cancel'): void
  /** 保存（旧 handleSave） */
  (e: 'save'): void
}>()
</script>

<style scoped>
.action-bar {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 0;
  margin-left: auto;
}

.save-blockers {
  flex: 1 1 320px;
  max-width: 560px;
  padding: 10px 12px;
  background: var(--red-light-9);
  border-radius: 4px;
  color: var(--red);
  font-size: var(--font-size-small);
  text-align: left;
}

.save-blockers-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.save-blocker-item {
  margin: 2px 0 2px 20px;
}
</style>
