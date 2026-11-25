<script setup lang="ts">
/**
 * 发票付款台账登记/编辑弹窗
 * - 汇总改纯函数：明细增删改与详情加载非空子表后经 applyInvoiceTotals 显式重算（核对表 B5）
 * - statementList（结算单）旧版入口不可达，仅保留详情加载与保存回传（核对表 B6）
 * - T-0068 缺陷 1/2/5：显式重算消除初始化竞态（空子表保留列表行回填金额）；编辑回填经
 *   fillInvoicePayFormFromRow 全字段（补 notTaxRate/finalAccount/register 及 10 个遗留列）；
 *   详情异步加载带请求序号守卫，防慢响应把旧单附件/明细写回新增表单。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '../LedgerContractPickerDialog.vue'
import { getInvoiceByIdApi, modInvoiceApi, saveInvoiceApi } from '@/api/project/ledger'
import type {
  InvoiceDetailRow,
  InvoicePayItem,
  InvoiceStatementRow
} from '@/api/project/ledgerTypes'
import type { UploadedFileItem } from '@/api/file'
import { createInvoicePayForm, type InvoicePayFormModel } from '../../types'
import InvoiceItemDialog from './InvoiceItemDialog.vue'
import { formatDateSafe, validateInvoicePayForm } from '../../composables/useProjectLedgerPure'
import {
  applyInvoiceTotals,
  buildInvoicePaySavePayload,
  fillInvoicePayFormFromRow
} from '../../composables/ledgerFormPure'
import {
  fillLedgerRegisterDefaults,
  readSafeLedgerAuthStore,
  useLedgerItemList
} from '../../composables/useLedgerItemList'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  invoice?: InvoicePayItem | null
  /** 只读态 */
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

const authStore = readSafeLedgerAuthStore()
const form = reactive<InvoicePayFormModel>(createInvoicePayForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)
const statementList = ref<InvoiceStatementRow[]>([])
const attachs = ref<UploadedFileItem[]>([])

const {
  items: invoiceList,
  itemDialogVisible,
  itemEditIndex,
  editingItem,
  resetItems,
  handleAddItem,
  handleEditItem,
  handleItemOk,
  handleDeleteItem
} = useLedgerItemList<InvoiceDetailRow>((rows) => {
  applyInvoiceTotals(form, rows)
})

/** 详情异步加载序号守卫：打开编辑后立即关闭重开新增时丢弃过期慢响应 */
let detailToken = 0

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    detailToken += 1
    Object.assign(form, createInvoicePayForm())
    resetItems()
    statementList.value = []
    attachs.value = []
    const row = props.invoice
    if (row) {
      fillInvoicePayFormFromRow(form, row)
      const token = detailToken
      void getInvoiceByIdApi(form.seqId).then((res) => {
        if (token !== detailToken) return
        attachs.value = res.attach || []
        invoiceList.value = res.invoiceList || []
        statementList.value = res.statementList || []
        if (invoiceList.value.length > 0) applyInvoiceTotals(form, invoiceList.value)
      })
    } else {
      fillLedgerRegisterDefaults(form, authStore)
    }
  }
)

function onProjectPicked(row: { projectId?: string | number; projectName?: string }) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
}

function onContractPicked(row: {
  contractId?: string | number
  contractName?: string
  contractNo?: string
  contractDate?: string | number
  signatory?: string
  contractPrice?: string | number
  contractAppoint?: string
}) {
  form.contractId = row.contractId == null ? '' : String(row.contractId)
  form.contractName = row.contractName ?? ''
  form.contractNo = row.contractNo ?? ''
  form.contractDate = row.contractDate ? formatDateSafe(row.contractDate) : ''
  form.signatory = row.signatory ?? ''
  form.contractPrice = row.contractPrice == null ? '' : String(row.contractPrice)
  form.contractAppoint = row.contractAppoint ?? ''
}

