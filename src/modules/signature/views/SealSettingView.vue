<script setup lang="ts">
/**
 * 印章设置主视图（T-0029，/signatureManagement/SealSetting）
 * 对照旧前端：src/views/signatureManagement/SealSetting.vue:1-437
 * 落实 LI-104-③：点击查询/重置时将 pageNo 重置为 1（旧 getData/resetData 不重置页码）；
 *               停用/启用/删除仅在后端接口返回成功后刷新列表，失败时行状态不变（旧版无本地翻转，
 *               但请求失败后既不刷新也无提示，新实现失败时保留原状态并由拦截器统一提示）；
 * 差异说明：旧版"选择"复选框列（selectedItemsMap/selection-change）无任何消费方，新实现不迁移；
 *           旧「关联签章主体」经内嵌 EntitySetting 组件选行，新实现抽离为 EntityPickerDialog 弹窗
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import EntityPickerDialog from '../components/EntityPickerDialog.vue'
import SealSettingDialog from '../components/SealSettingDialog.vue'
import {
  deleteSealApi,
  disableSealApi,
  enableSealApi,
  pageSealSettingApi,
  updateSealApi,
  type SealSettingItem
} from '@/api/signature'
import {
  buildSealRelevancePayload,
  buildSealSettingQuery,
  canDisableRow,
  canEnableRow,
  formatEnableState,
  isValidSeqId,
  resolveSealTypeName
} from '../composables/signaturePure'
import { DEFAULT_SEAL_SETTING_QUERY, SEAL_TYPE_OPTIONS } from '../types'

/** 查询参数（对齐旧 SealSetting.vue:152-160 的 paramData） */
const query = reactive({ ...DEFAULT_SEAL_SETTING_QUERY })

const loading = ref(false)
const sealList = ref<SealSettingItem[]>([])
const total = ref(0)

/** 新增/编辑弹窗 */
const dialogVisible = ref(false)
const currentSeal = ref<SealSettingItem | null>(null)

/** 关联签章主体弹窗 */
const pickerVisible = ref(false)
const relevanceSeal = ref<SealSettingItem | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await pageSealSettingApi(buildSealSettingQuery(query))
    sealList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（LI-104-③） */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：回空筛选条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_SEAL_SETTING_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 添加（旧 :331-334 onAddSeal） */
function handleAdd() {
  currentSeal.value = null
  dialogVisible.value = true
}

/** 编辑（旧 :336-339 onEditSeal，整行回填） */
function handleEdit(row: SealSettingItem) {
  currentSeal.value = row
  dialogVisible.value = true
}

/** 弹窗保存成功：关闭并刷新（旧 :341-352 onAddSealOk 的 getData） */
function handleDialogSaved() {
  void loadData()
}

/** 停用（旧 :374-383 disableSeal，确认后调接口并刷新；失败时保持原状态，LI-104-③）
 *  铁律④：seqId 为包装类型 Long，空串/null 不入后端 Long 字段，直接不发起 */
async function handleDisable(row: SealSettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要停用该印章嘛?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await disableSealApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时行状态不变（不刷新列表），错误提示由 http 统一拦截器弹出
  }
}

/** 启用（旧 :384-392 enableSeal，确认后调接口并刷新；失败时保持原状态，LI-104-③） */
async function handleEnable(row: SealSettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要启用该印章嘛?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await enableSealApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时行状态不变（不刷新列表），错误提示由 http 统一拦截器弹出
  }
}

/** 删除（旧 :394-403 onDeleteSeal，确认后调接口并刷新；失败时保持原状态，LI-104-③） */
async function handleDelete(row: SealSettingItem) {
  if (!isValidSeqId(row.seqId)) return
  try {
    await ElMessageBox.confirm('您确认要删除该印章信息嘛？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await deleteSealApi(row.seqId ?? '')
    void loadData()
  } catch {
    // 失败时列表不变，错误提示由 http 统一拦截器弹出
  }
}

/** 打开关联签章主体弹窗（旧 :410-414 onSelectEntity） */
function handleOpenPicker(row: SealSettingItem) {
  relevanceSeal.value = row
  pickerVisible.value = true
}

/**
 * 确认关联签章主体（旧 :416-429 selectEntity + updateSealInfo）
 * 旧版回传整行至 /sealSetting/update；新实现按后端 updateByPrimaryKeySelective 语义仅传主键与变更字段
 * 铁律④：印章行 seqId 经 isValidSeqId 显式判定，空串不发起更新（不进后端 Long 字段）
 */
async function handlePickerConfirm(seqId: number | string) {
  const sealSeqId = relevanceSeal.value?.seqId
  if (!isValidSeqId(sealSeqId)) return
  try {
    await updateSealApi(buildSealRelevancePayload(sealSeqId, seqId))
    ElMessage.success('添加关联主体成功!')
    void loadData()
  } catch {
    // 失败时保持弹窗内已选主体与列表原状态，错误提示由 http 统一拦截器弹出
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="seal-setting-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="印章编号：">
        <el-input
          v-model.trim="query.sealCode"
          placeholder="印章编号"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="印章名称：">
        <el-input
          v-model.trim="query.sealName"
          placeholder="印章名称"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="印章类别：">
        <el-select
          v-model="query.sealType"
          placeholder="请选择印章类别"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in SEAL_TYPE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="所属公司/项目：">
        <el-input
          v-model.trim="query.ownershipOfSeal"
          placeholder="所属公司/项目"
          clearable
          class="query-input"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="sealList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <el-button type="primary" @click="handleAdd">添加</el-button>
      </template>

      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="sealName" label="印章名称" min-width="150" show-overflow-tooltip />
      <el-table-column label="印章类别" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ resolveSealTypeName(row.sealType) }}</template>
      </el-table-column>
      <el-table-column
        prop="relevanceEntityName"
        label="关联主体"
        min-width="150"
        show-overflow-tooltip
      />
      <el-table-column prop="createManName" label="创建人" min-width="110" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
      <el-table-column label="状态" min-width="90" align="center">
        <template #default="{ row }">{{ formatEnableState(row.state) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="260" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button link type="primary" @click="handleOpenPicker(row)">关联签章主体</el-button>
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

    <SealSettingDialog v-model="dialogVisible" :seal="currentSeal" @saved="handleDialogSaved" />
    <EntityPickerDialog v-model="pickerVisible" @confirm="handlePickerConfirm" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 190px;
}

.row-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}
</style>
