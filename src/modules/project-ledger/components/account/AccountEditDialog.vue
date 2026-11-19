<script setup lang="ts">
/**
 * 项目资金台账登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Account.vue:6-298（表单态）、:568-685（表单模型）、
 *   :950-965（选项目回填 + getBaseAccount 联动）、:968-1019（附件）、
 *   :1088-1133（保存）、:724-774（万元五位数提示 watch）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import {
  getAccountAttachsApi,
  getBaseAccountApi,
  saveAccountApi,
  updateAccountApi
} from '@/api/project/ledger'
import type { AccountItem } from '@/api/project/ledgerTypes'
import type { UploadedFileItem } from '@/api/file'
import { createAccountForm, type AccountFormModel } from '../../types'
import {
  formatDateSafe,
  shouldWarnAmountDigits,
  toLegacyTimestamp,
  validateAccountForm
} from '../../composables/useProjectLedgerPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  account?: AccountItem | null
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

const form = reactive<AccountFormModel>(createAccountForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
/** 表单附件（旧 attachs，编辑时经 getAccountAttachs 加载） */
const attachs = ref<UploadedFileItem[]>([])

/**
 * 附件异步加载序号守卫（AGENTS.md 铁律五 / T-0068 缺陷 5）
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
    Object.assign(form, createAccountForm())
    attachs.value = []
    const row = props.account
    if (row) {
      form.seqId = row.seqId == null ? '' : String(row.seqId)
      form.projectId = row.projectId == null ? '' : String(row.projectId)
      form.projectName = row.projectName ?? ''
      form.contractor = row.contractor ?? ''
      // T-0068：旧 Account.vue:864-872 onEdit 直接赋 row.regDate 未截断，
      // 原 String(row.regDate).slice(0, 10) 为新仓自加行为且对毫秒时间戳语义隐式；
      // 改用 formatDateSafe 统一输出 yyyy-MM-dd（对齐 el-date-picker value-format
      // 与其余台账弹窗回填口径），空值/不可解析值安全返回空串
      form.regDate = row.regDate ? formatDateSafe(row.regDate) : ''
      form.currOwnerMeasure = row.currOwnerMeasure == null ? '' : String(row.currOwnerMeasure)
      form.totalOwnerMeasure = row.totalOwnerMeasure == null ? '' : String(row.totalOwnerMeasure)
      form.currOwnerPay = row.currOwnerPay == null ? '' : String(row.currOwnerPay)
      form.totalOwnerPay = row.totalOwnerPay == null ? '' : String(row.totalOwnerPay)
      form.receivableManageFee =
        row.receivableManageFee == null ? '' : String(row.receivableManageFee)
      form.finalManageFee = row.finalManageFee == null ? '' : String(row.finalManageFee)
      form.totalManageFee = row.totalManageFee == null ? '' : String(row.totalManageFee)
      form.parentFee = row.parentFee == null ? '' : String(row.parentFee)
      form.collectPayroll = row.collectPayroll == null ? '' : String(row.collectPayroll)
      form.externalFee = row.externalFee == null ? '' : String(row.externalFee)
      form.otherFee = row.otherFee == null ? '' : String(row.otherFee)
      form.approvalAmount = row.approvalAmount == null ? '' : String(row.approvalAmount)
      form.remark = row.remark ?? ''
      // 旧 onEdit：加载台账附件
      if (form.seqId) {
        const token = detailToken
        void getAccountAttachsApi(form.seqId).then((res) => {
          // 过期响应直接丢弃（打开编辑后立即关闭重开新增的竞态防护）
          if (token !== detailToken) return
          // getAccountAttachsApi 返回 LedgerAttachFile[]，与 UploadedFileItem 结构兼容，
          // 无需强转；res || [] 兜住 Jackson2Object 全局 null -> "" 的空响应
          attachs.value = res || []
        })
      }
    }
  }
)

/** 选项目回填并拉取基础资金汇总（旧 onProjectOk：contractor + getBaseAccount 三项累计） */
async function onProjectPicked(row: {
  projectId?: string | number
  projectName?: string
  contractor?: string
}) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
  form.contractor = row.contractor ?? ''
  try {
    const res = await getBaseAccountApi(form.projectId)
    if (res) {
      form.totalOwnerMeasure = res.totalOwnerMeasure == null ? '' : String(res.totalOwnerMeasure)
      form.totalOwnerPay = res.totalOwnerPay == null ? '' : String(res.totalOwnerPay)
      form.totalManageFee = res.totalManageFee == null ? '' : String(res.totalManageFee)
    }
  } catch {
    // 接口容错：汇总拉取失败不阻塞表单填写
  }
}