async function onSave() {
  const error = validateInvoicePayForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return
  }
  saving.value = true
  try {
    const payload = buildInvoicePaySavePayload(
      form,
      invoiceList.value,
      statementList.value,
      attachs.value.map((item) => item.fileId)
    )
    if (form.seqId) {
      await modInvoiceApi(payload)
      ElMessage.success({ message: '修改成功！', duration: 800 })
    } else {
      await saveInvoiceApi(payload)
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
    :title="form.seqId ? '财务发票台账修改' : '财务发票台账'"
    width="980px"
    :confirm-loading="saving"
    :show-confirm="!props.readonly"
    :confirm-text="props.readonly ? '关闭' : '确定'"
    :show-cancel="!props.readonly"
    @confirm="onSave"
    @cancel="visible = false"
  >
    <el-form label-width="130px" class="invoice-pay-form" :disabled="props.readonly">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-form-item label="台账登记人：">
            <el-input v-model="form.registerName" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="登记日期：">
            <el-input v-model="form.registerTime" readonly />
          </el-form-item>
        </el-col>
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
        <el-col :span="12">
          <el-form-item label="应税服务（商品）名称：" required>
            <el-input v-model="form.taxShopName" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="合同名称：">
            <el-input
              v-model="form.contractName"
              placeholder="点击选择合同"
              readonly
              @click="contractPickerVisible = true"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="签约方：">
            <el-input v-model="form.signatory" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="签订时间：">
            <el-input v-model="form.contractDate" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="合同编号：">
            <el-input v-model="form.contractNo" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="结算方式：">
            <el-input v-model="form.contractAppoint" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="合同暂估价款（元）：">
            <el-input v-model="form.contractPrice" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="税率：">
            <el-input v-model="form.taxRate" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="不含税金额：">
            <el-input v-model="form.notTaxRate" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="付款日期：">
            <el-date-picker
              v-model="form.payDate"
              type="month"
              value-format="YYYY-MM"
              placeholder="请选择付款日期"
              class="form-date"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <div class="sub-title">
            <span class="sub-title__text">发票开具情况</span>
            <el-button v-if="!props.readonly" link type="primary" @click="handleAddItem">
              新增
            </el-button>
          </div>
          <el-table :data="invoiceList" border size="small" class="invoice-item-table">
            <el-table-column type="index" label="序号" width="50" align="center" />
            <el-table-column
              prop="invoiceTypeName"
              label="发票种类"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column
              prop="invoiceNo"
              label="发票号码"
              min-width="110"
              show-overflow-tooltip
            />
            <el-table-column prop="currInvoiceAccount" label="本次发票金额" min-width="110" />
            <el-table-column prop="currTaxExclusive" label="本次不含税金额" min-width="120" />
            <el-table-column prop="taxes" label="税金" min-width="80" />
            <el-table-column prop="makInoiveMon" label="开票月份" min-width="90" />
            <el-table-column prop="monPayMoney" label="本次付款金额" min-width="110" />
            <el-table-column prop="currPayMon" label="本次付款月份" min-width="110" />
            <el-table-column
              prop="specificationName"
              label="发票内容"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column prop="unit" label="单位" min-width="60" />
            <el-table-column prop="num" label="数量" min-width="60" />
            <el-table-column prop="bank" label="付款银行" min-width="100" show-overflow-tooltip />
            <el-table-column prop="finalAccount" label="结算单金额" min-width="100" />
            <el-table-column v-if="!props.readonly" label="操作" width="110" align="center">
              <template #default="{ $index }">
                <el-button link type="primary" @click="handleEditItem($index)">修改</el-button>
                <el-button link type="danger" @click="handleDeleteItem($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
        <el-col :span="12">
          <el-form-item label="发票金额：">
            <el-input v-model="form.invoiceAccount" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="付款金额：">
            <el-input v-model="form.payMoney" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="结算单金额：">
            <el-input v-model="form.finalAccount" readonly />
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
    <LedgerContractPickerDialog
      v-model="contractPickerVisible"
      :project-id="form.projectId"
      :contract-id="form.contractId"
      @ok="onContractPicked"
    />
    <InvoiceItemDialog
      v-model="itemDialogVisible"
      :edit-index="itemEditIndex"
      :item="editingItem"
      @ok="handleItemOk"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.sub-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  &__text {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--blue);
  }
}

.form-date {
  width: 100%;
}

.invoice-item-table {
  width: 100%;
  margin-bottom: 12px;
}
</style>
