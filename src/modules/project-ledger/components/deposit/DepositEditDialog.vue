<script setup lang="ts">
/**
 * 项目保证金登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Deposit.vue:6-76（表单态）、:222-291（表单模型）、
 *   :547-578（保存分支）、:397-399（保证金类型字典）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import { saveDepositApi, updateDepositApi } from '@/api/project/ledger'
import type { DepositItem } from '@/api/project/ledgerTypes'
import { createDepositForm, type DepositFormModel } from '../../types'
import { LEDGER_DICT_KEY } from '../../constants'
import { validateDepositForm } from '../../composables/useProjectLedgerPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  deposit?: DepositItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive<DepositFormModel>(createDepositForm())
const saving = ref(false)
const projectPickerVisible = ref(false)

/** 打开时重置或回填（旧 onAddDeposit/onEdit） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createDepositForm())
    const row = props.deposit
    if (row) {
      form.seqId = row.seqId == null ? '' : String(row.seqId)
      form.projectId = row.projectId == null ? '' : String(row.projectId)
      form.projectName = row.projectName ?? ''
      form.depositType = row.depositType == null ? '' : String(row.depositType)
      form.subOwnerDeposit = row.subOwnerDeposit == null ? '' : String(row.subOwnerDeposit)
      form.returnOwnerDeposit = row.returnOwnerDeposit == null ? '' : String(row.returnOwnerDeposit)
      form.approvalAmount = row.approvalAmount == null ? '' : String(row.approvalAmount)
      form.guaranteeAmount = row.guaranteeAmount == null ? '' : String(row.guaranteeAmount)
      form.collectDeposit = row.collectDeposit == null ? '' : String(row.collectDeposit)
      form.returnBankAmount = row.returnBankAmount == null ? '' : String(row.returnBankAmount)
      form.remark = row.remark ?? ''
    }
  }
)

/** 选项目回填（旧 onProjectOk） */
function onProjectPicked(row: { projectId?: string | number; projectName?: string }) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
}

/** 保存（旧 onSave：validateForm → 组装 formInfo → seqId 分支） */
async function onSave() {
  const error = validateDepositForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 3000 })
    return
  }
  saving.value = true
  try {
    const payload = { ...form }
    if (form.seqId) {
      await updateDepositApi(payload)
      ElMessage.success({ message: '修改成功！', duration: 1500 })
    } else {
      await saveDepositApi(payload)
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
    :title="form.seqId ? '项目保证金修改' : '项目保证金登记'"
    width="680px"
    :confirm-loading="saving"
    @confirm="onSave"
    @cancel="visible = false"
  >
    <el-form label-width="150px" class="deposit-form">
      <el-row :gutter="12">
        <el-col :span="24">
          <el-form-item label="项目名称：" required>
            <el-input
              v-model="form.projectName"
              placeholder="点击选择项目"
              readonly
              @click="projectPickerVisible = true"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="保证金类型：" required>
            <OaDictSelect
              v-model="form.depositType"
              source="custom"
              :key-code="LEDGER_DICT_KEY.depositType"
              placeholder="请选择"
              class="form-input"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="提交业主保证金(万元)：" required>
            <el-input v-model="form.subOwnerDeposit" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="业主归还保证金(万元)：" required>
            <el-input v-model="form.returnOwnerDeposit" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="公司审批支付金额(万元)：" required>
            <el-input v-model="form.approvalAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="提供保涵金额(万元)：" required>
            <el-input v-model="form.guaranteeAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="收取保证金(万元)：" required>
            <el-input v-model="form.collectDeposit" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="保函归还银行退回金额(万元)：" required>
            <el-input v-model="form.returnBankAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注：">
            <el-input v-model="form.remark" type="textarea" :rows="5" placeholder="" />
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
.form-input {
  width: 100%;
}
</style>
