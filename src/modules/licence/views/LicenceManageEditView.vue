<script setup lang="ts">
/**
 * 证照信息录入（T-0028，/licencemanage/edit）
 * 对照旧前端：src/views/licenceManage/Edit.vue:1-277
 * 行为对齐：
 * - 公司/个人证照页签切换（旧 doSelectItem：切换即清空本地列表与勾选）；
 * - 保存仅提交勾选行（旧 onSave：issuing/yearlyInspection 转时间戳后 POST /licence/info/input）；
 * - 下载模板与导入仅个人证照可见（旧 v-if="licenceType==2"）；
 * - 模板下载改 Blob 鉴权下载（LI-103，旧 window.open + ?token=）。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import {
  inputLicenceInfoApi,
  downloadLicenceTemplateApi,
  importLicenceInfoApi
} from '@/api/licence'
import type { LicenceInfoItem } from '@/api/licence'
import { LICENCE_INPUT_COMPANY_FIELDS, LICENCE_INPUT_PERSONAL_FIELDS } from '../types'
import { toTimestamp } from '../composables/licencePure'
import LicenceManEditDialog from '../components/LicenceManEditDialog.vue'

interface LocalLicenceInfoRow extends LicenceInfoItem {
  _localKey: number
}

/** 证照类别：1 公司证照 / 2 个人证照（旧 licenceType 默认 1） */
const licenceType = ref(1)

/** 本地行自增唯一键（修复 P0-5：避免未落库行 licenceId 同为 undefined 导致勾选与删除联动错乱） */
let localKeySeed = 0

/** 本地待保存列表（旧 list） */
const list = ref<LocalLicenceInfoRow[]>([])

/** 勾选的行（旧 indexs：勾选项集合） */
const selectedRows = ref<LocalLicenceInfoRow[]>([])

/** 录入弹窗 */
const dialogVisible = ref(false)

/** 导入文件输入框 */
const fileInputRef = ref<HTMLInputElement | null>(null)

/** 当前表格列（旧 fields / fieldsCompany） */
const fields = computed(() =>
  licenceType.value === 2 ? LICENCE_INPUT_PERSONAL_FIELDS : LICENCE_INPUT_COMPANY_FIELDS
)

/** 切换页签（旧 doSelectItem：清空列表与勾选） */
function handleTypeChange(val?: string | number | boolean) {
  licenceType.value = Number(val) === 2 ? 2 : 1
  list.value = []
  selectedRows.value = []
}

/** 勾选变化 */
function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as LocalLicenceInfoRow[]
}

/** 添加：打开录入弹窗（旧 onAdd） */
function handleAdd() {
  dialogVisible.value = true
}

/** 弹窗确定：本地追加一行（旧 doLicenceOk：this.list.push(data)；修复 P0-5：分配唯一 _localKey） */
function handleDialogOk(payload: LicenceInfoItem) {
  localKeySeed += 1
  list.value.push({
    ...payload,
    _localKey: localKeySeed
  })
  dialogVisible.value = false
}

/** 删除：二次确认后移除勾选行（对齐旧 Edit.vue:200-217 onDelete 二次确认） */
async function handleDelete() {
  if (selectedRows.value.length === 0) return
  try {
    await ElMessageBox.confirm('您确认删除选中数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  const selectedKeys = new Set(selectedRows.value.map((row) => row._localKey))
  list.value = list.value.filter((item) => !selectedKeys.has(item._localKey))
  selectedRows.value = []
}

/** 保存：勾选行提交录入（旧 onSave；修复 P0-5：剥离前端本地 _localKey 后提交） */
async function handleSave() {
  if (selectedRows.value.length === 0) return
  const data: LicenceInfoItem[] = selectedRows.value.map((item) => {
    const { _localKey: _unused, ...rest } = item
    void _unused
    return {
      ...rest,
      issuing: toTimestamp(rest.issuing),
      yearlyInspection: toTimestamp(rest.yearlyInspection)
    }
  })
  try {
    await inputLicenceInfoApi(data)
    const selectedKeys = new Set(selectedRows.value.map((row) => row._localKey))
    list.value = list.value.filter((item) => !selectedKeys.has(item._localKey))
    selectedRows.value = []
    ElMessage.success({ message: '保存成功！', duration: 1500 })
  } catch {
    // 失败时保留勾选行，错误提示由 http 统一拦截器弹出
  }
}

/** 下载模板（LI-103：Blob 鉴权下载，不再拼 URL token） */
async function handleDownloadTemplate() {
  await downloadLicenceTemplateApi()
}

/** 触发导入文件选择 */
function handleImportClick() {
  fileInputRef.value?.click()
}

/** 导入（旧 onImport：util.uploadFile 到 /licence/info/import） */
async function handleImportChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  try {
    await importLicenceInfoApi(file)
    ElMessage.success({ message: '导入成功！', duration: 1500 })
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    target.value = ''
  }
}
</script>

<template>
  <div class="licence-manage-edit-view">
    <div class="type-switch">
      <el-radio-group :model-value="licenceType" @change="handleTypeChange">
        <el-radio-button :value="1">公司证照</el-radio-button>
        <el-radio-button :value="2">个人证照</el-radio-button>
      </el-radio-group>
    </div>

    <OaTable
      :list="list"
      :total="list.length"
      :show-pagination="false"
      row-key="_localKey"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">添加</el-button>
          <el-button type="primary" :disabled="selectedRows.length === 0" @click="handleSave"
            >保存</el-button
          >
          <el-button type="danger" :disabled="selectedRows.length === 0" @click="handleDelete"
            >删除</el-button
          >
          <el-button v-if="licenceType == 2" @click="handleDownloadTemplate">下载模板</el-button>
          <el-button v-if="licenceType == 2" @click="handleImportClick">导入</el-button>
        </div>
      </template>
      <el-table-column type="selection" width="45" />
      <el-table-column
        v-for="field in fields.slice(1)"
        :key="field.key"
        :prop="field.key"
        :label="field.label"
        :min-width="field.sensitiveType ? 180 : 120"
        :show-overflow-tooltip="!field.sensitiveType"
      >
        <template v-if="field.sensitiveType" #default="{ row }">
          <OaSensitiveText :value="row[field.key]" :type="field.sensitiveType" />
        </template>
      </el-table-column>
    </OaTable>

    <input ref="fileInputRef" type="file" class="hidden-file-input" @change="handleImportChange" />

    <LicenceManEditDialog
      v-model="dialogVisible"
      :licence-type="licenceType"
      :show-add="0"
      @ok="handleDialogOk"
    />
  </div>
</template>

<style scoped lang="scss">
.type-switch {
  margin-bottom: 16px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.hidden-file-input {
  display: none;
}
</style>
