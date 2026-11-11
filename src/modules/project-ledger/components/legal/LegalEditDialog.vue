<script setup lang="ts">
/**
 * 法务台账登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/LegalStanding.vue:7-305（表单态，34 字段，拆分为两个表单分区组件）、
 *   :588-742（表单模型）、:1010-1028（onEdit 加载 attach）、:1173-1223（保存）
 * 表单分区：LegalBaseSection（案件基本信息）+ LegalCaseResultSection（进程与结果）。
 */
import { computed, reactive, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '../LedgerContractPickerDialog.vue'
import { addLegalApi, getLegalByIdApi, modLegalApi } from '@/api/project/ledger'
import type { LegalItem } from '@/api/project/ledgerTypes'
import type { UploadedFileItem } from '@/api/file'
import { createLegalForm, type LegalFormModel } from '../../types'
import LegalBaseSection from './LegalBaseSection.vue'
import LegalCaseResultSection from './LegalCaseResultSection.vue'
import {
  formatDateSafe,
  toLegacyTimestamp,
  todayDateInput
} from '../../composables/useProjectLedgerPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  legal?: LegalItem | null
  /** 只读态（旧 onDetail：isEdit=false） */
  readonly?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

let authStore: ReturnType<typeof useAuthStore> | null = null
try {
  authStore = useAuthStore()
} catch {
  // 容错未挂载 pinia 的隔离单测环境
}

const form = reactive<LegalFormModel>(createLegalForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)

/** 表单附件（旧 attachs） */
const attachs = ref<UploadedFileItem[]>([])

/** 打开时重置或回填（旧 onAdd/onEdit/onDetail） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createLegalForm())
    attachs.value = []
    const row = props.legal
    if (row) {
      form.seqId = row.seqId == null ? '' : String(row.seqId)
      form.legalNo = row.legalNo ?? ''
      form.projectId = row.projectId == null ? '' : String(row.projectId)
      form.contractId = row.contractId == null ? '' : String(row.contractId)
      form.projectName = row.projectName ?? ''
      form.contractName = row.contractName ?? ''
      form.contractor = row.contractor ?? ''
      form.contractorPhone = row.contractorPhone ?? ''
      form.plaintiff = row.plaintiff ?? ''
      form.defendant = row.defendant ?? ''
      form.dirtter = row.dirtter ?? ''
      form.legalReason = row.legalReason ?? ''
      form.claims = row.claims ?? ''
      form.acceptOrg = row.acceptOrg ?? ''
      form.caseProceess = row.caseProceess ?? ''
      form.propertyPreservation = row.propertyPreservation ?? ''
      form.remark = row.remark ?? ''
      form.courtDate = row.courtDate ? formatDateSafe(row.courtDate, 'YYYY-MM-DD') : ''
      form.registrantName = row.registrantName ?? ''
      // 旧 onEdit/onDetail：加载详情附件
      void getLegalByIdApi(form.seqId).then((res) => {
        attachs.value = (res.attach || []) as UploadedFileItem[]
      })
    } else {
      // 旧 onAdd：台账登记人/登记日期默认值
      form.registrantName = authStore?.userInfo?.userName ?? ''
      form.applyMan = authStore?.userInfo?.userId == null ? '' : String(authStore.userInfo.userId)
      form.regDate = todayDateInput()
    }
  }
)

/** 选项目回填（旧 onProjectOk：projectId/projectName/contractor/contractorPhone，并清空合同名称） */
function onProjectPicked(row: {
  projectId?: string | number
  projectName?: string
  contractor?: string
  contractorPhone?: string
}) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
  form.contractor = row.contractor ?? ''
  form.contractorPhone = row.contractorPhone ?? ''
  form.contractName = ''
}

/** 选合同回填（旧 onContractOk：contractName/contractId） */
function onContractPicked(row: { contractId?: string | number; contractName?: string }) {
  form.contractId = row.contractId == null ? '' : String(row.contractId)
  form.contractName = row.contractName ?? ''
}

/** 保存（旧 onSave：courtDate/regDate 转毫秒时间戳 + fileIds → seqId 分支） */
async function onSave() {
  saving.value = true
  try {
    const payload = {
      ...form,
      courtDate: toLegacyTimestamp(form.courtDate),
      regDate: toLegacyTimestamp(form.regDate),
      fileIds: attachs.value.map((item) => item.fileId)
    }
    if (form.seqId) {
      await modLegalApi(payload)
      ElMessage.success({ message: '修改成功！', duration: 800 })
    } else {
      await addLegalApi(payload)
      ElMessage.success({ message: '保存成功！', duration: 800 })
    }
    visible.value = false
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="form.seqId ? '法务台账修改' : '法务台账登记'"
    width="860px"
    :confirm-loading="saving"
    :show-confirm="!props.readonly"
    :confirm-text="props.readonly ? '关闭' : '确定'"
    :show-cancel="!props.readonly"
    :append-to-body="false"
    @confirm="onSave"
    @cancel="visible = false"
  >
    <el-form label-width="150px" class="legal-form" :disabled="props.readonly">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-form-item label="台账登记人：">
            <el-input v-model="form.registrantName" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="登记日期：">
            <el-input v-model="form.regDate" readonly />
          </el-form-item>
        </el-col>
      </el-row>

      <LegalBaseSection
        :form="form"
        :readonly="props.readonly"
        @pick-project="projectPickerVisible = true"
        @pick-contract="contractPickerVisible = true"
      />

      <LegalCaseResultSection :form="form" :readonly="props.readonly" />

      <el-row :gutter="12">
        <el-col :span="24">
          <el-form-item label="上传附件：">
            <OaAttachmentUpload
              v-model="attachs"
              :readonly="props.readonly"
              upload-tip="文件选择框按住ctrl多选"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <LedgerProjectPickerDialog
      v-model="projectPickerVisible"
      :project-id="form.projectId"
      @ok="onProjectPicked"
    />
    <LedgerContractPickerDialog
      v-model="contractPickerVisible"
      :project-id="form.projectId"
      :contract-id="form.contractId"
      @ok="onContractPicked"
    />
  </OaDialog>
</template>
