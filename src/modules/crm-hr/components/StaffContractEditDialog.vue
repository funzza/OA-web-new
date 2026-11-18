<script setup lang="ts">
/**
 * 员工合同新增/编辑弹窗（T-0022：/crm/staffContract）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/StaffContract.vue:90-145（双页签弹窗）、:168-229（formData）、
 * :386-412（新增/选人回填）、:452-488（保存）、:489-497（编辑装附件）
 * 落实 LI-094：日期控件改用 el-date-picker（旧 :114,118 使用未注册的 vue-datepicker-local）；
 *              行数据由父级直接传入（旧依赖行点击冒泡填充表单）。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { UploadedFileItem } from '@/api/file'
import type { StaffItem } from '@/api/staff'
import { STAFF_CONTRACT_TYPE_OPTIONS, type StaffContractFormModel } from '../types'
import { toAttachPayload } from '../composables/useStaffContract'
import {
  toDateInputValue,
  toOptionNumber,
  toTimestamp,
  validateDateRange
} from '../composables/crmHrPure'
import type { StaffContractItem, StaffContractSavePayload } from '@/api/crm/hr'
import type { StaffContractAttachItem } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: StaffContractItem | null
  }>(),
  {
    editingRow: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: StaffContractSavePayload): void
  (e: 'load-attachments', staffContractId: number | string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '修改员工合同信息' : '新增员工合同信息'))

/** 页签：员工合同 / 选择员工（旧 :91-144） */
const activeTab = ref('form')
const staffPickerVisible = ref(false)

/** 旧 formData：companyState 默认 1、其余默认 '' */
function createInitialForm() {
  return {
    staffContractId: '',
    staffId: '' as number | string,
    staffName: '',
    orgId: '' as number | string,
    orgName: '',
    contractType: '' as number | string,
    startDate: '',
    endDate: '',
    remark: ''
  }
}

const form = reactive<StaffContractFormModel>(createInitialForm())
const attachList = ref<UploadedFileItem[]>([])

watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    activeTab.value = 'form'
    // 铁律5：弹窗重开先全量重置表单与附件，杜绝残留上一条记录主键 ID 或附件列表
    Object.assign(form, createInitialForm())
    attachList.value = []
    if (props.editingRow) {
      // LI-094：编辑直接用行数据回填
      form.staffContractId = props.editingRow.staffContractId ?? ''
      form.staffId = props.editingRow.staffId ?? ''
      form.staffName = props.editingRow.staffName ?? ''
      form.orgId = props.editingRow.orgId ?? ''
      form.orgName = props.editingRow.orgName ?? ''
      // 后端 contract_type 为 VARCHAR（StmStaffContract.java:44-45），列表返回 "1"~"10"/""，
      // 而 STAFF_CONTRACT_TYPE_OPTIONS 选项值为数字（旧 StaffContract.vue:288-299），
      // el-select 按 === 严格匹配，必须归一为数字，否则编辑态恒显裸编码
      form.contractType = toOptionNumber(props.editingRow.contractType, '')
      form.startDate = toDateInputValue(props.editingRow.startDate)
      form.endDate = toDateInputValue(props.editingRow.endDate)
      form.remark = props.editingRow.remark ?? ''
      emit('load-attachments', form.staffContractId)
    }
  },
  { immediate: true }
)

/** 旧 validateForm：staffId/staffName/orgName/contractType 必填 */
const canSubmit = computed(() => {
  return (
    String(form.staffId ?? '').length > 0 &&
    String(form.staffName ?? '').trim().length > 0 &&
    String(form.orgName ?? '').trim().length > 0 &&
    String(form.contractType ?? '').length > 0
  )
})

/** 供父级装载编辑态附件 */
defineExpose({
  setAttachments: (items: StaffContractAttachItem[]) => {
    attachList.value = items.map((item) => ({
      fileId: item.fileId,
      fileName: item.fileName ?? '',
      filePath: item.filePath
    }))
  }
})

/** 选人回调：OaStaffPickerDialog confirm 载荷为 StaffItem | StaffItem[]（单选取首个，旧 onUserRowClick 语义） */
function handleStaffPicked(selection: StaffItem | StaffItem[]) {
  const picked = Array.isArray(selection) ? selection[0] : selection
  if (!picked) {
    return
  }
  form.staffId = picked.staffId
  form.staffName = picked.staffName
  form.orgId = picked.orgId ?? ''
  form.orgName = picked.orgName ?? ''
  staffPickerVisible.value = false
  activeTab.value = 'form'
}

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项')
    return
  }
  // 旧 StaffContract.vue:367-382 vaildBegin/vaildEnd：开始日期不能大于结束日期
  const rangeCheck = validateDateRange(form.startDate, form.endDate)
  if (!rangeCheck.isOk) {
    ElMessage.warning(rangeCheck.error)
    return
  }
  const payload: StaffContractSavePayload = {
    staffContractId: form.staffContractId,
    staffId: form.staffId,
    staffName: form.staffName,
    orgId: form.orgId,
    orgName: form.orgName,
    contractName: '',
    contractType: form.contractType,
    // 旧 util.formatTimeStamp：空值 ''，否则毫秒
    startDate: toTimestamp(form.startDate),
    endDate: toTimestamp(form.endDate),
    remark: form.remark,
    companyState: 1,
    staffContractAttachList: toAttachPayload(attachList.value)
  }
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="760px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-tabs v-model="activeTab" class="staff-contract-tabs">
      <el-tab-pane label="员工合同" name="form">
        <el-form label-width="110px" class="staff-contract-form">
          <el-form-item label="选择员工：" required>
            <div class="staff-picker-trigger">
              <el-input :model-value="form.staffName" readonly placeholder="请选择员工" />
              <el-button type="primary" @click="staffPickerVisible = true">选择员工</el-button>
            </div>
          </el-form-item>
          <el-form-item label="员工机构" required>
            <el-input v-model="form.orgName" readonly placeholder="员工机构" />
          </el-form-item>
          <el-form-item label="合同类型" required>
            <el-select v-model="form.contractType" placeholder="请选择合同类型" class="full-width">
              <el-option
                v-for="item in STAFF_CONTRACT_TYPE_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="合同开始日期">
            <el-date-picker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="合同开始日期,必填"
              class="full-width"
            />
          </el-form-item>
          <el-form-item label="合同结束日期">
            <el-date-picker
              v-model="form.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="合同结束日期,必填"
              class="full-width"
            />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="200" />
          </el-form-item>
          <el-form-item label="合同附件">
            <OaAttachmentUpload v-model="attachList" title="合同附件列表" />
          </el-form-item>
        </el-form>
      </el-tab-pane>
      <el-tab-pane label="选择员工" name="staff">
        <div class="staff-pane-tip">请在下方列表中选择签署合同的员工</div>
        <el-button type="primary" @click="staffPickerVisible = true">选择员工</el-button>
      </el-tab-pane>
    </el-tabs>

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择员工"
      :multiple="false"
      :show-org-tree="false"
      width="720px"
      @confirm="handleStaffPicked"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-contract-tabs {
  :deep(.el-tabs__content) {
    padding-top: 8px;
  }
}

.staff-contract-form {
  :deep(.el-input-number) {
    width: 100%;
  }
}

.staff-picker-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.staff-pane-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
  margin-bottom: 12px;
}

.full-width {
  width: 100%;
}
</style>
