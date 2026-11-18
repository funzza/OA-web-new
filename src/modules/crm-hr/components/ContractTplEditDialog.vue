<script setup lang="ts">
/**
 * 合同模板新增/编辑弹窗（T-0022：/crm/contract 左栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/Contract.vue:92-120（弹窗字段）、:154-174（templetData）、
 * :281-291（okTpl：模板类型必选 + 附件必传）、:621-628,644-657（打开/回填）
 * 落实 LI-094：① 回填对 null 值做空值保护（旧 :650 v.toString() 崩溃）；
 *              ② okTpl 基于真实值判断（旧 :287 判断包装对象恒真）。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import { safeString, toOptionNumber } from '../composables/crmHrPure'
import type { ContractTplItem, ContractTplSavePayload } from '@/api/crm/hr'
import type { ContractTplFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: ContractTplItem | null
    tplTypeOptions: Array<{ value: number | string; label: string }>
  }>(),
  {
    editingRow: null,
    tplTypeOptions: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: ContractTplSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改合同模板' : '添加合同模板'))

/** 旧 templetData + files{filePath,fileId,fileName} */
function createInitialForm() {
  return {
    tplId: '',
    tplName: '',
    tplType: '' as number | string,
    tplFileId: '' as number | string,
    fileName: '',
    filePath: ''
  }
}

const form = reactive<ContractTplFormModel>(createInitialForm())

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 铁律5：弹窗重开先全量重置，杜绝残留上一条记录主键 ID 或附件态
    Object.assign(form, createInitialForm())
    if (props.editingRow) {
      // LI-094：null 安全转换（旧 editTemplet:648-654 对 null 调 toString 崩溃）
      form.tplId = props.editingRow.tplId ?? ''
      form.tplName = safeString(props.editingRow.tplName)
      // 后端 tpl_type 为 Integer（DefStaffContractTpl.java:30-31），字典 keyValue 可能为
      // 字符串（旧 Contract.vue:95 裸用 item.keyValue），两侧统一归一为数字后才能命中
      form.tplType = toOptionNumber(props.editingRow.tplType, '')
      form.tplFileId = props.editingRow.tplFileId ?? ''
      form.fileName = safeString(props.editingRow.fileName)
      form.filePath = safeString(props.editingRow.filePath)
    }
  },
  { immediate: true }
)

/** 单文件附件绑定（旧 files 模型经 OaAttachmentUpload 复用） */
const attachList = computed<UploadedFileItem[]>({
  get: () =>
    form.tplFileId
      ? [{ fileId: form.tplFileId, fileName: form.fileName, filePath: form.filePath }]
      : [],
  set: (items: UploadedFileItem[]) => {
    const first = items[0]
    form.tplFileId = first?.fileId ?? ''
    form.fileName = first?.fileName ?? ''
    form.filePath = first?.filePath ?? ''
  }
})

/** 旧 okTpl：模板类型已选 + 模板名称非空 + 附件已传 */
const canSubmit = computed(() => {
  return (
    String(form.tplType ?? '').length > 0 &&
    String(form.tplName ?? '').trim().length > 0 &&
    String(form.tplFileId ?? '').length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项（合同附件必须上传）')
    return
  }
  const payload: ContractTplSavePayload = {
    tplId: form.tplId,
    entId: '',
    tplName: form.tplName,
    tplType: form.tplType,
    tplFileId: form.tplFileId
  }
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="600px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-form label-width="110px" class="contract-tpl-form">
      <el-form-item label="模板类型：" required>
        <el-select v-model="form.tplType" placeholder="请选择模板类型" class="full-width">
          <el-option
            v-for="item in tplTypeOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="toOptionNumber(item.value, '')"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="模板名称：" required>
        <el-input
          v-model="form.tplName"
          maxlength="30"
          placeholder="请填写模板名称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="合同附件：" required>
        <OaAttachmentUpload
          v-model="attachList"
          title="合同模板附件"
          upload-tip="点击或选择文件上传合同模板附件"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.full-width {
  width: 100%;
}
</style>
