<script setup lang="ts">
/**
 * 发票付款台账登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/InvoicePay.vue:6-413（表单态）、:775-915（主单模型）、
 *   :1081-1103（选项目/选合同回填）、:1150-1181（onEdit/onDetail 加载明细）、
 *   :1183-1400（发票明细增删改）、:1509-1565（保存）
 * - 汇总改纯函数：旧 :971-1001 四个带副作用 computed（模板经非标准事件绑定、永不触发），
 *   新仓在明细增删改与详情加载后经 calcInvoiceTotals 显式重算（核对表 B5）
 * - statementList（结算单）旧版入口不可达，仅保留详情加载与保存回传（核对表 B6）
 * T-0068 外部审查 [FAIL] 缺陷 1/2/5 整改：
 * - 缺陷 1：明细增删改后由隐式 watch 改为显式调用 applyInvoiceTotals 重算
 *   （旧 watch 未开 deep，push/splice 原地改数组不改变引用、汇总完全不重算；
 *   且打开编辑时先清空 invoiceList 再回填主表金额，watch 微任务冲刷会用空数组
 *   算出的 '0' 反向覆盖回填金额——历史无明细行但主表有金额的记录一编辑保存即清零）；
 *   空子表时保留列表行回填金额，彻底消除初始化竞态；
 * - 缺陷 2：编辑回填改经 fillInvoicePayFormFromRow 全字段（补 notTaxRate/finalAccount/register）；
 * - 缺陷 5：详情异步加载增加请求序号守卫，防慢响应把旧单明细写回新增表单。
 */
import { computed, reactive, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { ElMessage, ElMessageBox } from 'element-plus'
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
import {
  formatDateSafe,
  todayDateInput,
  validateInvoicePayForm
} from '../../composables/useProjectLedgerPure'
import {
  applyInvoiceTotals,
  buildInvoicePaySavePayload,
  fillInvoicePayFormFromRow
} from '../../composables/ledgerFormPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  invoice?: InvoicePayItem | null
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

const form = reactive<InvoicePayFormModel>(createInvoicePayForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)

/** 发票明细行（旧 invoiceList） */
const invoiceList = ref<InvoiceDetailRow[]>([])
/** 结算单明细行（旧 statementList，入口不可达，仅加载与回传） */
const statementList = ref<InvoiceStatementRow[]>([])
/** 表单附件（旧 attachs） */
const attachs = ref<UploadedFileItem[]>([])

/** 明细弹窗状态 */
const itemDialogVisible = ref(false)
const itemEditIndex = ref<number | null>(null)
const editingItem = ref<InvoiceDetailRow | null>(null)

/**
 * 详情异步加载序号守卫（缺陷 5）
 * 「打开编辑 → 立即关闭重开新增」时慢响应可能把旧单附件/明细写回新增表单，
 * 每次打开自增序号，.then 内比对不一致直接丢弃过期响应。
 */
let detailToken = 0

/** 打开时重置或回填（旧 onAddDeposit/onEdit/onDetail） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    detailToken += 1
    Object.assign(form, createInvoicePayForm())
    invoiceList.value = []
    statementList.value = []
    attachs.value = []
    // 全量重置子弹窗状态，防止上一条记录的子明细弹窗/勾选残留（铁律五）
    itemDialogVisible.value = false
    itemEditIndex.value = null
    editingItem.value = null
    const row = props.invoice
    if (row) {
      fillInvoicePayFormFromRow(form, row)
      // 旧 onEdit/onDetail：加载详情（attach/invoiceList/statementList）
      const token = detailToken
      void getInvoiceByIdApi(form.seqId).then((res) => {
        if (token !== detailToken) return
        // LedgerAttachFile[] 与 UploadedFileItem 结构兼容，无需强转
        attachs.value = res.attach || []
        invoiceList.value = res.invoiceList || []
        statementList.value = res.statementList || []
        // 明细非空才显式重算汇总；空明细保留列表行回填金额（缺陷 1 竞态修复）
        if (invoiceList.value.length > 0) applyInvoiceTotals(form, invoiceList.value)
      })
    } else {
      // 旧 onAddDeposit：台账登记人/登记日期默认值
      form.registerName = authStore?.userInfo?.userName ?? ''
      form.register = authStore?.userInfo?.userId == null ? '' : String(authStore.userInfo.userId)
      form.registerTime = todayDateInput()
    }
  }
)

/** 选项目回填（旧 onProjectOk） */
function onProjectPicked(row: { projectId?: string | number; projectName?: string }) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
}

/** 选合同回填（旧 onContractOk：7 字段） */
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

/** 明细新增（旧 onAddInvoiceForm） */
function handleAddItem() {
  itemEditIndex.value = null
  editingItem.value = null
  itemDialogVisible.value = true
}

/** 明细编辑（旧 onEditGoods） */
function handleEditItem(index: number) {
  itemEditIndex.value = index
  editingItem.value = invoiceList.value[index] ?? null
  itemDialogVisible.value = true
}

/** 明细弹窗确定（旧 onEditOk：editRow 就地更新或 push） */
function handleItemOk(row: InvoiceDetailRow) {
  if (itemEditIndex.value != null) {
    invoiceList.value.splice(itemEditIndex.value, 1, row)
  } else {
    invoiceList.value.push(row)
  }
  itemEditIndex.value = null
  // 缺陷 1：明细变更后显式重算汇总（旧隐式 watch 未开 deep，原地改数组不触发）
  applyInvoiceTotals(form, invoiceList.value)
}

/** 明细删除（旧 onDeleteGoods：确认后 splice） */
async function handleDeleteItem(index: number) {
  try {
    await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  invoiceList.value.splice(index, 1)
  // 缺陷 1：删除明细后同样显式重算汇总
  applyInvoiceTotals(form, invoiceList.value)
}

/** 保存（旧 onSave：validateForm → 日期时间戳 + 明细 + fileIds → seqId 分支） */
async function onSave() {
  const error = validateInvoicePayForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return
  }
  saving.value = true
  try {
    // 缺陷 1/2：载荷组装收敛至纯函数（表单值 + 三类日期时间戳 + 两类明细 + fileIds）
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
