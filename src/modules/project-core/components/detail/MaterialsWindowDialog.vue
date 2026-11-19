<script setup lang="ts">
/**
 * 主材应耗实耗对比弹窗（T-0032）
 * 对照旧 show/MaterialsList.vue:1-258。
 * LI-111③：输入绑 typeName，API 层映射后端 metericalType。
 */
import { reactive, ref, watch } from 'vue'
import { getProjectMaterialWindowApi } from '@/api/project/core'
import { normalizePageResult } from '../../composables/useProjectCorePure'
import { MATERIAL_WINDOW_COLUMNS } from '../../constants'
import type { ProjectMaterialWindowRow } from '@/api/project/coreTypes'
import type { ProjectNormalizedPage } from '../../types'

const props = withDefaults(defineProps<{ modelValue?: boolean; projectId?: string }>(), {
  modelValue: false,
  projectId: ''
})
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'select', row: ProjectMaterialWindowRow | null): void
}>()
const param = reactive({ typeName: '', pageNo: 1, pageSize: 5 })

function createMaterialPage(): ProjectNormalizedPage<ProjectMaterialWindowRow> {
  return { list: [], total: 0, pageNo: 1, pageSize: param.pageSize, pages: 0 }
}

const pageInfo = reactive(createMaterialPage())
const loading = ref(false)
const currentRow = ref<ProjectMaterialWindowRow | null>(null)

async function loadList(): Promise<void> {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await getProjectMaterialWindowApi({
      projectId: props.projectId,
      typeName: param.typeName,
      pageNo: param.pageNo,
      pageSize: param.pageSize
    })
    Object.assign(pageInfo, normalizePageResult<ProjectMaterialWindowRow>(res))
    currentRow.value = null
  } finally {
    loading.value = false
  }
}

function onSearch(): void {
  param.pageNo = 1
  void loadList()
}

function onPageChange(pageNo: number): void {
  param.pageNo = pageNo
  void loadList()
}

function onConfirm(): void {
  emit('select', currentRow.value)
  emit('update:modelValue', false)
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    // 每次打开都全量重置查询条件/页码/分页数据/选中行，严禁残留上一次项目的数据（铁律 5）
    param.typeName = ''
    param.pageNo = 1
    currentRow.value = null
    Object.assign(pageInfo, createMaterialPage())
    void loadList()
  }
)
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="主材应耗实耗对比"
    width="900px"
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <div class="material-filter">
      <span class="material-filter-label">主材名称：</span>
      <el-input
        v-model="param.typeName"
        placeholder="请输入主材名称"
        clearable
        class="material-filter-input"
        @keyup.enter="onSearch"
      />
      <el-button type="primary" @click="onSearch">搜索</el-button>
    </div>
    <el-table
      v-loading="loading"
      :data="pageInfo.list"
      border
      highlight-current-row
      empty-text="没有数据"
      @current-change="(row: ProjectMaterialWindowRow | null) => (currentRow = row)"
    >
      <el-table-column
        v-for="column in MATERIAL_WINDOW_COLUMNS"
        :key="column.key"
        :prop="column.key"
        :label="column.label"
        show-overflow-tooltip
      />
    </el-table>
    <div class="material-pagination">
      <el-pagination
        :current-page="pageInfo.pageNo"
        :page-size="pageInfo.pageSize"
        :total="pageInfo.total"
        layout="prev, pager, next, jumper, total"
        prev-text="上页"
        next-text="下页"
        @current-change="onPageChange"
      />
    </div>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :disabled="!currentRow" @click="onConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.material-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.material-filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
}
.material-filter-input {
  width: 300px;
}
.material-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
