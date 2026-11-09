<script setup lang="ts">
/**
 * 短信配置 · 选择员工弹窗
 * 对照旧前端：src/views/processEntrust/UserGrid.vue:1-192
 * （姓名查询、装饰勾选列、行点击选中、页码跳转 toPage/goToCurrPage/isGoOk 模式）
 * 接口：pageSmsStaffApi（GET /staff/base/page，默认参数 hasMobile:1/state:1/hasUser:1/deleteMark:0）
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageSmsStaffApi } from '@/api/system/entConfig'
import type { StaffItem } from '@/api/staff'
import { DEFAULT_SMS_STAFF_QUERY } from '../types'
import { getTotalPages, isGoPageOk } from '../composables/entConfigPure'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'selected', row: StaffItem): void
}>()

const loading = ref(false)
const staffList = ref<StaffItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<number | string>('')

const query = reactive({ ...DEFAULT_SMS_STAFF_QUERY })

/** 加载员工分页数据（旧 UserGrid.vue:145-166 loadData） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageSmsStaffApi({
      pageNo: query.pageNo,
      pageSize: query.pageSize,
      staffName: query.staffName
    })
    staffList.value = res.list || []
    total.value = Number(res.total || 0)
    pages.value = getTotalPages(total.value, query.pageSize)
  } catch {
    staffList.value = []
    total.value = 0
    pages.value = 1
  } finally {
    loading.value = false
  }
}

/** 查询：回到第 1 页（旧 UserGrid.vue:145 loadData） */
function handleSearch() {
  query.pageNo = 1
  loadData()
}

/** 重置：查询条件与页码归位（旧 UserGrid.vue:168-172 reloadData） */
function handleReset() {
  Object.assign(query, DEFAULT_SMS_STAFF_QUERY)
  toPage.value = ''
  loadData()
}

/** 页码/页容量变化（旧 UserGrid.vue:184-188 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  toPage.value = ''
  loadData()
}

/** 页码跳转（旧 UserGrid.vue:141-144 goToCurrPage，isGoOk 用 isGoPageOk 纯函数） */
function goToCurrPage() {
  if (!isGoPageOk(toPage.value, pages.value)) {
    ElMessage.warning('页码范围超出')
    return
  }
  query.pageNo = Number(toPage.value)
  loadData()
}

/** 行点击选中并关闭（旧 UserGrid.vue:174-177 rowClicked） */
function handleRowClick(row: unknown) {
  emit('selected', row as StaffItem)
  emit('update:modelValue', false)
}

/** 打开弹窗时重置查询并加载（旧 UserGrid.vue:133-135 created；immediate 对齐其余 5 个弹窗写法） */
watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    Object.assign(query, DEFAULT_SMS_STAFF_QUERY)
    toPage.value = ''
    loadData()
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="选择员工"
    width="640px"
    :show-confirm="false"
    cancel-text="关闭"
    @update:model-value="emit('update:modelValue', $event)"
    @cancel="emit('update:modelValue', false)"
  >
    <div class="staff-select-body">
      <div class="staff-filter">
        <span class="filter-label">姓名：</span>
        <el-input
          v-model="query.staffName"
          placeholder="请输入姓名"
          clearable
          class="filter-input"
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </div>

      <OaTable
        :list="staffList"
        :total="total"
        :loading="loading"
        :page-no="query.pageNo"
        :page-size="query.pageSize"
        row-key="staffId"
        @row-click="handleRowClick"
        @pagination-change="handlePaginationChange"
      >
        <!-- 装饰性勾选列：旧 UserGrid.vue:18-24 为不维护选中态的 checkbox，原样保留 -->
        <el-table-column label="勾选" width="60" align="center">
          <template #default>
            <el-checkbox disabled />
          </template>
        </el-table-column>
        <el-table-column prop="staffName" label="姓名" min-width="100" />
        <el-table-column prop="orgName" label="机构" min-width="160" />
        <el-table-column prop="mobile" label="移动电话" min-width="130" />
      </OaTable>

      <div class="page-jump">
        <el-input
          v-model="toPage"
          placeholder="页码"
          class="page-input"
          @keyup.enter="goToCurrPage"
        />
        <el-button type="primary" :disabled="!isGoPageOk(toPage, pages)" @click="goToCurrPage">
          跳转
        </el-button>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-select-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.staff-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
}

.filter-input {
  width: 200px;
}

.page-jump {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.page-input {
  width: 90px;
}
</style>
