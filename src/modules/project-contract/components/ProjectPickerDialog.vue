<script setup lang="ts">
/**
 * 关联项目选择弹窗（任务卡 T-0034）
 * 复刻旧 src/views/project/show/ProjectList.vue：
 * - 项目名称/编号关键字 + 登记人下拉 + 分页 pageSize 5（旧 :21-45,176-190）
 * - 单一勾选后确定回传项目（旧 :60-73,250-275）
 * 接口只读复用 build.ts：POST /project/build/page、GET /project/build/listRegistrant
 */
import { computed, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { listBuildRegistrantApi, pageBuildProjectApi } from '@/api/project/build'
import type { BuildProjectItem, BuildRegistrantItem } from '@/api/project/build'
import { toNumber, toPageCount } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    projectId?: string | number
    title?: string
  }>(),
  { projectId: '', title: '选择项目' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'select', payload: { projectId: string | number; projectName: string }): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const keyword = ref('')
const registrant = ref('')
const list = ref<BuildProjectItem[]>([])
const total = ref(0)
const pages = ref(1)
const pageNo = ref(1)
const pageSize = 5
const loading = ref(false)
const staffList = ref<BuildRegistrantItem[]>([])
const selectedRow = ref<BuildProjectItem | null>(null)

async function loadStaff() {
  try {
    const rawStaff = await listBuildRegistrantApi()
    staffList.value = Array.isArray(rawStaff) ? rawStaff : []
  } catch {
    staffList.value = []
  }
}

async function loadList() {
  loading.value = true
  try {
    const res = await pageBuildProjectApi({
      keyword: keyword.value,
      registrant: registrant.value,
      pageNo: pageNo.value,
      pageSize,
      projectCate: '',
      manager: '',
      engineer: '',
      startTime: '',
      endTime: '',
      areaName: '',
      bidDate: ''
    })
    const pageInfo = res?.pageInfo
    list.value = Array.isArray(pageInfo?.list) ? pageInfo.list : []
    total.value = toNumber(pageInfo?.total)
    pages.value = toPageCount(pageInfo?.pages)
    if (props.projectId) {
      selectedRow.value =
        list.value.find((item) => String(item.projectId) === String(props.projectId)) ?? null
    }
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  void loadList()
}

function onPageChange(page: number) {
  pageNo.value = page
  void loadList()
}

// el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 BuildProjectItem 必填 projectId/projectName）；
// 按行契约收敛为选中行（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）。
function onRowClick(row: unknown) {
  selectedRow.value = row as BuildProjectItem
}

function onConfirm() {
  if (!selectedRow.value) return
  emit('select', {
    projectId: selectedRow.value.projectId,
    projectName: String(selectedRow.value.projectName ?? '')
  })
  visible.value = false
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    selectedRow.value = null
    pageNo.value = 1
    keyword.value = ''
    registrant.value = ''
    void loadStaff()
    void loadList()
  }
)
</script>

<template>
  <OaDialog v-model="visible" :title="props.title" width="760px" @confirm="onConfirm">
    <div class="picker-filters">
      <el-input v-model="keyword" placeholder="项目名称/编号" clearable @keyup.enter="onSearch" />
      <el-select v-model="registrant" placeholder="全部登记人" clearable class="picker-select">
        <el-option label="全部登记人" value="" />
        <el-option
          v-for="item in staffList"
          :key="String(item.registrant)"
          :label="item.registrantName"
          :value="String(item.registrant)"
        />
      </el-select>
      <el-button type="primary" @click="onSearch">搜索</el-button>
    </div>
    <el-table
      v-loading="loading"
      :data="list"
      border
      highlight-current-row
      max-height="320"
      @row-click="onRowClick"
    >
      <el-table-column width="50">
        <template #default="{ row }">
          <input
            type="radio"
            name="project-picker"
            :checked="String(selectedRow?.projectId ?? '') === String(row.projectId)"
            @change="onRowClick(row)"
          />
        </template>
      </el-table-column>
      <el-table-column prop="projectCode" label="项目编号" min-width="120" />
      <el-table-column prop="projectName" label="项目名称" min-width="220" />
      <el-table-column prop="registrantName" label="登记人" min-width="100" />
    </el-table>
    <el-pagination
      class="picker-pagination"
      :current-page="pageNo"
      :page-size="pageSize"
      :total="total"
      layout="total, prev, pager, next"
      @current-change="onPageChange"
    />
    <span v-if="pages > 0" class="picker-total">{{ pageSize }}条/页</span>
  </OaDialog>
</template>

<style scoped lang="scss">
.picker-filters {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.picker-select {
  width: 180px;
}

.picker-pagination {
  margin-top: 12px;
  justify-content: flex-end;
}

.picker-total {
  margin-left: 8px;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
