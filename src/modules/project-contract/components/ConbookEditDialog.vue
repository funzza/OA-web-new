<script setup lang="ts">
/**
 * V1 合同台账新增/修改弹窗（任务卡 T-0034）
 * 旧 Contract.vue:15-248,548-628,731-779,854-872,965-1015：
 * - 项目选择（ProjectList 弹窗）、合同名称/编号/签约人/结算方式必填
 * - 品种明细行（品种/单价/数量，可增删）
 * - 附件上传/预览/下载/删除，保存时组装 fileIds
 * - 编辑先 GET /project/conbook/getConbook 回填附件与品种
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import {
  addConbookApi,
  getConbookApi,
  modConbookApi,
  type ConbookItem,
  type ConbookSpeciesItem,
  type ContractFileInfo
} from '@/api/project/contract'
import ConbookSpeciesEditor from './ConbookSpeciesEditor.vue'
import ProjectPickerDialog from './ProjectPickerDialog.vue'
import { buildConbookSavePayload } from '../composables/contractPayloadPure'
import { createConbookEditForm } from '../composables/contractQueryPure'
import { formatDateYmd, validateConbookForm } from '../composables/useProjectContractPure'
import type { ConbookEditForm } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    row?: ConbookItem | null
    routeProjectId?: string
    routeProjectName?: string
  }>(),
  { row: null, routeProjectId: '', routeProjectName: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const title = computed(() => (props.row?.conbookId ? '修改合同台账' : '合同台账登记'))
const form = reactive<ConbookEditForm>(createConbookEditForm())
const species = ref<ConbookSpeciesItem[]>([])
const attachs = ref<ContractFileInfo[]>([])
const saving = ref(false)
const loadingDetail = ref(false)
const pickerVisible = ref(false)

function fillForm(row: ConbookItem) {
  Object.assign(form, createConbookEditForm(), {
    conbookId: String(row.conbookId ?? ''),
    projectId: String(row.projectId ?? ''),
    projectName: String(row.projectName ?? ''),
    contractName: String(row.contractName ?? ''),
    contractNo: String(row.contractNo ?? ''),
    contractPrice: String(row.contractPrice ?? ''),
    contractDate: formatDateYmd(row.contractDate),
    contractDuration: String(row.contractDuration ?? ''),
    contractPlace: String(row.contractPlace ?? ''),
    contractor: String(row.contractor ?? ''),
    payment: String(row.payment ?? ''),
    settlePrice: String(row.settlePrice ?? ''),
    remark: String(row.remark ?? '')
  })
  species.value = (Array.isArray(row.species) ? row.species : []).map((item) => ({ ...item }))
}

/**
 * 详情加载请求序号（缺陷 5.1 修复：弹窗重开与在途异步回调防护）
 * 「打开编辑 → 立即关闭重开新增」时慢响应会把旧单附件/品种写回新增表单，
 * 每次打开自增序号，.then 内比对，过期响应直接丢弃。
 */
let detailToken = 0

async function loadDetail(id: number | string) {
  loadingDetail.value = true
  const token = detailToken
  try {
    const detail = await getConbookApi({ id })
    if (token !== detailToken) return
    attachs.value = Array.isArray(detail?.attach) ? detail.attach : []
    species.value = (Array.isArray(detail?.species) ? detail.species : []).map((item) => ({
      ...item
    }))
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
    species.value = []
    if (props.row?.conbookId) {
      fillForm(props.row)
      void loadDetail(props.row.conbookId)
    } else {
      Object.assign(form, createConbookEditForm(), {
        projectId: props.routeProjectId,
        projectName: props.routeProjectName
      })
    }
  }
)

function onAddSpecies() {
  species.value.push({ species: '', unitPrice: '', num: '' })
}

function onRemoveSpecies(index: number) {
  species.value.splice(index, 1)
}

function onProjectSelect(payload: { projectId: string | number; projectName: string }) {
  form.projectId = String(payload.projectId)
  form.projectName = payload.projectName
}

async function onSave() {
  const result = validateConbookForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }
  saving.value = true
  try {
    const payload = buildConbookSavePayload(form, attachs.value, species.value)
    if (payload.conbookId) {
      await modConbookApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addConbookApi(payload)
      ElMessage.success('保存成功！')
    }
    visible.value = false
    emit('saved')
  } catch {
    // 后端异常（LI-172：contract_price 非数值文本致 BigDecimal 映射失败等）时
    // 保持弹窗开启并提示，严禁白屏或未捕获异常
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
    width="880px"
    :confirm-loading="saving"
    @confirm="onSave"
  >
    <div v-loading="loadingDetail" class="conbook-form">
      <el-form label-width="140px">
        <el-form-item label="项目名称">
          <el-input
            v-model="form.projectName"
            readonly
            placeholder="点击选择项目"
            @click="pickerVisible = true"
          />
        </el-form-item>
        <el-form-item label="合同名称" required>
          <el-input v-model="form.contractName" placeholder="请输入合同名称" />
        </el-form-item>
        <el-form-item label="合同编号" required>
          <el-input v-model="form.contractNo" placeholder="请输入合同编号" />
        </el-form-item>
        <el-form-item label="合同价(元)">
          <el-input v-model="form.contractPrice" placeholder="请输入合同价" />
        </el-form-item>
        <el-form-item label="合同签订日期">
          <el-date-picker
            v-model="form.contractDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择日期"
            clearable
          />
        </el-form-item>
        <el-form-item label="合同有效期间">
          <el-input v-model="form.contractDuration" placeholder="请输入合同有效期间" />
        </el-form-item>
        <el-form-item label="合同履约地点">
          <el-input v-model="form.contractPlace" placeholder="请输入合同履约地点" />
        </el-form-item>
        <el-form-item label="签约人及联系方式" required>
          <el-input v-model="form.contractor" placeholder="请输入签约人及联系方式" />
        </el-form-item>
        <el-form-item label="结算方式" required>
          <el-input v-model="form.payment" placeholder="请输入结算方式" />
        </el-form-item>
        <el-form-item label="结算价(元)">
          <el-input v-model="form.settlePrice" placeholder="请输入结算价" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <div class="section-title">品种明细</div>
      <ConbookSpeciesEditor :items="species" @add="onAddSpecies" @remove="onRemoveSpecies" />
      <div class="section-title">附件</div>
      <OaAttachmentUpload v-model="attachs" />
    </div>
  </OaDialog>
  <ProjectPickerDialog
    v-model="pickerVisible"
    :project-id="form.projectId"
    @select="onProjectSelect"
  />
</template>

<style scoped lang="scss">
.conbook-form {
  max-height: 62vh;
  max-height: 62dvh;
  overflow-y: auto;
  padding-right: 8px;
}

.section-title {
  margin: 14px 0 8px;
  font-weight: 600;
  color: var(--text);
}
</style>
