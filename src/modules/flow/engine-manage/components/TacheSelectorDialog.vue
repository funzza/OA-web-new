<script setup lang="ts">
/**
 * 环节选择弹窗（流程图设计器双击工作节点绑定环节）
 * 对照旧前端：src/views/flow/manage/tache/TacheSelector.vue:1-249
 * 交互：环节名称查询 + 环节表格单选 + 确定/取消；
 * 确认时向父级传出 { tacheId, tacheName }（父级回填节点 tacheId 与 text）。
 * 查询口径：默认 pageTacheApi({ pageNo: 1, pageSize: 8, tacheName: '', state: 1, entId: '', deleteMark: 0 })，
 * 对齐旧 paramData 原值（AGENTS.md 接口契约零改动，经 Lead 裁定选 B）。
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageTacheApi, type TacheItem } from '@/api/flow/engineManage'
import { getTacheGridStateLabel } from '../composables/engineManagePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    appendToBody?: boolean
  }>(),
  {
    appendToBody: true
  }
)

/** 确认传出的环节信息（对齐旧 WfDraw.vue:375-378 submitTacheHandler：仅需 tacheId/tacheName） */
export interface SelectedTache {
  tacheId: number | string
  tacheName: string
}

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', tache: SelectedTache): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const tacheList = ref<TacheItem[]>([])
const total = ref(0)
/** 当前单选行（对齐旧 currRow，确定按钮依赖其有效性） */
const currRow = ref<TacheItem | null>(null)

/** 初始查询参数（旧 TacheSelector.vue:64-71 paramData 原值：默认只列启用环节、每页 8 条） */
const initialQuery = {
  tacheName: '',
  state: 1,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: 8
}

const query = reactive({ ...initialQuery })

/** 加载环节分页列表 */
async function loadData() {
  loading.value = true
  try {
    const res = await pageTacheApi({ ...query })
    tacheList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询（重置到第一页） */
function handleSearch() {
  query.pageNo = 1
  loadData()
}

/** 重置查询条件并重载（对齐旧 reloadData：恢复 paramData 全部初值） */
function handleReset() {
  Object.assign(query, initialQuery)
  loadData()
}

/** 分页事件 */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  loadData()
}

/** 行单击选中 */
function handleRowClick(row: unknown) {
  currRow.value = row as TacheItem
}

/** 当前行是否选中（单选高亮） */
function isRowSelected(row: TacheItem): boolean {
  return !!currRow.value && currRow.value.tacheId === row.tacheId
}

/** 确定：未选中时拦截，否则传出选中环节 */
function handleConfirm() {
  if (!currRow.value || !currRow.value.tacheId) {
    ElMessage.warning('请选择环节信息。')
    return
  }
  emit('confirm', {
    tacheId: currRow.value.tacheId as number | string,
    tacheName: currRow.value.tacheName ?? ''
  })
  emit('update:modelValue', false)
}

/** 环节类型展示（后端 TfmTache.java:40-43：1 自动环节 2 人工环节 4 辅助环节） */
function getTacheTypeLabel(tacheType: unknown): string {
  switch (Number(tacheType)) {
    case 1:
      return '自动环节'
    case 2:
      return '人工环节'
    case 4:
      return '辅助环节'
    default:
      return '-'
  }
}

/** 取消 */
function handleCancel() {
  emit('cancel')
  emit('update:modelValue', false)
}

/** 弹窗打开时加载数据并清空选中，关闭时清空选中（对齐旧 watch showModal） */
watch(
  () => props.modelValue,
  (val) => {
    currRow.value = null
    if (val) {
      loadData()
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="环节选择"
    width="640px"
    :append-to-body="props.appendToBody"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div class="tache-selector">
      <div class="selector-search">
        <el-input
          v-model="query.tacheName"
          placeholder="环节名称"
          clearable
          class="selector-input"
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button class="reset-btn" @click="handleReset">重置</el-button>
      </div>

      <OaTable
        :list="tacheList"
        :total="total"
        :loading="loading"
        :page-no="query.pageNo"
        :page-size="query.pageSize"
        row-key="tacheId"
        @row-click="handleRowClick"
        @pagination-change="handlePaginationChange"
      >
        <el-table-column label="选择" width="70" align="center">
          <template #default="{ row }">
            <span class="row-radio" :class="{ 'is-active': isRowSelected(row) }"></span>
          </template>
        </el-table-column>
        <el-table-column prop="tacheName" label="环节名称" min-width="140" />
        <el-table-column prop="tacheDesc" label="环节简介" min-width="200" />
        <el-table-column prop="tacheType" label="环节类型" min-width="110">
          <template #default="{ row }">
            <span>{{ getTacheTypeLabel(row.tacheType) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="state" label="启用状态" min-width="100">
          <template #default="{ row }">
            <span>{{ getTacheGridStateLabel(row.state) }}</span>
          </template>
        </el-table-column>
      </OaTable>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.selector-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.selector-input {
  width: 220px;
}

.reset-btn {
  border-color: var(--input-border);
  color: var(--text);

  &:hover {
    border-color: var(--input-border-hover);
    color: var(--blue);
    background-color: var(--blue-pale);
  }
}

.row-radio {
  display: inline-block;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid var(--input-border);
  border-radius: 50%;
  vertical-align: middle;

  &.is-active {
    border-color: var(--blue);
    background-color: var(--blue);
    box-shadow: inset 0 0 0 2px var(--card);
  }
}
</style>
