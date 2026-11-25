<script setup lang="ts">
/**
 * 物资采购结算单登记/编辑弹窗
 * - LI-112①：单行/批量删除统一 POST /project/goosPur/delGoodsPur（视图层）；
 * - 核对表 B2/B3/B4：修复字段格式化与项目值覆盖缺陷；提交审核按「先保存再提交」实现，
 *   确认后 POST 裸 Long sqlId（修复 LI-116 B4）；
 * - T-0068 缺陷 1/2/5：明细增删改与详情加载非空子表后显式调用 applyGoodsPurTotals 重算，
 *   空子表保留列表行回填金额消除初始化竞态；编辑回填经 fillGoodsPurFormFromRow 全字段
 *   （补 register/registerName/total/totalNum）；详情异步加载带请求序号守卫防旧单串写。
 */
import { computed, reactive, ref, watch } from 'vue'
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
import { validateGoodsPurForm } from '../../composables/useProjectLedgerPure'
import {
  applyGoodsPurTotals,
  buildGoodsPurSavePayload,
  fillGoodsPurFormFromRow
} from '../../composables/ledgerFormPure'
import {
  fillLedgerRegisterDefaults,
  readSafeLedgerAuthStore,
  useLedgerItemList
} from '../../composables/useLedgerItemList'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  goodsPur?: GoodsPurItem | null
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
const form = reactive<GoodsPurFormModel>(createGoodsPurForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)
const attachs = ref<UploadedFileItem[]>([])

const {
  items: osList,
  itemDialogVisible,
  itemEditIndex,
  editingItem,
  resetItems,
  handleAddItem,
  handleEditItem,
  handleItemOk,
  handleDeleteItem
} = useLedgerItemList<GoodsPurDetailRow>((rows) => {
  applyGoodsPurTotals(form, rows)
})

/** 详情异步加载序号守卫：打开编辑后立即关闭重开新增时丢弃过期慢响应 */
let detailToken = 0

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    detailToken += 1
    Object.assign(form, createGoodsPurForm())
    resetItems()
    attachs.value = []
    const row = props.goodsPur
    if (row) {
      fillGoodsPurFormFromRow(form, row)
      const token = detailToken
      void getGoodsPurApi(form.seqId).then((res) => {
        if (token !== detailToken) return
        attachs.value = res.attach || []
        osList.value = res.osList || []
        if (osList.value.length > 0) applyGoodsPurTotals(form, osList.value)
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
  contractNo?: string
  signatory?: string
}) {
  form.contractId = row.contractId == null ? '' : String(row.contractId)
  form.contractNo = row.contractNo ?? ''
  form.partyB = row.signatory ?? ''
}

/** 保存并返回台账 seqId（供提交审核复用） */
async function saveRecord(): Promise<string> {
  const error = validateGoodsPurForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return ''
  }
  const payload = buildGoodsPurSavePayload(
    form,
    osList.value,
    attachs.value.map((item) => item.fileId)
  )
  if (form.seqId) {
    await modmodGoosPurApi(payload)
    return form.seqId
  }
  const newId = await addGoosPurApi(payload)
  form.seqId = newId == null ? '' : String(newId)
  return form.seqId
}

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
    // 未保存记录先保存再提交（LI-116 B4）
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
    @confirm="onSave"
    @cancel="visible = false"
  >
    <template #footer>
      <div v-if="!props.readonly" class="dialog-footer">
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="onSubmit">提交</el-button>
        <el-button type="primary" plain :loading="saving" @click="onSave">保存</el-button>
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
