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
import { ElMessage } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import {
  inputLicenceInfoApi,
  downloadLicenceTemplateApi,
  importLicenceInfoApi
} from '@/api/licence'
import type { LicenceInfoItem } from '@/api/licence'
import { LICENCE_INPUT_COMPANY_FIELDS, LICENCE_INPUT_PERSONAL_FIELDS } from '../types'
import { toTimestamp } from '../composables/licencePure'
import LicenceManEditDialog from '../components/LicenceManEditDialog.vue'

/** 证照类别：1 公司证照 / 2 个人证照（旧 licenceType 默认 1） */
const licenceType = ref(1)

/** 本地待保存列表（旧 list） */
const list = ref<LicenceInfoItem[]>([])

/** 勾选的行（旧 indexs：勾选项集合） */
const selectedRows = ref<LicenceInfoItem[]>([])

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
  selectedRows.value = rows as LicenceInfoItem[]
}

/** 添加：打开录入弹窗（旧 onAdd） */
function handleAdd() {
  dialogVisible.value = true
}

/** 弹窗确定：本地追加一行（旧 doLicenceOk：this.list.push(data)） */
function handleDialogOk(payload: Record<string, unknown>) {
  list.value.push(payload as LicenceInfoItem)
  dialogVisible.value = false
}

/** 删除：移除勾选行（旧 onDelete：过滤掉 checked 项） */
function handleDelete() {
  if (selectedRows.value.length === 0) return
  list.value = list.value.filter((item) => !selectedRows.value.includes(item))
  selectedRows.value = []
}

/** 保存：勾选行提交录入（旧 onSave） */
async function handleSave() {
  if (selectedRows.value.length === 0) return
  const data = selectedRows.value.map((item) => ({
    ...item,
    issuing: toTimestamp(item.issuing),
    yearlyInspection: toTimestamp(item.yearlyInspection)
  }))
  try {
    await inputLicenceInfoApi(data)
    list.value = list.value.filter((item) => !selectedRows.value.includes(item))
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
      row-key="licenceId"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="success" @click="handleAdd">添加</el-button>
          <el-button type="primary" :disabled="selectedRows.length === 0" @click="handleSave"
            >保存</el-button
          >
          <el-button type="danger" :disabled="selectedRows.length === 0" @click="handleDelete"
            >删除</el-button
          >
          <el-button v-if="licenceType == 2" type="success" @click="handleDownloadTemplate"
            >下载模板</el-button
          >
          <el-button v-if="licenceType == 2" type="success" @click="handleImportClick"
            >导入</el-button
          >
        </div>
      </template>
      <el-table-column type="selection" width="45" reserve-selection />
      <el-table-column
        v-for="field in fields.slice(1)"
        :key="field.key"
        :prop="field.key"
        :label="field.label"
        min-width="120"
        show-overflow-tooltip
      />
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
