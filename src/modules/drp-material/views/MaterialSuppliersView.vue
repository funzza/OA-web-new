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
 *
 * T-0066：
 * - 新增行显式 isNew 标记收敛为 SupplierEditRow（告别索引签名敞口类型）；
 * - 保存载荷显式列举后端 MaterialSuppliers 契约字段，不再 delete 临时键；
 * - 展开行 keys 受控（旧 :11,218,250 expandRowKeys 单行展开语义），修复编辑态
 *   不自动展开、以及展开区备注输入不生效两个迁移回归；
 * - LI-172：后端隔离库缺 material_suppliers 表时 loadData 走 catch 空态降级，不白屏。
 *
 * T-0066 返工（外部审查 P1）：
 * - 行内取消编辑完整还原编辑前快照（含展开区 notes），未保存改动不再污染表格展示；
 * - 分页计数改走 resolvePageCount 判空助手，防空串被 Number("") 错算为 0。
 */
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  pageMaterialSuppliersApi,
  removeMaterialSupplierApi,
  saveMaterialSupplierApi,
  type MaterialSupplierItem
} from '@/api/drp-material'
import { resolvePageCount } from '../composables/drpMaterialPure'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import MaterialSupplierExpandPanel from '../components/MaterialSupplierExpandPanel.vue'

/** 供应商行内编辑模型：接口契约行 + 纯前端临时行标记（isNew 不提交后端） */
interface SupplierEditRow extends MaterialSupplierItem {
  isNew?: boolean
}

/** 行内编辑可回滚字段集：表格行内 8 项 + 展开区备注 notes（旧 MaterialSuppliers.vue:12-78,121） */
type SupplierEditableFields = Pick<
  MaterialSupplierItem,
  | 'companyName'
  | 'contractName'
  | 'contractTitle'
  | 'contractPhone'
  | 'province'
  | 'city'
  | 'detailedAddress'
  | 'email'
  | 'notes'
>

/**
 * 编辑前行快照表（T-0066 返工：行内取消编辑未回滚）
 * 键取行主键字符串形式；新增行 id 为 temp{n}，同样可缓存与还原。
 */
const editSnapshots = new Map<string, SupplierEditableFields>()

function snapshotKey(row: SupplierEditRow): string {
  return String(row.id)
}

const loading = ref(false)
const loadError = ref('')
const list = ref<SupplierEditRow[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const addRowIndex = ref(0)
/** 单行展开 keys（旧 expandedRowKeys，进入编辑态自动展开该行；键取 rowKey 字符串形式） */
const expandedRowKeys = ref<string[]>([])

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '供应商目录加载失败，请稍后重试'
}

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await pageMaterialSuppliersApi({ pageNo: pageNo.value, pageSize: pageSize.value })
    list.value = Array.isArray(res?.list) ? res.list : []
    // 必查④：后端 Jackson null -> ""，空串不触发 ?? 且 Number("") 为 0，统一走判空助手
    total.value = resolvePageCount(res?.total, 0)
  } catch (err: unknown) {
    // D28 P0-8 / LI-172：记录脱敏异常并展示错误态与重试入口，避免把接口异常伪装为假空态
    list.value = []
    total.value = 0
    loadError.value = resolveLoadError(err)
  } finally {
    loading.value = false
  }
}

function onPageChange(page: number) {
  if (pageNo.value === page) return
  pageNo.value = page
  void loadData()
}

/**
 * 进入行内编辑态：先按字段集缓存编辑前快照（T-0066 返工，必查⑤）
 * 旧实现取消编辑仅置 editing=false，未保存的行内字段与展开区 notes 直接
 * 污染表格展示；新仓取消时经快照完整还原。
 */
function toggleEdit(row: SupplierEditRow) {
  editSnapshots.set(snapshotKey(row), {
    companyName: row.companyName,
    contractName: row.contractName,
    contractTitle: row.contractTitle,
    contractPhone: row.contractPhone,
    province: row.province,
    city: row.city,
    detailedAddress: row.detailedAddress,
    email: row.email,
    notes: row.notes
  })
  row.editing = true
  expandedRowKeys.value = row.id === undefined ? [] : [String(row.id)]
}

