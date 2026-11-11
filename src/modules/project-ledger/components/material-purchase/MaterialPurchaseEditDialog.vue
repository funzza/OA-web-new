<script setup lang="ts">
/**
 * 物资采购结算单登记/编辑弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/MaterialPurchase.vue:7-197（表单态）、:500-602（主单模型）、
 *   :1010-1036（onEdit 加载 attach/osList 并重算本月合计）、:1174-1224（保存）、
 *   :1226-1241（提交审核）
 * 落实与修复（核对表第九节）：
 * - LI-112①：单行/批量删除统一 POST /project/goosPur/delGoodsPur（视图层，旧 :1091 批量 404）；
 * - B2：旧 formatField（:1152-1171）引用未声明变量致一输入即报错，新仓按正确意图实现；
 * - B3：旧 onSave（:1203-1204）用空实例属性覆盖表单项目值，新仓直接用表单值；
 * - B4：旧提交审核因 if(this.onSave()) 恒为 undefined 而永不执行，新仓按「先保存再提交」实现；
 * - 汇总改纯函数：旧 :726-741 带副作用 computed，新仓经 calcGoodsPurTotals 显式重算。
 */
import { computed, reactive, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '../LedgerContractPickerDialog.vue'
import {
  addGoosPurApi,
  getGoodsPurApi,
  modmodGoosPurApi,
  submitGoodsPurApi
} from '@/api/project/ledger'
import type { GoodsPurDetailRow, GoodsPurItem } from '@/api/project/ledgerTypes'
import type { UploadedFileItem } from '@/api/file'
import { createGoodsPurForm, type GoodsPurFormModel } from '../../types'
import MaterialItemDialog from './MaterialItemDialog.vue'
import {
  calcGoodsPurTotals,
  formatDateSafe,
  toLegacyTimestamp,
  todayDateInput,
  validateGoodsPurForm
} from '../../composables/useProjectLedgerPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  goodsPur?: GoodsPurItem | null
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

const form = reactive<GoodsPurFormModel>(createGoodsPurForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)

/** 物资采购明细行（旧 osList） */
const osList = ref<GoodsPurDetailRow[]>([])
/** 表单附件（旧 attachs） */
const attachs = ref<UploadedFileItem[]>([])

/** 明细弹窗状态 */
const itemDialogVisible = ref(false)
const itemEditIndex = ref<number | null>(null)
const editingItem = ref<GoodsPurDetailRow | null>(null)

/** 明细变化后重算合计（替代旧带副作用 computed dealAccount） */
watch(osList, (rows) => {
  const totals = calcGoodsPurTotals(rows)
  form.totalSupplyMoney = String(totals.totalSupplyMoney)
  form.monthSupplyMoney = String(totals.monthSupplyMoney)
})

/** 打开时重置或回填（旧 onAdd/onEdit/onDetail） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createGoodsPurForm())
    osList.value = []
    attachs.value = []
    const row = props.goodsPur
    if (row) {
      form.seqId = row.seqId == null ? '' : String(row.seqId)
      form.projectId = row.projectId == null ? '' : String(row.projectId)
      form.projectName = row.projectName ?? ''
      form.partyA = row.partyA ?? ''
      form.contractId = row.contractId == null ? '' : String(row.contractId)
      form.contractNo = row.contractNo ?? ''
      form.partyB = row.partyB ?? ''
      form.invoiceNo = row.invoiceNo ?? ''
      form.deductions = row.deductions == null ? '' : String(row.deductions)
      form.monthSupplyMoney = row.monthSupplyMoney == null ? '' : String(row.monthSupplyMoney)
      form.totalSupplyMoney = row.totalSupplyMoney == null ? '' : String(row.totalSupplyMoney)
      form.overMoney = row.overMoney == null ? '' : String(row.overMoney)
      form.oweMoney = row.oweMoney == null ? '' : String(row.oweMoney)
      form.invoiceMoney = row.invoiceMoney == null ? '' : String(row.invoiceMoney)
      form.remark = row.remark ?? ''
      form.registerTime = row.registerTime ? formatDateSafe(row.registerTime) : ''
      // 旧 onEdit/onDetail：加载详情（attach/osList）
      void getGoodsPurApi(form.seqId).then((res) => {
        attachs.value = (res.attach || []) as UploadedFileItem[]
        osList.value = res.osList || []
      })
    } else {
      // 旧 onAdd：台账登记人/登记日期默认值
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

/** 选合同回填（旧 onContractOk：contractNo/contractId/partyB=signatory） */
function onContractPicked(row: {
  contractId?: string | number
  contractNo?: string
  signatory?: string
}) {
  form.contractId = row.contractId == null ? '' : String(row.contractId)
  form.contractNo = row.contractNo ?? ''
  form.partyB = row.signatory ?? ''
}

/** 明细新增（旧 onAddGoods） */
function handleAddItem() {
  itemEditIndex.value = null
  editingItem.value = null
  itemDialogVisible.value = true
}

/** 明细编辑（旧 onEditGoods） */
function handleEditItem(index: number) {
  itemEditIndex.value = index
  editingItem.value = osList.value[index] ?? null
  itemDialogVisible.value = true
}

/** 明细弹窗确定（旧 onEditOk：editRow 就地更新或 push） */
function handleItemOk(row: GoodsPurDetailRow) {
  if (itemEditIndex.value != null) {
    osList.value.splice(itemEditIndex.value, 1, row)
  } else {
    osList.value.push(row)
  }
  itemEditIndex.value = null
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
  osList.value.splice(index, 1)
}

/** 组装保存体（旧 onSave：osList + 表单值 + registerTime 时间戳 + fileIds） */
function buildPayload() {
  return {
    ...form,
    registerTime: toLegacyTimestamp(form.registerTime),
    osList: osList.value,
    fileIds: attachs.value.map((item) => item.fileId)
  }
}

/** 保存并返回台账 seqId（供提交审核复用） */
async function saveRecord(): Promise<string> {
  const error = validateGoodsPurForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return ''
  }
  const payload = buildPayload()
  if (form.seqId) {
    await modmodGoosPurApi(payload)
    return form.seqId
  }
  const newId = await addGoosPurApi(payload)
  form.seqId = newId == null ? '' : String(newId)
  return form.seqId
}

