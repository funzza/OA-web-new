<template>
  <el-dialog
    :model-value="visible"
    title="选择证照"
    width="900px"
    destroy-on-close
    class="resign-licence-select-dialog"
    @update:model-value="(val) => emit('update:visible', val)"
  >
    <div class="filter-bar">
      <el-input
        v-model="query.professionalName"
        placeholder="证照名称"
        clearable
        class="filter-input"
        @keyup.enter="handleSearch"
      />
      <el-input
        v-model="query.ownerName"
        placeholder="姓名"
        clearable
        class="filter-input"
        @keyup.enter="handleSearch"
      />
      <el-button type="primary" @click="handleSearch">查询</el-button>
      <el-button @click="handleReset">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border size="small" class="licence-table">
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox
            :model-value="isChecked(row)"
            :disabled="isLentOut(row)"
            @change="(val) => toggleRow(row, Boolean(val))"
          />
        </template>
      </el-table-column>
      <el-table-column label="是否已借出" width="130">
        <template #default="{ row }">
          <span :class="{ lent: isLentOut(row) }">{{ isLentOut(row) ? '已借出' : '可借' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="姓名" width="90" />
      <el-table-column prop="cateName" label="证照类型" min-width="120" />
      <el-table-column prop="professionalName" label="证照名称" min-width="150" />
      <el-table-column prop="dayFee" label="日费用(元)" width="100" />
      <el-table-column prop="grade" label="职称等级" width="100" />
      <el-table-column prop="licenceNo" label="证书编号" min-width="150" />
    </el-table>

    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="handlePageChange"
      />
    </div>

    <template #footer>
      <el-button @click="emit('cancel')">取消</el-button>
      <el-button type="primary" :disabled="selectedList.length === 0" @click="handleConfirm">
        确定
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 证照选择弹窗（离职申请「选择证照」）
 * 对照旧前端：views/flow/form/admin_office/LicenceInfoGrid.vue（证照信息库页签）
 * 数据源为本仓既有 @/api/licence 的 GET /licence/info/page（只读复用，契约零改动）；
 * 旧弹窗另两个页签（证照流程信息 LicenceWfInfo、证照类型树 LicenceTypeTree）标题恒为空、
 * 无实际消费方，不迁移（见汇报）。
 */

import { ref, watch } from 'vue'
import { pageLicenceInfoApi, type LicenceInfoItem } from '@/api/licence'
import type { HrStaffLicenceRow } from '../../types'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 表单已在册证照，打开时回显勾选 */
    licences?: HrStaffLicenceRow[]
  }>(),
  { licences: () => [] }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', selected: HrStaffLicenceRow[]): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const list = ref<LicenceInfoItem[]>([])
const total = ref(0)
const query = ref({
  professionalName: '',
  cateId: null as number | string | null,
  ownerName: '',
  pageNo: 1,
  pageSize: 5
})

/** 已选证照（按 licenceId 去重，跨页保留） */
const selectedMap = ref<Map<string, HrStaffLicenceRow>>(new Map())
const selectedList = ref<HrStaffLicenceRow[]>([])

function isLentOut(row: LicenceInfoItem): boolean {
  return row.isLend !== undefined && row.isLend !== null && Number(row.isLend) !== 0
}

function isChecked(row: LicenceInfoItem): boolean {
  return selectedMap.value.has(String(row.licenceId))
}

function toggleRow(row: LicenceInfoItem, checked: boolean) {
  const key = String(row.licenceId)
  if (checked) {
    selectedMap.value.set(key, {
      licenceId: row.licenceId,
      ownerName: row.ownerName,
      cateName: row.cateName,
      professionalName: row.professionalName,
      licenceNo: row.licenceNo
    })
  } else {
    selectedMap.value.delete(key)
  }
  selectedList.value = [...selectedMap.value.values()]
}

async function fetchList() {
  loading.value = true
  try {
    const res = await pageLicenceInfoApi({ ...query.value })
    list.value = Array.isArray(res?.list) ? res.list : []
    total.value = res?.total ?? 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  query.value.pageNo = 1
  fetchList()
}

function handleReset() {
  query.value.professionalName = ''
  query.value.cateId = null
  query.value.ownerName = ''
  query.value.pageNo = 1
  fetchList()
}

function handlePageChange(page: number) {
  query.value.pageNo = page
  fetchList()
}

function handleConfirm() {
  // 已在册证照保留原过期时间；新勾选证照的过期时间由表单表格内补选
  const selected = selectedList.value.map((item) => ({ ...item }))
  emit('confirm', selected)
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    selectedMap.value = new Map(
      (props.licences || []).map((item) => [String(item.licenceId), { ...item }])
    )
    selectedList.value = [...selectedMap.value.values()]
    query.value.pageNo = 1
    fetchList()
  }
)
</script>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;

  .filter-input {
    width: 180px;
  }
}

.licence-table {
  width: 100%;
}

.lent {
  color: var(--red);
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
