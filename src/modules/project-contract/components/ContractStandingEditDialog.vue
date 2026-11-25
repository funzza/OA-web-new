<script setup lang="ts">
/**
 * V2 合同台账新增/修改/详情弹窗（任务卡 T-0034）
 * 旧 ContractTest.vue:15-455,1146-1342,1830-1867,2028-2204：
 * - 新增：默认台账登记人/备案日期
 * - 修改：GET /project/contract/getContract 回填附件
 * - 详情：全部只读
 * - 保存：POST /project/contract/saveContract 或 modContract
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import {
  getContractApi,
  modContractApi,
  saveContractApi,
  type ContractFileInfo,
  type ContractItem
} from '@/api/project/contract'
import ContractStandingBaseForm from './ContractStandingBaseForm.vue'
import ContractStandingExecuteForm from './ContractStandingExecuteForm.vue'
import ProjectPickerDialog from './ProjectPickerDialog.vue'
import { buildContractSavePayload } from '../composables/contractPayloadPure'
import { createContractEditForm } from '../composables/contractQueryPure'
import {
  formatDateYmd,
  resolveContractCategoryOptions,
  validateContractForm,
  type ContractCategoryDicts
} from '../composables/useProjectContractPure'
import { useProjectContractFiles } from '../composables/useProjectContractFiles'
import type { ContractEditForm } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    row?: ContractItem | null
    readonly?: boolean
    categoryDicts: ContractCategoryDicts
    registerName?: string
  }>(),
  { row: null, readonly: false, registerName: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
const title = computed(() => {
  if (props.readonly) return '合同台账详情'
  return props.row?.contractId ? '修改合同台账' : '合同台账登记'
})

const form = reactive<ContractEditForm>(createContractEditForm())
const attachs = ref<ContractFileInfo[]>([])
const saving = ref(false)
const loadingDetail = ref(false)
const pickerVisible = ref(false)
const { preview, download } = useProjectContractFiles()
const contractTypeOptions = computed(() =>
  resolveContractCategoryOptions(form.contractBigCategory, props.categoryDicts)
)

function fillForm(row: ContractItem) {
  Object.assign(form, createContractEditForm(), {
    contractId: String(row.contractId ?? ''),
    projectId: String(row.projectId ?? ''),
    projectName: String(row.projectName ?? ''),
    registerName: String(row.registerName ?? ''),
    contractDate: formatDateYmd(row.contractDate),
    modifyByName: String(row.modifyByName ?? ''),
    modifyTime: formatDateYmd(row.modifyTime),
    contractBigCategory: String(row.contractBigCategory ?? ''),
    contractCategory: String(row.contractCategory ?? ''),
    contractName: String(row.contractName ?? ''),
    contractNo: String(row.contractNo ?? ''),
    signatory: String(row.signatory ?? ''),
    signatoryPrincipal: String(row.signatoryPrincipal ?? ''),
    signatoryPhone: String(row.signatoryPhone ?? ''),
    taxTax: String(row.taxTax ?? ''),
    contractPrice: String(row.contractPrice ?? ''),
    contractAppoint: String(row.contractAppoint ?? ''),
    numTentative: String(row.numTentative ?? ''),
    contractSingnDate: formatDateYmd(row.contractSingnDate),
    contractOperantDate: formatDateYmd(row.contractOperantDate),
    contractPeriod: String(row.contractPeriod ?? ''),
    receiveInvoice: String(row.receiveInvoice ?? ''),
    receiveAccount: String(row.receiveAccount ?? ''),
    receiveCount: String(row.receiveCount ?? ''),
    contractEnd: String(row.contractEnd ?? ''),
    contractRelieve: String(row.contractRelieve ?? ''),
    confirmationLetter: String(row.confirmationLetter ?? ''),
    listingCount: String(row.listingCount ?? ''),
    contractState: String(row.contractState ?? ''),
    remark: String(row.remark ?? '')
  })
  attachs.value = (Array.isArray(row.attach) ? row.attach : []).map((item) => ({ ...item }))
}

/**
 * 详情加载请求序号（缺陷 5.1 修复：弹窗重开与在途异步回调防护）
 * 「打开编辑 → 立即关闭重开新增」时慢响应会把旧单附件写回新增表单，
 * 每次打开自增序号，.then 内比对，过期响应直接丢弃。
 */
let detailToken = 0

async function loadDetail(id: number | string) {
  loadingDetail.value = true
  const token = detailToken
  try {
    const detail = await getContractApi({ id })
    if (token !== detailToken) return
    attachs.value = Array.isArray(detail?.attach) ? detail.attach : []
  } catch {
    if (token !== detailToken) return
    attachs.value = []
  } finally {
    if (token === detailToken) loadingDetail.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    // 每次打开都自增序号：令上一轮在途详情响应立即过期
    detailToken += 1
    attachs.value = []
    if (props.row?.contractId) {
      fillForm(props.row)
      void loadDetail(props.row.contractId)
    } else {
      Object.assign(form, createContractEditForm(), {
        registerName: props.registerName,
        contractDate: formatDateYmd(new Date())
      })
    }
  }
)

function onProjectSelect(payload: { projectId: string | number; projectName: string }) {
  form.projectId = String(payload.projectId)
  form.projectName = payload.projectName
}

async function onSave() {
  const result = validateContractForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }
  saving.value = true
  try {
    const payload = buildContractSavePayload(form, attachs.value)
    if (payload.contractId) {
      await modContractApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await saveContractApi(payload)
      ElMessage.success('保存成功！')
    }
    visible.value = false
    emit('saved')
  } catch {
    // 后端异常（如数值列映射失败）时保持弹窗开启并提示，严禁未捕获异常
    ElMessage.error('保存失败，请稍后重试')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="980px"
    :show-confirm="!props.readonly"
    :confirm-loading="saving"
    @confirm="onSave"
  >
    <div v-loading="loadingDetail" class="standing-form">
      <div class="section-title">合同签约备案信息</div>
      <ContractStandingBaseForm
        v-model="form"
        :contract-type-options="contractTypeOptions"
        :readonly="props.readonly"
        @select-project="pickerVisible = true"
      />
      <div class="section-title">合同履约执行信息</div>
      <ContractStandingExecuteForm v-model="form" :readonly="props.readonly" />
      <div class="section-title">附件</div>
      <OaAttachmentUpload v-if="!props.readonly" v-model="attachs" />
      <div v-else class="readonly-attach">
        <span v-if="attachs.length === 0" class="empty-text">暂无附件</span>
        <div v-for="item in attachs" :key="String(item.fileId)" class="attach-line">
          <span>{{ item.fileName }}</span>
          <el-button link type="primary" @click="preview(item.fileId)">预览</el-button>
          <el-button link type="primary" @click="download(item.fileId)">下载</el-button>
        </div>
      </div>
    </div>
  </OaDialog>
  <ProjectPickerDialog
    v-model="pickerVisible"
    :project-id="form.projectId"
    @select="onProjectSelect"
  />
</template>

<style scoped lang="scss">
.standing-form {
  max-height: 64vh;
  max-height: 64dvh;
  overflow-y: auto;
  padding-right: 8px;
}

.section-title {
  margin: 14px 0 8px;
  font-weight: 600;
  color: var(--text);
}

.readonly-attach {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attach-line {
  display: flex;
  gap: 10px;
  align-items: center;
}

.empty-text {
  color: var(--muted);
}
</style>
