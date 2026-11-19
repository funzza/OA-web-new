<script setup lang="ts">
/**
 * 公司税号管理主视图（T-0024，/financialManagement/EnterpriseTaxNumber）
 * 对照旧前端：src/views/financialManagement/EnterpriseTaxNumber.vue:1-279
 * LI-092 落实：点击查询时将 pageNo 重置为 1（旧 :160-164 搜索不重置页码，翻页后搜索结果可能为空页）
 * 查询交互：旧版为输入框 @input 逐字触发，新实现按仓库标准模式统一为 OaSearchBar 查询/重置按钮
 * （与 T-0014~T-0020 已合入模块一致，输入框保留同款 placeholder 与回车查询）
 * 弹窗校验：按仓库约定（docs/roles 与 audit-bid/role-auth 各弹窗先例）采用纯函数校验 +
 * ElMessage.warning，弹窗经 OaDialog 默认挂载至 document.body
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addTaxpayerApi,
  deleteTaxpayerApi,
  pageTaxpayerApi,
  updateTaxpayerApi,
  type TaxpayerIdentificationItem
} from '@/api/financial'
import { buildEnterpriseTaxQuery, validateTaxpayerForm } from '../composables/financialPure'
import { DEFAULT_ENTERPRISE_TAX_QUERY } from '../types'

/** 查询参数（对齐旧 :113-116 的 paramData，pageSize 固定 8） */
const query = reactive({ ...DEFAULT_ENTERPRISE_TAX_QUERY })

const loading = ref(false)
const taxpayerList = ref<TaxpayerIdentificationItem[]>([])
const total = ref(0)

/** 弹窗表单（对齐旧 :125-128；新增时 identificationId 为 null，与旧 add 请求体一致） */
const dialogVisible = ref(false)
const saving = ref(false)
const form = reactive({
  identificationId: null as number | string | null,
  companyName: '',
  taxNumber: ''
})

/**
 * 构造弹窗初始表单（铁律 5：弹窗重开全量重置，杜绝上一条记录残留）
 * 新增态即 identificationId 置 null 的空表单
 */
function createInitialForm(): {
  identificationId: number | string | null
  companyName: string
  taxNumber: string
} {
  return { identificationId: null, companyName: '', taxNumber: '' }
}

/** 空串/缺失归一为 null（铁律 4：防后端 Jackson2Object `null -> ""` 污染主键判态，严禁裸 `??`） */
function normalizeId(value: number | string | null | undefined): number | string | null {
  return value === '' || value === null || value === undefined ? null : value
}

/** 空串/缺失归一为空串（避免 `'' ?? fallback` 保留脏空串） */
function normalizeText(value: string | null | undefined): string {
  return value === '' || value === null || value === undefined ? '' : value
}

/** 是否编辑态（凭主键 identificationId 判断，对齐旧 :151-153 的 dialogTitle） */
const dialogTitle = ref('新增企业税号信息')

async function loadData() {
  loading.value = true
  try {
    const res = await pageTaxpayerApi(buildEnterpriseTaxQuery(query))
    taxpayerList.value = res.list || []
    total.value = res.total || 0
  } catch {
    // DEFECT-02（T-0058）：数据接口业务异常时安全置空并交由 http 拦截器统一弹错，
    // 避免未捕获 Promise 拒绝成为 pageerror。
    taxpayerList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（LI-092） */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：关键字回空并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_ENTERPRISE_TAX_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 新增：打开弹窗（对齐旧 :181-188，identificationId 置 null） */
function handleAdd() {
  Object.assign(form, createInitialForm())
  dialogTitle.value = '新增企业税号信息'
  dialogVisible.value = true
}

/** 编辑：整行回填（对齐旧 :191-194）；显式空串归一，全量重置式赋值杜绝残留 */
function handleEdit(row: TaxpayerIdentificationItem) {
  Object.assign(form, {
    ...createInitialForm(),
    identificationId: normalizeId(row.identificationId),
    companyName: normalizeText(row.companyName),
    taxNumber: normalizeText(row.taxNumber)
  })
  dialogTitle.value = '编辑企业税号信息'
  dialogVisible.value = true
}

/** 删除：确认后传整行对象（对齐旧 :197-211） */
async function handleDelete(row: TaxpayerIdentificationItem) {
  try {
    await ElMessageBox.confirm('确定要删除该公司信息吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteTaxpayerApi(row)
  ElMessage.success('删除成功')
  query.pageNo = 1
  void loadData()
}

/** 提交：纯函数校验通过后按 identificationId 走 update/add（对齐旧 :214-235） */
async function handleSubmit() {
  const check = validateTaxpayerForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    if (form.identificationId) {
      await updateTaxpayerApi({
        identificationId: form.identificationId,
        companyName: form.companyName,
        taxNumber: form.taxNumber
      })
      ElMessage.success('修改成功')
    } else {
      await addTaxpayerApi({
        identificationId: null,
        companyName: form.companyName,
        taxNumber: form.taxNumber
      })
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    void loadData()
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="enterprise-tax-number-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="公司名称/税号：">
        <el-input
          v-model="query.query"
          placeholder="输入公司名称/税号搜索"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="taxpayerList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="identificationId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">新增</el-button>
        </div>
      </template>

      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="companyName" label="公司名称" min-width="200" show-overflow-tooltip />
      <el-table-column
        prop="taxNumber"
        label="纳税人识别号"
        min-width="200"
        show-overflow-tooltip
      />
      <el-table-column label="操作" width="160" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <OaDialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="550px"
      :confirm-loading="saving"
      @confirm="handleSubmit"
    >
      <el-form :model="form" label-width="100px">
        <el-form-item label="公司名称：" required>
          <el-input v-model.trim="form.companyName" placeholder="请输入公司名称" />
        </el-form-item>
        <el-form-item label="税号：" required>
          <el-input v-model.trim="form.taxNumber" placeholder="请输入纳税人识别号" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 240px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
