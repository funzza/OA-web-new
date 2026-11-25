<script setup lang="ts">
/**
 * 员工入职记录（关联求职申请流程）区块
 * 对照旧前端 RegularWorkerApply.vue:63-97：
 * - 非编辑态展示已关联的求职申请单标题（点击跳转 /flow/jobapply?wfInstId=）
 * - 仅 HRProcess 环节的人事部机构用户可改选关联流程并「确认」绑定
 */

import type { JobApplyFlowItem } from '@/api/flow/hr-staff'

const props = withDefaults(
  defineProps<{
    /** 候选关联流程列表 */
    relevanceFlowList: JobApplyFlowItem[]
    /** 已关联的流程实例 ID */
    relationJobApplyWfInstId: number | string
    /** 已关联的求职申请单标题 */
    jobApplyWfInstIdName: string
    /** 是否处于 HRProcess 环节的人事部机构用户 */
    isHRProcessTache: boolean
  }>(),
  {}
)

const emit = defineEmits<{
  (e: 'change', value: number | string): void
  (e: 'save'): void
  (e: 'show-flow'): void
}>()

function onSelectChange(value: unknown) {
  emit('change', (value ?? '') as number | string)
}
</script>

<template>
  <div class="relevance-flow-block">
    <label class="block-label">员工入职记录：</label>
    <div class="block-body">
      <!-- 已关联标题：只读跳转（使用语义按钮替代伪协议锚点以兼容严格 CSP） -->
      <button
        v-if="props.jobApplyWfInstIdName && !props.isHRProcessTache"
        type="button"
        class="flow-link"
        @click="emit('show-flow')"
      >
        {{ props.jobApplyWfInstIdName }}
      </button>

      <!-- HRProcess 环节：改选关联流程 + 确认绑定 -->
      <template v-if="props.isHRProcessTache">
        <el-select
          :model-value="props.relationJobApplyWfInstId"
          placeholder="请选择其他入职记录..."
          class="flow-select"
          @update:model-value="onSelectChange"
        >
          <el-option
            v-for="item in props.relevanceFlowList"
            :key="String(item.wfInstId)"
            :label="item.wfTitle"
            :value="item.wfInstId ?? ''"
          />
        </el-select>
        <el-button type="primary" size="small" @click="emit('save')">确认</el-button>
      </template>

      <span v-if="!props.jobApplyWfInstIdName && !props.isHRProcessTache" class="empty-tip">—</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.relevance-flow-block {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 17px;

  .block-label {
    flex: none;
    width: 110px;
    font-size: var(--font-size-small);
    color: var(--muted);
    line-height: 32px;
  }

  .block-body {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .flow-select {
    flex: 1;
    min-width: 0;
  }

  .flow-link {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    text-align: left;
    font-size: var(--font-size-base);
    color: var(--blue);
    font-weight: 600;
    text-decoration: underline;
    word-break: break-all;

    &:hover {
      color: var(--blue-hover);
    }
  }

  .empty-tip {
    color: var(--readonly-text);
  }
}

@media (max-width: 760px) {
  .relevance-flow-block {
    flex-direction: column;
    gap: 6px;

    .block-label {
      width: 100%;
      line-height: 1.4;
    }
  }
}
</style>