/**
 * 展开行变化：保持单行展开语义（旧 handleExpandChange:256-258）
 * Element Plus 的 expand-change 同时声明 (row, expandedRows) 与 (row, expanded)
 * 两种签名，这里对两种入参都做兼容（运行时实际派发的是 expandedRows 数组）。
 */
function onExpandChange(
  row: { id?: number | string },
  expanded: boolean | Array<{ id?: number | string }>
) {
  const isExpanded = Array.isArray(expanded) ? expanded.length > 0 : expanded
  expandedRowKeys.value = isExpanded && row.id !== undefined ? [String(row.id)] : []
}

/** 展开区备注编辑回写（旧 :121 直接 v-model 到 scope.row.notes） */
function onRowUpdate(next: MaterialSupplierItem) {
  const index = list.value.findIndex((item) => item.id === next.id)
  if (index >= 0) list.value[index] = { ...list.value[index], ...next }
}

/** 取消编辑：新增行直接移除，既有行完整还原编辑前快照（旧 cancelEdit:222-227） */
function cancelEdit(row: SupplierEditRow, index: number) {
  if (row.isNew) {
    list.value.splice(index, 1)
    return
  }
  const key = snapshotKey(row)
  const snapshot = editSnapshots.get(key)
  if (snapshot) Object.assign(row, snapshot)
  editSnapshots.delete(key)
  row.editing = false
}

function addSupplier() {
  const newRow: SupplierEditRow = {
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
    notes: '',
    index1: '',
    index2: '',
    index3: '',
    index4: ''
  }
  addRowIndex.value += 1
  expandedRowKeys.value = [String(newRow.id)]
  list.value.push(newRow)
}

/** 组装保存载荷：仅提交后端契约字段，剔除 editing / isNew 等前端态标记 */
function buildSupplierPayload(row: SupplierEditRow): MaterialSupplierItem {
  const payload: MaterialSupplierItem = {
    companyName: row.companyName,
    contractName: row.contractName,
    contractTitle: row.contractTitle,
    contractPhone: row.contractPhone,
    province: row.province,
    city: row.city,
    detailedAddress: row.detailedAddress,
    email: row.email,
    notes: row.notes
  }
  // 旧 :263-265：新增行不带 id（后端 id 为 null 走 doSave）
  if (!row.isNew) payload.id = row.id
  return payload
}

async function saveEdit(row: SupplierEditRow) {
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
    await saveMaterialSupplierApi(buildSupplierPayload(row))
    ElMessage.success('保存成功')
    row.editing = false
    editSnapshots.delete(snapshotKey(row))
    await loadData()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function deleteRow(row: SupplierEditRow) {
  if (row.isNew) {
    const idx = list.value.indexOf(row)
    if (idx >= 0) list.value.splice(idx, 1)
    return
  }
  if (row.id === '' || row.id == null) return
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
    await removeMaterialSupplierApi(row.id)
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

      <OaErrorState
        v-if="loadError && !loading"
        variant="error"
        title="数据加载失败"
        :description="loadError"
        :context-hint="loadError"
        @retry="loadData"
      />

      <template v-else>
        <el-table
          v-loading="loading"
          :data="list"
          border
          size="small"
          row-key="id"
          :expand-row-keys="expandedRowKeys"
          @expand-change="onExpandChange"
        >
          <el-table-column type="expand" label="业务信息" width="90">
            <template #default="{ row }">
              <MaterialSupplierExpandPanel
                :row="row"
                :editing="Boolean(row.editing)"
                @update:row="onRowUpdate"
              />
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
                <el-button
                  v-if="row.editing"
                  link
                  type="primary"
                  size="small"
                  @click="saveEdit(row)"
                >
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
          <el-table-column label="联系电话" min-width="145">
            <template #default="{ row }">
              <OaSensitiveText v-if="!row.editing" :value="row.contractPhone" type="phone" />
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

        <div v-if="total > 0" class="table-pagination">
          <el-pagination
            :current-page="pageNo"
            :page-size="pageSize"
            :total="total"
            layout="total, prev, pager, next, jumper"
            background
            @current-change="onPageChange"
          />
        </div>
      </template>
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
</style>
