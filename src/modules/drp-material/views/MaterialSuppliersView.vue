<script setup lang="ts">
/**
 * 供应商目录（T-0027，/material/suppliers）
 * 对照旧前端 src/views/material/MaterialSuppliers.vue（330 行）
 *
 * - 工具栏：添加供应商（旧 :5-6）
 * - 表格行内编辑：编辑/完成/取消/删除 + 公司名称/联系人姓名/职位/联系电话/
 *   省份/城市/详细地址/电子邮件（旧 :12-78）
 * - 展开行：业务往来信息（MaterialSupplierExpandPanel）
 * - 分页：上一页/下一页 + 页码跳转（旧 :130-163）
 * - 接口：POST /materialSuppliers/pageList|editSave|remove（裸主键 remove）
 *
 * 旧缺陷修复：旧新增行 id 为 'temp{n}'，取消时经 isNaN(Number(row.id)) 判断
 * 后移除新行（旧 :222-227）；新仓用显式 isNew 标记替代字符串嗅探。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  pageMaterialSuppliersApi,
  removeMaterialSupplierApi,
  saveMaterialSupplierApi,
  type MaterialSupplierItem
} from '@/api/drp-material'
import { isPageJumpOk } from '../composables/drpMaterialPure'
import MaterialSupplierExpandPanel from '../components/MaterialSupplierExpandPanel.vue'

const loading = ref(false)
const list = ref<MaterialSupplierItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')
const pageNo = ref(1)
const pageSize = ref(10)
const addRowIndex = ref(0)
const expandedRowId = ref<string>('')

const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))

async function loadData() {
  loading.value = true
  try {
    const res = await pageMaterialSuppliersApi({ pageNo: pageNo.value, pageSize: pageSize.value })
    list.value = Array.isArray(res?.list) ? res.list : []
    total.value = Number(res?.total ?? 0)
    pages.value = Number(res?.pages ?? 1)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onPageChange(page: number) {
  if (pageNo.value === page) return
  pageNo.value = page
  toPage.value = ''
  void loadData()
}

function goToCurrPage() {
  pageNo.value = Number(toPage.value)
  void loadData()
}

function toggleEdit(row: MaterialSupplierItem) {
  row.editing = true
  expandedRowId.value = String(row.id)
}

/** 取消编辑：新增行直接移除，既有行退出编辑态（旧 :222-227 cancelEdit） */
function cancelEdit(row: MaterialSupplierItem, index: number) {
  if (row.isNew) {
    list.value.splice(index, 1)
    return
  }
  row.editing = false
}

function addSupplier() {
  const newRow: MaterialSupplierItem = {
    id: `temp${addRowIndex.value}`,
    isNew: true,
    editing: true,
    companyName: '',
    contractName: '',
    contractTitle: '',
    contractPhone: '',
    province: '',
    city: '',
    detailedAddress: '',
    email: '',
    notes: ''
  }
  addRowIndex.value += 1
  expandedRowId.value = String(newRow.id)
  list.value.push(newRow)
}

async function saveEdit(row: MaterialSupplierItem) {
  try {
    await ElMessageBox.confirm('请确认需要保存您本次编辑的数据么？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    // 新增行提交前清空临时 id（旧 :263-265 isNaN(Number(row.id)) → row.id = ''）
    const payload: MaterialSupplierItem = { ...row }
    if (row.isNew) {
      delete payload.id
      delete payload.isNew
    }
    await saveMaterialSupplierApi(payload)
    ElMessage.success('保存成功')
    row.editing = false
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function deleteRow(row: MaterialSupplierItem) {
  try {
    await ElMessageBox.confirm('请确认是否需要删除该条数据', '提醒', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await removeMaterialSupplierApi(row.id as number | string)
    ElMessage.success('删除成功')
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="material-suppliers-view">
    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="primary" @click="addSupplier">添加供应商</el-button>
      </div>

      <el-table v-loading="loading" :data="list" border size="small" row-key="id">
        <el-table-column type="expand" label="业务信息" width="90">
          <template #default="{ row }">
            <MaterialSupplierExpandPanel :row="row" :editing="Boolean(row.editing)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" align="center">
          <template #default="{ row, $index }">
            <div class="row-actions">
              <el-button
                v-if="!row.editing"
                link
                type="primary"
                size="small"
                @click="toggleEdit(row)"
              >
                编辑
              </el-button>
              <el-button v-if="row.editing" link type="primary" size="small" @click="saveEdit(row)">
                完成
              </el-button>
              <el-button v-if="row.editing" link size="small" @click="cancelEdit(row, $index)">
                取消
              </el-button>
              <el-button link type="danger" size="small" @click="deleteRow(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="公司名称" min-width="200">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.companyName }}</span>
            <el-input v-else v-model="row.companyName" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="联系人姓名" min-width="110">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.contractName }}</span>
            <el-input v-else v-model="row.contractName" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="职位" min-width="100">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.contractTitle }}</span>
            <el-input v-else v-model="row.contractTitle" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="联系电话" min-width="130">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.contractPhone }}</span>
            <el-input v-else v-model="row.contractPhone" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="省份" min-width="100">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.province }}</span>
            <el-input v-else v-model="row.province" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="城市" min-width="100">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.city }}</span>
            <el-input v-else v-model="row.city" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="详细地址" min-width="160">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.detailedAddress }}</span>
            <el-input v-else v-model="row.detailedAddress" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="电子邮件" min-width="180">
          <template #default="{ row }">
            <span v-if="!row.editing">{{ row.email }}</span>
            <el-input v-else v-model="row.email" size="small" />
          </template>
        </el-table-column>
      </el-table>

      <div class="table-pagination">
        <el-pagination
          :current-page="pageNo"
          :page-size="pageSize"
          :total="total"
          layout="total, prev, pager, next"
          background
          @current-change="onPageChange"
        />
        <el-input v-model="toPage" style="width: 90px" placeholder="页码" />
        <el-button :disabled="!isGoOk" @click="goToCurrPage">跳转</el-button>
        <span class="total-text">{{ pageSize }}条/页 | 共 {{ total }} 条</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.material-suppliers-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.page-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.row-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.table-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.total-text {
  font-size: var(--font-size-mini);
  color: var(--muted);
}
</style>
