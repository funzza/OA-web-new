<script setup lang="ts">
/**
 * 设备租赁明细行弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/EquipmentRental.vue:180-242（弹窗结构）、:489-538（明细模型）、
 *   :717-782（onAddEquirement/onEditOk：字典反查 cEquipmentName、日期格式化）
 * 旧明细弹窗无任何校验规则（equirementForm 各字段均无 rules），新仓保持一致；
 * 旧页无任何金额自动计算（watch 为空对象），明细金额手工录入（核对表第九节 A6）。
 */
import { computed, reactive, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import type { EquipmentDetailRow } from '@/api/project/ledgerTypes'
import { createEquipmentItemForm, type EquipmentItemFormModel } from '../../types'
import { LEDGER_DICT_KEY } from '../../constants'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行索引（为空表示新增，旧 editRow） */
  editIndex?: number | null
  /** 编辑行数据 */
  item?: EquipmentDetailRow | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: EquipmentDetailRow): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive<EquipmentItemFormModel>(createEquipmentItemForm())

/** 打开时重置或回填（旧 onAddEquirement/onEditEqu） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createEquipmentItemForm())
    const row = props.item
    if (row && props.editIndex != null) {
      form.equipmentNo = row.equipmentNo ?? ''
      form.equipmentName = row.equipmentName == null ? '' : String(row.equipmentName)
      form.cEquipmentName = row.cEquipmentName ?? ''
      form.specifications = row.specifications ?? ''
      form.contractAccount = row.contractAccount == null ? '' : String(row.contractAccount)
      form.startTime = row.startTime ? String(row.startTime).slice(0, 10) : ''
      form.endTime = row.endTime ? String(row.endTime).slice(0, 10) : ''
      form.num = row.num == null ? '' : String(row.num)
      form.fee = row.fee == null ? '' : String(row.fee)
      form.charge = row.charge == null ? '' : String(row.charge)
      form.account = row.account == null ? '' : String(row.account)
      form.remark = row.remark ?? ''
    }
  }
)

/** 字典反查名称回显（旧 onEditOk：equipmentName 反查 valueName → cEquipmentName） */
function onEquipmentChange(value: string | number | null, item?: { valueName?: string }) {
  form.equipmentName = value == null ? '' : String(value)
  form.cEquipmentName = item?.valueName ?? ''
}

function onConfirm() {
  const row: EquipmentDetailRow = {
    ...form,
    cEquipmentName: form.cEquipmentName || form.equipmentName
  }
  emit('ok', row)
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="新增设备管理信息"
    width="620px"
    @confirm="onConfirm"
    @cancel="visible = false"
  >
    <el-form label-width="140px" class="equipment-item-form">
      <el-form-item label="设备内管号：">
        <el-input v-model="form.equipmentNo" placeholder="" />
      </el-form-item>
      <el-form-item label="设备名称：">
        <OaDictSelect
          v-model="form.equipmentName"
          source="custom"
          :key-code="LEDGER_DICT_KEY.equipment"
          placeholder="请选择设备名称"
          class="form-input"
          @change="onEquipmentChange"
        />
      </el-form-item>
      <el-form-item label="规格型号：">
        <el-input v-model="form.specifications" placeholder="" />
      </el-form-item>
      <el-form-item label="合同金额：">
        <el-input v-model="form.contractAccount" placeholder="" />
      </el-form-item>
      <el-form-item label="本次结算时间起：">
        <el-date-picker
          v-model="form.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请输入本次结算时间起"
          class="form-input"
        />
      </el-form-item>
      <el-form-item label="本次结算时间止：">
        <el-date-picker
          v-model="form.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请输入本次结算时间止"
          class="form-input"
        />
      </el-form-item>
      <el-form-item label="租赁方式数量：">
        <el-input v-model="form.num" placeholder="" />
      </el-form-item>
      <el-form-item label="动力燃油费扣款（元）：">
        <el-input v-model="form.fee" placeholder="" />
      </el-form-item>
      <el-form-item label="其他扣款：">
        <el-input v-model="form.charge" placeholder="" />
      </el-form-item>
      <el-form-item label="本期结算金额(元)：">
        <el-input v-model="form.account" placeholder="" />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model="form.remark" placeholder="" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-input {
  width: 100%;
}
</style>
