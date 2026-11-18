<script setup lang="ts">
/**
 * 签章主体设置主视图（T-0029，/signatureManagement/EntitySetting）
 * 对照旧前端：src/views/signatureManagement/EntitySetting.vue:1-320
 * 落实 LI-104-③：停用/启用/删除仅在后端接口返回成功后刷新列表，失败时行状态不变并保持提示；
 * 差异说明：① 旧版无查询栏与分页器（paramData 仅 pageNo/pageSize，无 b-pagination），
 *   新实现按仓库标准以 OaTable 提供分页（pageNo 随翻页变更，行为改进，已在核对表登记）；
 *   ② 旧版"选择"列（☑/☐ + onRowClicked 单选）在独立路由页无消费方（selectedItem 仅被内嵌于
 *   SealSetting 时经 ref 读取），新实现将该单选能力保留于 EntityPickerDialog，本页不迁移死列
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import EntitySettingDialog from '../components/EntitySettingDialog.vue'
import {
  deleteEntityApi,
  disableEntityApi,
  enableEntityApi,
  pageEntitySettingApi,
  type EntitySettingItem
} from '@/api/signature'
import {
  canDisableRow,
  canEnableRow,
  formatEnableState,
  isValidSeqId
} from '../composables/signaturePure'
import { DEFAULT_ENTITY_SETTING_QUERY } from '../types'

/** 查询参数（对齐旧 EntitySetting.vue:92-95 的 paramData，无筛选项） */
const query = reactive({ ...DEFAULT_ENTITY_SETTING_QUERY })

const loading = ref(false)
const entityList = ref<EntitySettingItem[]>([])
const total = ref(0)

/** 新增/编辑弹窗 */
const dialogVisible = ref(false)
const currentEntity = ref<EntitySettingItem | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await pageEntitySettingApi(query)
    entityList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 添加（旧 :223-226 onAddEntity） */
function handleAdd() {
  currentEntity.value = null
  dialogVisible.value = true
}

/** 编辑（旧 :228-231 onEditEntity，整行回填） */
function handleEdit(row: EntitySettingItem) {
  currentEntity.value = row
  dialogVisible.value = true
}

/** 弹窗保存成功：关闭并刷新（旧 :233-244 onAddEntityOk 的 getData） */
function handleDialogSaved() {
  void loadData()
}

/** 停用（旧 :261-270 disableEntity，确认后调接口并刷新；失败时保持原状态，LI-104-③）
 *  铁律④：seqId 为包装类型 Long，空串/null 不入后端 Long 字段，直接不发起 */
async function handleDisable(row: EntitySettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要停用该签章主体嘛?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await disableEntityApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时行状态不变（不刷新列表），错误提示由 http 统一拦截器弹出
  }
}

/** 启用（旧 :272-280 enableEntity，确认后调接口并刷新；失败时保持原状态，LI-104-③） */
async function handleEnable(row: EntitySettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要启用该签章主体嘛?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await enableEntityApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时行状态不变（不刷新列表），错误提示由 http 统一拦截器弹出
  }
}

/** 删除（旧 :282-291 onDeleteEntity，确认后调接口并刷新；失败时保持原状态，LI-104-③） */
async function handleDelete(row: EntitySettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要删除该签章主体嘛？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await deleteEntityApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时列表不变，错误提示由 http 统一拦截器弹出
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="entity-setting-view">
    <OaTable
      :list="entityList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <el-button type="success" @click="handleAdd">添加</el-button>
      </template>

      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="orgName" label="主体名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="transactorName" label="经办人" min-width="110" show-overflow-tooltip />
      <el-table-column
        prop="transactorPhone"
        label="经办人电话"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="entryManName" label="录入人" min-width="110" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
      <el-table-column label="状态" min-width="90" align="center">
        <template #default="{ row }">{{ formatEnableState(row.state) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <!-- T-0065 铁律④：state 非空且 ===1 显停用、非空且 ===0 显启用，空串/空值两个都不渲染 -->
            <el-button
              v-if="canDisableRow(row.state)"
              link
              type="warning"
              @click="handleDisable(row)"
            >
              停用
            </el-button>
            <el-button
              v-else-if="canEnableRow(row.state)"
              link
              type="success"
              @click="handleEnable(row)"
            >
              启用
            </el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <EntitySettingDialog
      v-model="dialogVisible"
      :entity="currentEntity"
      @saved="handleDialogSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
</style>
