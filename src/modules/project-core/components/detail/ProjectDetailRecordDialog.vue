<script setup lang="ts">
/**
 * 项目修改记录弹窗（T-0032）
 * 旧 Detail.vue:2040-2048（fieldsLog 死配置）、2509-2525（scanLogDetail）未接线；
 * 本卡按任务卡补：GET /project/build/listProjectRec + POST /project/build/getProjectRec。
 */
import { computed, ref, watch } from 'vue'
import { getProjectRecApi, listProjectRecApi } from '@/api/project/core'
import type { ProjectFormInfo, ProjectRecItem } from '@/api/project/coreTypes'

const props = withDefaults(defineProps<{ modelValue?: boolean; projectId?: string }>(), {
  modelValue: false,
  projectId: ''
})
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
const records = ref<ProjectRecItem[]>([])
const loading = ref(false)
const snapshot = ref<ProjectFormInfo | null>(null)
const snapshotLoading = ref(false)

const snapshotRows = computed(() => {
  if (!snapshot.value) return []
  return Object.entries(snapshot.value)
    .filter(
      ([key, value]) =>
        key !== 'projectManagePersons' && value !== null && value !== undefined && value !== ''
    )
    .slice(0, 60)
    .map(([key, value]) => ({ key, value: String(value) }))
})

async function loadRecords(): Promise<void> {
  if (!props.projectId) return
  loading.value = true
  try {
    records.value = await listProjectRecApi(props.projectId)
    snapshot.value = null
  } finally {
    loading.value = false
  }
}

async function onViewSnapshot(row: ProjectRecItem): Promise<void> {
  if (row.seqId === undefined || row.seqId === null || row.seqId === '') return
  snapshotLoading.value = true
  try {
    snapshot.value = await getProjectRecApi(row.seqId)
  } finally {
    snapshotLoading.value = false
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) void loadRecords()
  }
)
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="修改记录"
    width="900px"
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <el-table
      v-loading="loading"
      :data="records"
      border
      stripe
      empty-text="暂无修改记录"
      @row-click="onViewSnapshot"
    >
      <el-table-column prop="projectName" label="项目名称" min-width="220" />
      <el-table-column prop="modifyUserName" label="变更人" width="140" />
      <el-table-column prop="modifyTime" label="变更时间" width="200" />
      <el-table-column label="操作" width="120">
        <template #default="{ row }"
          ><el-button type="primary" link size="small" @click.stop="onViewSnapshot(row)"
            >查看快照</el-button
          ></template
        >
      </el-table-column>
    </el-table>
    <div v-if="snapshot" v-loading="snapshotLoading" class="snapshot-box">
      <p class="snapshot-title">历史快照</p>
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item v-for="item in snapshotRows" :key="item.key" :label="item.key">{{
          item.value
        }}</el-descriptions-item>
      </el-descriptions>
    </div>
    <template #footer
      ><el-button type="primary" @click="emit('update:modelValue', false)"
        >关闭</el-button
      ></template
    >
  </el-dialog>
</template>

<style scoped lang="scss">
.snapshot-box {
  margin-top: 16px;
  max-height: 360px;
  overflow-y: auto;
}
.snapshot-title {
  margin: 0 0 8px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
</style>
