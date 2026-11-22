<script setup lang="ts">
/**
 * 资料目标文件夹选择弹窗（T-0021）
 * 复用给我的资料列表、我的资料详情列表、资料详细三个页面的「复制到 / 移动到」
 * 对照旧前端：src/components/Business/DatumModal/DatumModal.vue:1-219
 * LI-089：旧 :160-166 在 forEach 内执行 splice(index, index + 1) 过滤已选源文件夹，既漏删又错删；
 *         新实现改用 filterSelectableTargetFolders 不可变过滤，且不修改入参数组
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Folder } from '@element-plus/icons-vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageDatumApi, type DatumItem } from '@/api/profile-entrust'
import {
  buildDatumFolderQuery,
  filterSelectableTargetFolders,
  formatDatumModifyTime
} from '../composables/profileEntrustPure'
import { DEFAULT_DATUM_FOLDER_QUERY } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    /** 已选中的源文件夹 ID，用于从目标文件夹列表中剔除自身（LI-089） */
    fromDatumIds?: Array<number | string>
  }>(),
  {
    title: '选择目标文件夹',
    fromDatumIds: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', payload: { datumId: number | string; datumName: string }): void
  (e: 'cancel'): void
}>()

/** 目标文件夹查询参数（对齐旧 DatumModal.vue:102-105，pageSize 固定 5） */
const query = reactive({ ...DEFAULT_DATUM_FOLDER_QUERY })
const loading = ref(false)
const folderList = ref<DatumItem[]>([])
const total = ref(0)
const selected = ref<DatumItem | null>(null)

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 目标文件夹列表：不可变剔除已选源文件夹，禁止复制/移动到自身（LI-089） */
const selectableFolders = computed(() =>
  filterSelectableTargetFolders(folderList.value, props.fromDatumIds)
)

async function loadData() {
  loading.value = true
  try {
    const res = await pageDatumApi(buildDatumFolderQuery(query))
    folderList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 弹窗打开时重置查询条件与选中行，并拉取第 1 页 */
watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    Object.assign(query, DEFAULT_DATUM_FOLDER_QUERY)
    selected.value = null
    void loadData()
  }
)

/** 兜底：若组件挂载时弹窗已处于打开状态（如测试直接以 modelValue=true 挂载），同样拉取第 1 页 */
onMounted(() => {
  if (props.modelValue) {
    Object.assign(query, DEFAULT_DATUM_FOLDER_QUERY)
    selected.value = null
    void loadData()
  }
})

function handleSearch() {
  query.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(query, DEFAULT_DATUM_FOLDER_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

function selectFolder(row: DatumItem) {
  selected.value = row
}

function handleConfirm() {
  if (!selected.value) {
    ElMessage.warning('请选择目标文件夹')
    return
  }
  emit('confirm', {
    datumId: selected.value.datumId ?? '',
    datumName: selected.value.datumName ?? ''
  })
  visible.value = false
}

function handleCancel() {
  emit('cancel')
  visible.value = false
}
</script>

<template>
  <!-- 弹窗经 ElDialog teleport 挂载到 body（OaDialog 默认 appendToBody: true），防止 SPA 切路由卸载时锁死 -->
  <OaDialog
    v-model="visible"
    :title="props.title"
    width="820px"
    confirm-text="确定"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div class="folder-toolbar">
      <el-input
        v-model="query.datumName"
        placeholder="请输入资料名称"
        clearable
        class="folder-search-input"
        @keyup.enter="handleSearch"
      />
      <el-button type="primary" @click="handleSearch">搜索</el-button>
      <el-button @click="handleReset">重置</el-button>
      <span v-if="selected" class="selected-hint">已选：{{ selected.datumName }}</span>
    </div>

    <OaTable
      :list="selectableFolders"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      :page-sizes="[5, 10, 20]"
      density="compact"
      row-key="datumId"
      class="dialog-table"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column label="资料名称" min-width="240" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="folder-name">
            <el-icon><Folder /></el-icon>
            <span>{{ row.datumName }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column label="修改时间" min-width="170">
        <template #default="{ row }">
          <span>{{ formatDatumModifyTime(row.modifyTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="selectFolder(row)">选择</el-button>
        </template>
      </el-table-column>
    </OaTable>
  </OaDialog>
</template>

<style scoped lang="scss">
.folder-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.folder-search-input {
  width: 220px;
}

.selected-hint {
  margin-left: auto;
  font-size: var(--font-size-caption);
  color: var(--blue);
  font-weight: 500;
}

.folder-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dialog-table {
  padding: 12px 14px;
  box-shadow: none;

  :deep(.table-pagination) {
    justify-content: flex-end;
    overflow-x: auto;
  }

  :deep(.el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    row-gap: 8px;
    max-width: 100%;
  }
}
</style>
