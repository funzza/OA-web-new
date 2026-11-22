<script setup lang="ts">
/**
 * 添加项目资料文件夹弹窗（T-0021）
 * 对照旧前端：src/components/Business/ProjectModal/ProjectModal.vue:1-237
 * LI-089：旧 :16 登记人下拉 v-for 未声明 index 却以 :key="index" 作键，导致重复/空键；
 *         新实现显式声明 (item, index) 并以唯一键 item.registrant 作为 key
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  listDatumRegistrantApi,
  pageDatumProjectApi,
  type DatumProjectItem,
  type DatumRegistrantItem
} from '@/api/profile-entrust'
import { DEFAULT_DATUM_PROJECT_QUERY } from '../types'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (
    e: 'confirm',
    payload: { bidId: number | string; projectName?: string; projectCode?: string }
  ): void
  (e: 'cancel'): void
}>()

/** 项目查询参数（对齐旧 ProjectModal.vue:113-118，pageSize 固定 5） */
const query = reactive({ ...DEFAULT_DATUM_PROJECT_QUERY })
const loading = ref(false)
const projectList = ref<DatumProjectItem[]>([])
const total = ref(0)
const registrantList = ref<DatumRegistrantItem[]>([])
const selected = ref<DatumProjectItem | null>(null)

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

async function loadRegistrant() {
  try {
    const res = await listDatumRegistrantApi()
    registrantList.value = Array.isArray(res) ? res : []
  } catch {
    registrantList.value = []
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageDatumProjectApi({
      registrant: query.registrant,
      keyword: query.keyword,
      pageNo: query.pageNo,
      pageSize: query.pageSize
    })
    projectList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadRegistrant()
  // 兜底：若组件挂载时弹窗已处于打开状态（如测试直接以 modelValue=true 挂载），同样拉取第 1 页
  if (props.modelValue) {
    Object.assign(query, DEFAULT_DATUM_PROJECT_QUERY)
    selected.value = null
    void loadData()
  }
})

/** 弹窗每次打开都重置查询条件与选中行（对齐旧 ProjectModal.vue:150-154 的 created 拉数 + 选中态） */
watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    Object.assign(query, DEFAULT_DATUM_PROJECT_QUERY)
    selected.value = null
    void loadData()
  }
)

function handleSearch() {
  query.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(query, DEFAULT_DATUM_PROJECT_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

function selectProject(row: DatumProjectItem) {
  selected.value = row
}

function handleConfirm() {
  if (!selected.value) {
    ElMessage.warning('请选择项目')
    return
  }
  emit('confirm', {
    bidId: selected.value.bidId ?? '',
    projectName: selected.value.projectName,
    projectCode: selected.value.projectCode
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
    title="选择项目"
    width="820px"
    confirm-text="确定"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div class="project-toolbar">
      <el-input
        v-model="query.keyword"
        placeholder="项目名称/编号"
        clearable
        class="keyword-input"
        @keyup.enter="handleSearch"
      />
      <el-select
        v-model="query.registrant"
        placeholder="请选择登记人"
        clearable
        class="registrant-select"
      >
        <el-option label="全部登记人" value="" />
        <!-- LI-089：显式声明 (item, index)，并以唯一键 item.registrant 作 key -->
        <el-option
          v-for="(item, index) in registrantList"
          :key="String(item.registrant ?? index)"
          :label="item.registrantName"
          :value="item.registrant"
        />
      </el-select>
      <el-button type="primary" @click="handleSearch">搜索</el-button>
      <el-button @click="handleReset">重置</el-button>
      <span v-if="selected" class="selected-hint">已选：{{ selected.projectName }}</span>
    </div>

    <OaTable
      :list="projectList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      :page-sizes="[5, 10, 20]"
      density="compact"
      row-key="bidId"
      class="dialog-table"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="projectCode" label="项目编号" min-width="160" show-overflow-tooltip />
      <el-table-column prop="projectName" label="项目名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="selectProject(row)">选择</el-button>
        </template>
      </el-table-column>
    </OaTable>
  </OaDialog>
</template>

<style scoped lang="scss">
.project-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.keyword-input {
  width: 200px;
}

.registrant-select {
  width: 180px;
}

.selected-hint {
  margin-left: auto;
  font-size: var(--font-size-caption);
  color: var(--blue);
  font-weight: 500;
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
