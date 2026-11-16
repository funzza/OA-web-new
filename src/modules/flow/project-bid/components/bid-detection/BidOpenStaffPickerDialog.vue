<script setup lang="ts">
/**
 * 开标人员选择对话框（中标结果反馈表单）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - components/Business/BusiStaff/BusiStaff.vue:152-176（POST /staff/base/pageBidOpenMan）
 * - :158 params.isHeadOrg = this.branch == 1 ? null : 1（branch 来自路由 query，默认 '' 即总部口径 1）
 * - :5-54 弹窗结构：员工姓名搜索、单选勾选列、分页（pageSize 恒 5）、确定回抛选中行
 * - BidResult.vue:1017-1030（onStaffOk 回填 bidOpenMan / bidOpenManName）
 */
import { ref, watch } from 'vue'
import { pageBidOpenManApi, type BidOpenManItem } from '@/api/system/auditBid'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 总/分公司区分（旧 branch，路由 query 透传） */
    branch?: string | number
  }>(),
  {
    branch: ''
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', staff: BidOpenManItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const staffName = ref('')
const staffList = ref<BidOpenManItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedId = ref<string | number>('')
const selectedStaff = ref<BidOpenManItem | null>(null)

/** 旧 BusiStaff.vue:158 isHeadOrg：branch == 1 传 null（全部），否则传 1 */
function resolveIsHeadOrg(): number | null {
  return Number(props.branch) === 1 ? null : 1
}

async function loadStaff() {
  loading.value = true
  try {
    const res = await pageBidOpenManApi({
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      staffName: staffName.value,
      isHeadOrg: resolveIsHeadOrg()
    })
    staffList.value = res?.list || []
    total.value = res?.total || 0
  } catch {
    staffList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  pageNo.value = 1
  loadStaff()
}

function onPageChange(page: number) {
  pageNo.value = page
  loadStaff()
}

function selectRow(row: BidOpenManItem) {
  selectedId.value = row.staffId
  selectedStaff.value = row
}

function onConfirm() {
  if (selectedStaff.value) emit('confirm', selectedStaff.value)
}

function onCancel() {
  emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      selectedId.value = ''
      selectedStaff.value = null
      staffName.value = ''
      pageNo.value = 1
      loadStaff()
    }
  }
)
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="选择开标人员"
    width="640px"
    destroy-on-close
    class="bid-open-staff-dialog"
    @update:model-value="(val) => emit('update:visible', val)"
  >
    <div class="filter-bar">
      <span class="filter-label">员工姓名：</span>
      <el-input
        v-model="staffName"
        placeholder="员工姓名"
        clearable
        class="filter-input"
        @keyup.enter="handleSearch"
      />
      <el-button type="primary" @click="handleSearch">搜索</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="staffList"
      stripe
      border
      size="small"
      highlight-current-row
      class="staff-table"
      @row-click="selectRow"
    >
      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="selectedId === row.staffId"
            label="selected"
            @change="selectRow(row as BidOpenManItem)"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="staffName" label="员工姓名" min-width="100" />
      <el-table-column prop="orgName" label="部门" min-width="120" />
      <el-table-column prop="mobile" label="手机号" min-width="120" />
    </el-table>

    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="onPageChange"
      />
    </div>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedStaff" @click="onConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;

  .filter-label {
    font-size: var(--font-size-small);
    color: var(--text);
    white-space: nowrap;
  }

  .filter-input {
    width: 180px;
  }
}

.staff-table {
  width: 100%;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