/** 万元五位数提示（旧 Account.vue:724-774 watch 六字段） */
const WATCH_AMOUNT_KEYS = [
  'receivableManageFee',
  'finalManageFee',
  'totalManageFee',
  'parentFee',
  'collectPayroll',
  'externalFee'
] as const

WATCH_AMOUNT_KEYS.forEach((key) => {
  watch(
    () => form[key],
    (val) => {
      if (shouldWarnAmountDigits(val)) {
        void ElMessageBox.alert('金额单位为万元，您确定输入金额正确吗？', '提示', {
          confirmButtonText: '我知道了',
          type: 'warning'
        })
      }
    }
  )
})

/** 保存（旧 onSave：validateForm → regDate 时间戳 + fileIds → seqId 分支） */
async function onSave() {
  const error = validateAccountForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 6000 })
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form,
      regDate: toLegacyTimestamp(form.regDate),
      fileIds: attachs.value.map((item) => item.fileId)
    }
    if (form.seqId) {
      await updateAccountApi(payload)
      ElMessage.success({ message: '修改成功！', duration: 1500 })
    } else {
      await saveAccountApi(payload)
      ElMessage.success({ message: '保存成功！', duration: 1500 })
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
    :title="form.seqId ? '项目资金台账修改' : '项目资金台账登记'"
    width="760px"
    :confirm-loading="saving"
    :show-confirm="!props.readonly"
    :confirm-text="props.readonly ? '关闭' : '确定'"
    :show-cancel="!props.readonly"
    @confirm="onSave"
    @cancel="visible = false"
  >
    <el-form label-width="150px" class="account-form" :disabled="props.readonly">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-form-item label="项目名称：" required>
            <el-input
              v-model="form.projectName"
              placeholder="点击选择项目"
              readonly
              @click="projectPickerVisible = true"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="项目承包人：">
            <el-input v-model="form.contractor" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="到款日期：">
            <el-date-picker
              v-model="form.regDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择到款日期"
              class="form-date"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="业主本次计量：">
            <el-input v-model="form.currOwnerMeasure" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="业主累计计量：">
            <el-input v-model="form.totalOwnerMeasure" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="业主本次支付：">
            <el-input v-model="form.currOwnerPay" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="业主累计支付：">
            <el-input v-model="form.totalOwnerPay" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="应收管理费(万元)：">
            <el-input v-model="form.receivableManageFee" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="实收管理费(万元)：">
            <el-input v-model="form.finalManageFee" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="累计实收管理费(万元)：">
            <el-input v-model="form.totalManageFee" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="收取母体资质费(万元)：">
            <el-input v-model="form.parentFee" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="收取派驻人工资(万元)：">
            <el-input v-model="form.collectPayroll" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="收取外经证费用(万元)：">
            <el-input v-model="form.externalFee" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="其他费用：">
            <el-input v-model="form.otherFee" placeholder="" maxlength="50" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="公司审批后支付金额：">
            <el-input v-model="form.approvalAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注：">
            <el-input v-model="form.remark" type="textarea" :rows="5" placeholder="" />
          </el-form-item>
        </el-col>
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
  </OaDialog>
</template>

<style scoped lang="scss">
.form-date {
  width: 100%;
}
</style>
