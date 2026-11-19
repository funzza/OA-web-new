<script setup lang="ts">
/**
 * 台账选项目弹窗（任务卡 T-0033，模块内共用）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/show/ProjectList.vue:1-283（弹窗结构、查询、单选语义、分页）
 * 接口只读复用 src/api/project/build（POST /project/build/page 与
 * GET /project/build/listRegistrant），严禁修改该文件。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageBuildProjectApi, listBuildRegistrantApi } from '@/api/project/build'
import type {
  BuildProjectItem,
  BuildProjectQueryParams,
  BuildRegistrantItem
} from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 已选项目 ID（旧 props.projectId，用于回显勾选） */
    projectId?: string | number
  }>(),
  { projectId: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: BuildProjectItem): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/**
 * 查询参数（旧 ProjectList.vue:176-188 的 param，pageSize 固定 5）
 * 类型只读复用 src/api/project/build 的 BuildProjectQueryParams（含索引签名，
 * 旧 param 的 projectCate/manager/engineer/startTime/endTime/areaName/bidDate
 * 等冗余字段按旧契约原样发送）
 */
const param = reactive<BuildProjectQueryParams>({
  projectCate: '',
  keyword: '',
  registrant: '',
  manager: '',
  engineer: '',
  startTime: '',
  endTime: '',
  areaName: '',
  bidDate: '',
  pageNo: 1,
  pageSize: 5
})

const staffList = ref<BuildRegistrantItem[]>([])
const projectList = ref<BuildProjectItem[]>([])
const total = ref(0)
const loading = ref(false)
const currRow = ref<BuildProjectItem | null>(null)

/** 分页查询在建项目（旧 getList，响应取 res.data.pageInfo） */
async function loadList() {
  loading.value = true
  try {
    const res = await pageBuildProjectApi(param)
    projectList.value = res.pageInfo?.list || []
    total.value = res.pageInfo?.total || 0
    // 旧 selProjectId 回显：加载后勾选已选项目
    if (props.projectId !== '' && props.projectId !== null && props.projectId !== undefined) {
      const matched = projectList.value.find(
        (item) => String(item.projectId) === String(props.projectId)
      )
      currRow.value = matched || null
    }
  } finally {
    loading.value = false
  }
}

/** 登记人下拉（旧 listStaff：GET /project/build/listRegistrant） */
async function loadStaff() {
  try {
    staffList.value = (await listBuildRegistrantApi()) || []
  } catch {
    staffList.value = []
  }
}

function onSearch() {
  param.pageNo = 1
  void loadList()
}

function onPaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void loadList()
}

/** 单选互斥（旧 checkedChange/rowClicked） */
function selectRow(row: unknown) {
  currRow.value = row as BuildProjectItem
}

function onConfirm() {
  if (!currRow.value) return
  emit('ok', currRow.value)
  visible.value = false
}

function onCancel() {
  emit('cancel')
  visible.value = false
}

/**
 * 打开时重置查询条件并加载（缺陷 5）
 * 旧实现仅在 onMounted 无条件发两次请求（弹窗未开也请求），且重开不重置
 * keyword/registrant/pageNo，导致上次筛选条件与页码残留。
 * immediate: 兼容「挂载即处于打开态」的用法（初始打开同样重置并加载）。
 */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    param.keyword = ''
    param.registrant = ''
    param.pageNo = 1
    currRow.value = null
    void loadList()
  },
  { immediate: true }
)

/** 登记人下拉与弹窗打开态解耦：仅挂载时加载一次（旧 listStaff） */
onMounted(() => {
  void loadStaff()
})
</script>

<template>
  <OaDialog
    v-model="visible"
    title="选择项目"
    width="760px"
    :show-cancel="true"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div class="ledger-picker">
      <div class="ledger-picker__filter">
        <el-input
          v-model="param.keyword"
          placeholder="项目名称/编号"
          clearable
          class="picker-input"
          @keyup.enter="onSearch"
        />
        <el-select v-model="param.registrant" placeholder="登记人" clearable class="picker-select">
          <el-option label="全部登记人" value="" />
          <el-option
            v-for="item in staffList"
            :key="String(item.registrant)"
            :label="item.registrantName"
            :value="item.registrant"
          />
        </el-select>
        <el-button type="primary" @click="onSearch">搜索</el-button>
      </div>

      <OaTable
        :list="projectList"
        :total="total"
        :loading="loading"
        :page-no="param.pageNo"
        :page-size="param.pageSize"
        :page-sizes="[5]"
        row-key="projectId"
        @pagination-change="onPaginationChange"
        @row-click="selectRow"
      >
        <el-table-column label="勾选" width="56" align="center">
          <template #default="{ row }">
            <el-radio
              :model-value="currRow !== null && String(currRow.projectId) === String(row.projectId)"
              :value="true"
              @change="selectRow(row)"
            >
              <span />
            </el-radio>
          </template>
        </el-table-column>
        <el-table-column
          prop="projectCode"
          label="项目编号"
          min-width="160"
          show-overflow-tooltip
        />
        <el-table-column
          prop="projectName"
          label="项目名称"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column
          prop="registrantName"
          label="登记人"
          min-width="120"
          show-overflow-tooltip
        />
      </OaTable>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.ledger-picker {
  &__filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
  }
}

.picker-input {
  width: 220px;
}

.picker-select {
  width: 180px;
}
</style>
