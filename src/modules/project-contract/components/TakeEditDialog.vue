<script setup lang="ts">
/**
 * 付款信息新增/修改弹窗（任务卡 T-0034）
 * 旧 TicketDetail.vue:15-134,396-444,629-641,718-760：
 * - 付款账号（必填）/付款金额/付款时间/转款人（必填）/收款单位（必填）/付款委托书附件/备注
 * - 编辑先 GET /project/conbook/getTake 回填附件
 * - 保存时 payDate 转时间戳、conbookId 取路由参数、fileIds 取附件
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import {
  addTakeApi,
  getTakeApi,
  modTakeApi,
  type ConbookTakeItem,
  type ContractFileInfo
} from '@/api/project/contract'
import { buildTakeSavePayload } from '../composables/contractPayloadPure'
import { createTakeEditForm } from '../composables/contractQueryPure'
import { formatDateYmd, validateTakeForm } from '../composables/useProjectContractPure'
import type { TakeEditForm } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    row?: ConbookTakeItem | null
    conbookId?: string | number
  }>(),
  { row: null, conbookId: '' }
)
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
const title = computed(() => (props.row?.takeId ? '修改付款信息' : '付款信息'))
const form = reactive<TakeEditForm>(createTakeEditForm())
const attachs = ref<ContractFileInfo[]>([])
const saving = ref(false)

function fillForm(row: ConbookTakeItem) {
  Object.assign(form, createTakeEditForm(), {
    takeId: String(row.takeId ?? ''),
    payAccount: String(row.payAccount ?? ''),
    payAmount: String(row.payAmount ?? ''),
    payDate: formatDateYmd(row.payDate),
    payPeople: String(row.payPeople ?? ''),
    payee: String(row.payee ?? ''),
    remark: String(row.remark ?? '')
  })
  attachs.value = (Array.isArray(row.attach) ? row.attach : []).map((item) => ({ ...item }))
}

/**
 * 详情加载请求序号（缺陷 5.1 修复：弹窗重开与在途异步回调防护）
 * 「打开编辑 → 立即关闭重开新增」时慢响应会把旧单附件写回新增表单，
 * 每次打开自增序号，回调内比对，过期响应直接丢弃。
 */
let detailToken = 0

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    // 每次打开都自增序号：令上一轮在途详情响应立即过期
    detailToken += 1
    const token = detailToken
    attachs.value = []
    if (props.row?.takeId) {
      fillForm(props.row)
      void getTakeApi({ id: props.row.takeId })
        .then((detail) => {
          if (token !== detailToken) return
          attachs.value = Array.isArray(detail?.attach) ? detail.attach : []
        })
        .catch(() => {
          if (token !== detailToken) return
          attachs.value = []
        })
    } else {
      Object.assign(form, createTakeEditForm())
    }
  }
)

async function onSave() {
  const result = validateTakeForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }
  saving.value = true
  try {
    const payload = buildTakeSavePayload(form, attachs.value, props.conbookId)
    if (payload.takeId) {
      await modTakeApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addTakeApi(payload)
      ElMessage.success('保存成功！')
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
    :title="title"
    width="720px"
    :confirm-loading="saving"
    @confirm="onSave"
  >
    <el-form label-width="120px">
      <el-form-item label="付款账号" required>
        <el-input v-model="form.payAccount" />
      </el-form-item>
      <el-form-item label="付款金额(元)">
        <el-input v-model="form.payAmount" type="number" />
      </el-form-item>
      <el-form-item label="付款时间">
        <el-date-picker v-model="form.payDate" type="date" value-format="YYYY-MM-DD" clearable />
      </el-form-item>
      <el-form-item label="转款人" required>
        <el-input v-model="form.payPeople" />
      </el-form-item>
      <el-form-item label="收款单位" required>
        <el-input v-model="form.payee" />
      </el-form-item>
      <el-form-item label="付款委托书">
        <OaAttachmentUpload v-model="attachs" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="3" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
