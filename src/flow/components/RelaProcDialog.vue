<script setup lang="ts">
/**
 * 关联流程公共弹窗
 * 对照旧前端：src/views/flow/base/rela_proc/RelaProc.vue:1-157
 * 落实决策：D22（点击行跳转采用 ?? '' 空值保护）
 */

import { ref, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { listBidProcApi, listProjectProcApi, type RelaProcItem } from '@/api/flow/inst'
import { sanitizeInternalRoutePath } from '@/core/utils/safeRedirect'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    bidId?: number | string | null
    projectId?: number | string | null
    title?: string
    appendToBody?: boolean
  }>(),
  {
    bidId: undefined,
    projectId: undefined,
    title: '项目',
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
}>()

const router = useRouter()
const loading = ref(false)
const flowList = ref<RelaProcItem[]>([])

const dialogTitle = computed(() => {
  return `【${props.title || '项目'}】所关联项目`
})

async function loadData() {
  const bId = Number(props.bidId || 0)
  const pId = Number(props.projectId || 0)

  if (bId <= 0 && pId <= 0) {
    flowList.value = []
    return
  }

  loading.value = true
  try {
    if (bId > 0) {
      const list = await listBidProcApi({ bidId: bId })
      flowList.value = Array.isArray(list) ? list : []
    } else if (pId > 0) {
      const list = await listProjectProcApi({ projectId: pId })
      flowList.value = Array.isArray(list) ? list : []
    }
  } catch {
    flowList.value = []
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

function onRowClick(row: RelaProcItem) {
  const safeBaseUrl = sanitizeInternalRoutePath(row.baseUrl)
  if (!safeBaseUrl) return

  // 严格对齐 D22 空串保护
  const queryStr = [
    `wfInstId=${row.wfInstId ?? ''}`,
    `procInstId=${row.procInstId ?? ''}`,
    `tacheCode=${row.tacheCode ?? ''}`,
    `taskId=${row.taskId ?? ''}`,
    `isH=${row.isH ?? ''}`,
    `userId=${row.userId ?? ''}`
  ].join('&')

  const separator = safeBaseUrl.includes('?') ? '&' : '?'
  const targetUrl = `${safeBaseUrl}${separator}${queryStr}`

  emit('update:modelValue', false)
  router.push(targetUrl)
}

function onConfirm() {
  emit('confirm')
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :append-to-body="props.appendToBody"
    :title="dialogTitle"
    width="860px"
    confirm-text="我知道了"
    :show-cancel="false"
    @update:model-value="(val: boolean) => emit('update:modelValue', val)"
    @confirm="onConfirm"
  >
    <div v-loading="loading" class="rela-proc-body">
      <el-table
        :data="flowList"
        border
        style="width: 100%"
        empty-text="没有数据"
        @row-click="onRowClick"
      >
        <el-table-column prop="wfCateName" label="流程类型" min-width="120" />
        <el-table-column prop="wfName" label="流程名称" min-width="140" />
        <el-table-column prop="wfTitle" label="流程标题" min-width="180">
          <template #default="{ row }">
            <span class="proc-title-link">{{ row.wfTitle || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="isH" label="是否归档" width="100">
          <template #default="{ row }">
            <el-tag :type="Number(row.isH) === 1 ? 'info' : 'success'" size="small">
              {{ Number(row.isH) === 1 ? '已归档' : '未归档' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createMan" label="发起人" width="110" />
        <el-table-column prop="createTime" label="发起时间" width="160" />
      </el-table>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.rela-proc-body {
  min-height: 200px;

  :deep(.el-table__row) {
    cursor: pointer;
  }
}

.proc-title-link {
  color: var(--blue);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}
</style>
