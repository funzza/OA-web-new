<script setup lang="ts">
/**
 * 证件费用登记（T-0028，/licencemanage/expense）
 * 对照旧前端：src/views/licenceManage/Expense.vue:1-227
 * 行为对齐：
 * - 查询 POST /licence/cost/cateList，参数 { pageNo, pageSize, entId: '1', cateName }（entId 旧版硬编码，原样保留）；
 * - 编辑弹窗保存 POST /licence/cost/saveCost，年金额必填、折价比例可空（旧 onEditOk）。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageCateCostApi, saveCateCostApi } from '@/api/licence'
import type { LicenceCateCostItem } from '@/api/licence'
import { createLicenceExpenseQuery } from '../composables/licenceCostPure'
import type { LicenceExpenseQueryModel } from '../types'
import LicenceExpenseEditDialog from '../components/LicenceExpenseEditDialog.vue'

/** 查询参数（旧 paramData） */
const param = reactive<LicenceExpenseQueryModel>(createLicenceExpenseQuery())

const cateCostList = ref<LicenceCateCostItem[]>([])
const total = ref(0)
const loading = ref(false)

/** 编辑弹窗 */
const dialogVisible = ref(false)
const saving = ref(false)
const currentCateInfo = ref<LicenceCateCostItem | null>(null)

/** 查询（旧 loadData） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageCateCostApi({ ...param })
    cateCostList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 搜索（旧 loadData 带 cateName） */
function handleSearch() {
  param.pageNo = 1
  void loadData()
}

/** 重置（旧 reloadData） */
function handleReset() {
  param.cateName = ''
  param.pageNo = 1
  void loadData()
}

/** 分页变化（旧 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void loadData()
}

/** 编辑（旧 onEdit） */
function handleEdit(row: LicenceCateCostItem) {
  currentCateInfo.value = row
  dialogVisible.value = true
}

/** 保存（旧 onEditOk → saveCost；修复 P1-7：异步请求周期绑定 saving，成功后关窗，异常保留弹窗） */
async function handleSaved(payload: LicenceCateCostItem) {
  saving.value = true
  try {
    await saveCateCostApi(payload)
    dialogVisible.value = false
    ElMessage.success({ message: '保存成功 ！', duration: 1500 })
    currentCateInfo.value = null
    void loadData()
  } catch {
    // 接口失败时保留弹窗与用户输入，错误提示由 http 拦截器统一弹出
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="licence-expense-view">
    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="证照类别名称：">
        <el-input
          v-model="param.cateName"
          placeholder="证照类别名称"
          clearable
          class="query-input"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="cateCostList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="cateId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="upCateName" label="所属类别" min-width="140" show-overflow-tooltip />
      <el-table-column prop="cateName" label="类别名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="price" label="年金额" min-width="120" />
      <el-table-column prop="discount" label="折价比例" min-width="120" />
      <el-table-column prop="discountPrice" label="折价后年金额" min-width="140" />
      <el-table-column prop="monthPrice" label="月金额" min-width="120" />
      <el-table-column label="操作" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <LicenceExpenseEditDialog
      v-model="dialogVisible"
      :cate-info="currentCateInfo"
      :saving="saving"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 260px;
}
</style>