/** 保存（旧 onSave） */
async function onSave() {
  const isNew = !form.seqId
  saving.value = true
  try {
    const seqId = await saveRecord()
    if (!seqId) return
    ElMessage.success({ message: isNew ? '保存成功！' : '修改成功！', duration: 800 })
    visible.value = false
    emit('saved')
  } finally {
    saving.value = false
  }
}

/** 提交审核（旧 controllerSubmit：确认后 POST 裸 Long sqlId） */
async function onSubmit() {
  const error = validateGoodsPurForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return
  }
  try {
    await ElMessageBox.confirm('确定提交数据吗，提交数据后将无法修改数据！', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  saving.value = true
  try {
    // 未保存记录先保存再提交（修复旧 if(this.onSave()) 恒不执行缺陷，核对表 B4）
    const seqId = form.seqId || (await saveRecord())
    if (!seqId) return
    await submitGoodsPurApi(seqId)
    ElMessage.success({ message: '提交成功！', duration: 800 })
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
    :title="form.seqId ? '物资采购结算单修改' : '物资采购结算单'"
    width="860px"
    :confirm-loading="saving"
    :show-confirm="!props.readonly"
    :confirm-text="props.readonly ? '关闭' : '保存'"
    :show-cancel="!props.readonly"
    :append-to-body="false"
    @confirm="onSave"
    @cancel="visible = false"
  >
    <template #footer>
      <div v-if="!props.readonly" class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="onSubmit">提交</el-button>
        <el-button type="success" :loading="saving" @click="onSave">保存</el-button>
      </div>
      <div v-else class="dialog-footer">
        <el-button @click="visible = false">关闭</el-button>
      </div>
    </template>

    <el-form label-width="150px" class="goods-pur-form" :disabled="props.readonly">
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
          <el-form-item label="甲方：">
            <el-input v-model="form.partyA" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="合同编号：">
            <el-input
              v-model="form.contractNo"
              placeholder="点击选择合同"
              readonly
              @click="contractPickerVisible = true"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="乙方：">
            <el-input v-model="form.partyB" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="发票号码：">
            <el-input v-model="form.invoiceNo" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <div class="sub-title">
            <span class="sub-title__text">采购信息：</span>
            <el-button v-if="!props.readonly" link type="primary" @click="handleAddItem">
              添加
            </el-button>
          </div>
          <el-table :data="osList" border size="small" class="goods-item-table">
            <el-table-column type="index" label="序号" width="50" align="center" />
            <el-table-column
              prop="cGoodsName"
              label="物资名称"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column prop="setPeriod" label="结算周期" min-width="90" />
            <el-table-column
              prop="specifications"
              label="规格型号"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column prop="measuringUnitName" label="计量单位" min-width="90" />
            <el-table-column prop="supNum" label="供货数量" min-width="90" />
            <el-table-column prop="price" label="结算单价" min-width="90" />
            <el-table-column prop="account" label="结算金额" min-width="90" />
            <el-table-column v-if="!props.readonly" label="操作" width="110" align="center">
              <template #default="{ $index }">
                <el-button link type="primary" @click="handleEditItem($index)">修改</el-button>
                <el-button link type="danger" @click="handleDeleteItem($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
        <el-col :span="12">
          <el-form-item label="扣款：">
            <el-input v-model="form.deductions" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="本月供应合计金额：">
            <el-input v-model="form.monthSupplyMoney" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="累计供应合计金额：">
            <el-input v-model="form.totalSupplyMoney" readonly />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截止本次结算已付金额：">
            <el-input v-model="form.overMoney" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截止本次结算欠付金额：">
            <el-input v-model="form.oweMoney" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截止本次结算发票到位金额：">
            <el-input v-model="form.invoiceMoney" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="结算依据（结算周期、合同单价构成、计量方法等）：">
            <el-input v-model="form.remark" type="textarea" :rows="5" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="附件：">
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
    <MaterialItemDialog
      v-model="itemDialogVisible"
      :edit-index="itemEditIndex"
      :item="editingItem"
      @ok="handleItemOk"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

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

.goods-item-table {
  width: 100%;
  margin-bottom: 12px;
}
</style>
