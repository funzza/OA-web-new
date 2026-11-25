<script setup lang="ts">
/**
 * 设备租赁费结算单登记/编辑弹窗
 * - 核对表 B2/B3：修复旧字段格式化引用未声明变量与保存时覆盖表单项目值缺陷；
 * - LI-112④：旧提交逻辑残留 alert(sqlId) 调试语句，不迁移；
 * - 提交审核按「先保存再提交」实现，确认后 POST 裸 Long seqId；
 * - T-0068 缺陷 2/5：编辑回填经 fillEquipmentRentalFormFromRow 全字段（补 register/registerName）；
 *   详情异步加载带请求序号守卫，防慢响应把旧单附件/明细写回新增表单。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import LedgerProjectPickerDialog from '../LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '../LedgerContractPickerDialog.vue'
import {
  addEquirementRetalApi,
  getEquByIdApi,
  modEquirementRetalApi,
  submitEquipmentApi
} from '@/api/project/ledger'
import type { EquipmentDetailRow, EquipmentRentalItem } from '@/api/project/ledgerTypes'
import type { UploadedFileItem } from '@/api/file'
import { createEquipmentRentalForm, type EquipmentRentalFormModel } from '../../types'
import EquipmentItemDialog from './EquipmentItemDialog.vue'
import { validateEquipmentForm } from '../../composables/useProjectLedgerPure'
import {
  buildEquipmentRentalSavePayload,
  fillEquipmentRentalFormFromRow
} from '../../composables/ledgerFormPure'
import {
  fillLedgerRegisterDefaults,
  readSafeLedgerAuthStore,
  useLedgerItemList
} from '../../composables/useLedgerItemList'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行（为空表示新增） */
  equipment?: EquipmentRentalItem | null
  /** 只读态 */
  readonly?: boolean
  /** 路由带入的项目 ID，仅用于合同弹窗过滤 */
  initialProjectId?: string | number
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
const form = reactive<EquipmentRentalFormModel>(createEquipmentRentalForm())
const saving = ref(false)
const projectPickerVisible = ref(false)
const contractPickerVisible = ref(false)
const attachs = ref<UploadedFileItem[]>([])

const {
  items: mrList,
  itemDialogVisible,
  itemEditIndex,
  editingItem,
  resetItems,
  handleAddItem,
  handleEditItem,
  handleItemOk,
  handleDeleteItem
} = useLedgerItemList<EquipmentDetailRow>()

/** 详情异步加载序号守卫：打开编辑后立即关闭重开新增时丢弃过期慢响应 */
let detailToken = 0

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    detailToken += 1
    Object.assign(form, createEquipmentRentalForm())
    resetItems()
    attachs.value = []
    const row = props.equipment
    if (row) {
      fillEquipmentRentalFormFromRow(form, row)
      const token = detailToken
      void getEquByIdApi(form.seqId).then((res) => {
        if (token !== detailToken) return
        attachs.value = res.attach || []
        mrList.value = res.mrList || []
      })
    } else {
      fillLedgerRegisterDefaults(form, authStore)
    }
  }
)

function onProjectPicked(row: {
  projectId?: string | number
  projectName?: string
  contractor?: string
}) {
  form.projectId = row.projectId == null ? '' : String(row.projectId)
  form.projectName = row.projectName ?? ''
  form.contractor = row.contractor ?? ''
}

function onContractPicked(row: { contractId?: string | number; contractNo?: string }) {
  form.contractId = row.contractId == null ? '' : String(row.contractId)
  form.contractNo = row.contractNo ?? ''
}

/** 保存并返回台账 seqId（供提交审核复用） */
async function saveRecord(): Promise<string> {
  const error = validateEquipmentForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 2000 })
    return ''
  }
  const payload = buildEquipmentRentalSavePayload(
    form,
    mrList.value,
    attachs.value.map((item) => item.fileId)
  )
  if (form.seqId) {
    await modEquirementRetalApi(payload)
    return form.seqId
  }
  const newId = await addEquirementRetalApi(payload)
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
  const error = validateEquipmentForm(form)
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
    const seqId = form.seqId || (await saveRecord())
    if (!seqId) return
    await submitEquipmentApi(seqId)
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
    :title="form.seqId ? '设备租赁费结算单修改' : '设备租赁费结算单'"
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

    <el-form label-width="140px" class="equipment-rental-form" :disabled="props.readonly">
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
          <el-form-item label="承租方名称：">
            <el-input v-model="form.tenantryName" placeholder="" />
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
          <el-form-item label="出租方名称：">
            <el-input v-model="form.lessorName" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="发票号码：">
            <el-input v-model="form.invoiceNo" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <div class="sub-title">
            <span class="sub-title__text">设备信息</span>
            <el-button v-if="!props.readonly" link type="primary" @click="handleAddItem">
              新增
            </el-button>
          </div>
          <el-table :data="mrList" border size="small" class="equipment-item-table">
            <el-table-column type="index" label="序号" width="50" align="center" />
            <el-table-column
              prop="equipmentNo"
              label="设备内管号"
              min-width="110"
              show-overflow-tooltip
            />
            <el-table-column
              prop="cEquipmentName"
              label="设备名称"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column
              prop="specifications"
              label="规格型号"
              min-width="100"
              show-overflow-tooltip
            />
            <el-table-column prop="contractAccount" label="合同金额" min-width="90" />
            <el-table-column prop="startTime" label="本次结算时间起" min-width="120" />
            <el-table-column prop="endTime" label="本次结算时间止" min-width="120" />
            <el-table-column prop="num" label="租赁方式数量" min-width="100" />
            <el-table-column prop="fee" label="动力燃油费扣款（元）" min-width="130" />
            <el-table-column prop="charge" label="其他扣款" min-width="90" />
            <el-table-column prop="account" label="本期结算金额(元)" min-width="120" />
            <el-table-column prop="remark" label="备注" min-width="100" show-overflow-tooltip />
            <el-table-column v-if="!props.readonly" label="操作" width="110" align="center">
              <template #default="{ $index }">
                <el-button link type="primary" @click="handleEditItem($index)">修改</el-button>
                <el-button link type="danger" @click="handleDeleteItem($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-col>
        <el-col :span="12">
          <el-form-item label="本期结算金额：">
            <el-input v-model="form.currentSettlementAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开累结算金额：">
            <el-input v-model="form.accruedSettlementAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截止本次结算已付金额：">
            <el-input v-model="form.bySettlementAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="截止本次结算欠付金额：">
            <el-input v-model="form.byOweAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="截止本次结算发票到位金额：">
            <el-input v-model="form.byInvoiceAmount" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="本期结算扣款事由明细：">
            <el-input v-model="form.detail" type="textarea" :rows="5" placeholder="" />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="本期设备租赁费结算附件：">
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
      :project-id="form.projectId || props.initialProjectId"
      :contract-id="form.contractId"
      @ok="onContractPicked"
    />
    <EquipmentItemDialog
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

.equipment-item-table {
  width: 100%;
  margin-bottom: 12px;
}
</style>
