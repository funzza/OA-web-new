<script setup lang="ts">
/**
 * 单环节任务日志详情弹窗
 * 对照旧前端：src/views/flow/base/log/TaskLog.vue:1-126
 * 供流程图活动节点点击调用
 */

import { ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { listActTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    procInstId?: number | string | null
    actId?: number | string | null
    appendToBody?: boolean
  }>(),
  {
    procInstId: undefined,
    actId: undefined,
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
}>()

const loading = ref(false)
const logRecord = ref<FlowTaskLogItem | null>(null)

async function loadData() {
  if (
    props.procInstId === undefined ||
    props.procInstId === null ||
    props.actId === undefined ||
    props.actId === null
  ) {
    logRecord.value = null
    return
  }

  loading.value = true
  try {
    const list = await listActTaskLogApi({
      procInstId: props.procInstId,
      actInstId: props.actId
    })
    logRecord.value = Array.isArray(list) && list.length > 0 ? list[0] : null
  } catch {
    logRecord.value = null
  } finally {
    loading.value = false
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      loadData()
    }
  },
  { immediate: true }
)

function onConfirm() {
  emit('confirm')
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :append-to-body="props.appendToBody"
    title="环节任务日志"
    width="680px"
    confirm-text="我知道了"
    :show-cancel="false"
    @update:model-value="(val: boolean) => emit('update:modelValue', val)"
    @confirm="onConfirm"
  >
    <div v-loading="loading" class="task-log-body">
      <div class="task-header">
        当前任务：<strong>{{ logRecord?.actName || '—' }}</strong>
      </div>

      <div class="task-table-wrapper">
        <table class="task-table">
          <thead>
            <tr>
              <th>接收时间</th>
              <th>处理时间</th>
              <th>操作人</th>
              <th>操作状态</th>
              <th>用时</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{{ logRecord?.createTime || '—' }}</td>
              <td>{{ logRecord?.dealTime || '—' }}</td>
              <td>{{ logRecord?.dealUserName || '—' }}</td>
              <td>{{ logRecord?.actionName || '—' }}</td>
              <td>{{ logRecord?.useTime || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="task-suggest">
        <span class="suggest-label">处理意见或建议：</span>
        <span class="suggest-content">{{ logRecord?.suggest || '无' }}</span>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.task-log-body {
  min-height: 120px;
}

.task-header {
  font-size: var(--font-size-small);
  color: var(--text);
  margin-bottom: 14px;

  strong {
    color: var(--blue);
  }
}

.task-table-wrapper {
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  overflow: hidden;
  margin-bottom: 16px;
}

.task-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-small);

  th {
    background: var(--table-header-bg);
    padding: 10px 12px;
    font-weight: 600;
    text-align: left;
    color: var(--text);
    border-bottom: 1px solid var(--table-border);
  }

  td {
    padding: 10px 12px;
    color: var(--text);
    border-bottom: 1px solid var(--table-border);
  }

  tr:last-child td {
    border-bottom: none;
  }
}

.task-suggest {
  font-size: var(--font-size-small);
  padding: 10px 12px;
  background: var(--input-readonly-bg);
  border-radius: var(--radius-card);
  line-height: var(--line-height-base);

  .suggest-label {
    color: var(--muted);
  }

  .suggest-content {
    color: var(--text);
  }
}
</style>
