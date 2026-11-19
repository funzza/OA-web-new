<script setup lang="ts">
/**
 * 法务台账登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/LegalStanding.vue:7-305（表单态，34 字段，拆分为两个表单分区组件）、
 *   :588-742（表单模型）、:1010-1028（onEdit 加载 attach）、:1173-1223（保存）
 * 表单分区：LegalBaseSection（案件基本信息）+ LegalCaseResultSection（进程与结果）。
 * T-0068 外部审查 [FAIL] 缺陷 2/5 整改：
 * - 缺陷 2：编辑回填改经 fillLegalFormFromRow 全字段（补 regDate/isProject/
 *   frozenAccount/caseIsClose/isFrozen/executive/undertakeCourt/undertakeJudge/
 *   undertakeJudgePhone 共 9 个主表列——mdLegal 走 updateByPrimaryKey 全列覆盖，
 *   漏回填即把库表列抹空）；courtDate 按 'YYYY-MM-DD HH:mm:ss' 回填
 *   （旧版截断为 'YYYY-MM-DD'，与后端 @JsonFormat 及日期控件 value-format 失配）；
 *   isProject 切「否」清空关联字段挂 LegalBaseSection 的 el-select @change；
 * - 缺陷 5：详情异步加载增加请求序号守卫，防慢响应把旧单附件写回新增表单。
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
import { todayDateInput } from '../../composables/useProjectLedgerPure'
import { buildLegalSavePayload, fillLegalFormFromRow } from '../../composables/ledgerFormPure'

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

/**
 * 详情异步加载序号守卫（缺陷 5）
 * 「打开编辑 → 立即关闭重开新增」时慢响应可能把旧单附件写回新增表单，
 * 每次打开自增序号，.then 内比对不一致直接丢弃过期响应。
 */
let detailToken = 0

/** 打开时重置或回填（旧 onAdd/onEdit/onDetail） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    detailToken += 1
    Object.assign(form, createLegalForm())
    attachs.value = []
    const row = props.legal
    if (row) {
      fillLegalFormFromRow(form, row)
      // 旧 onEdit/onDetail：加载详情附件
      const token = detailToken
      void getLegalByIdApi(form.seqId).then((res) => {
        if (token !== detailToken) return
        // LedgerAttachFile[] 与 UploadedFileItem 结构兼容，无需强转
        attachs.value = res.attach || []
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
    // 缺陷 2：载荷组装收敛至纯函数（表单值 + courtDate/regDate 时间戳 + fileIds）
    const payload = buildLegalSavePayload(
      form,
      attachs.value.map((item) => item.fileId)
    )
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
