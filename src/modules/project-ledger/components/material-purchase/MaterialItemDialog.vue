<script setup lang="ts">
/**
 * 物资采购明细行弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/MaterialPurchase.vue:350-393（弹窗结构）、:606-672（明细模型）、
 *   :853-908（onEditOk：字典反查名称、结算周期格式化）
 * 校验复刻旧 addForm rules：物品名称 required|max_length(30)、结算周期 required；
 * 结算金额 = 供货数量 × 结算单价（旧 :740 computed，空值按 0 计，旧页无任何税率字段）。
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import type { GoodsPurDetailRow } from '@/api/project/ledgerTypes'
import { createGoodsItemForm, type GoodsItemFormModel } from '../../types'
import { LEDGER_DICT_KEY } from '../../constants'
import {
  calcGoodsDetailAmount,
  validateGoodsItemForm
} from '../../composables/useProjectLedgerPure'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行索引（为空表示新增，旧 editRow） */
  editIndex?: number | null
  /** 编辑行数据 */
  item?: GoodsPurDetailRow | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: GoodsPurDetailRow): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive<GoodsItemFormModel>(createGoodsItemForm())

/** 打开时重置或回填（旧 onAddGoods/onEditGoods） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createGoodsItemForm())
    const row = props.item
    if (row && props.editIndex != null) {
      form.goodsName = row.goodsName == null ? '' : String(row.goodsName)
      form.cGoodsName = row.cGoodsName ?? ''
      form.setPeriod = row.setPeriod ?? ''
      form.specifications = row.specifications ?? ''
      form.measuringUnit = row.measuringUnit == null ? '' : String(row.measuringUnit)
      form.measuringUnitName = row.measuringUnitName ?? ''
      form.supNum = row.supNum == null ? '' : String(row.supNum)
      form.price = row.price == null ? '' : String(row.price)
      form.account = row.account == null ? '' : String(row.account)
    }
  }
)

/** 结算金额自动带出（旧 :740：供货数量 × 结算单价） */
watch(
  () => [form.supNum, form.price],
  () => {
    form.account = String(calcGoodsDetailAmount(form.supNum, form.price))
  }
)

/** 字典反查名称回显（旧 onEditOk：goodsName/measuringUnit 反查 valueName） */
function onGoodsNameChange(value: string | number | null, item?: { valueName?: string }) {
  form.goodsName = value == null ? '' : String(value)
  form.cGoodsName = item?.valueName ?? ''
}

function onUnitChange(value: string | number | null, item?: { valueName?: string }) {
  form.measuringUnit = value == null ? '' : String(value)
  form.measuringUnitName = item?.valueName ?? ''
}

function onConfirm() {
  const error = validateGoodsItemForm(form)
  if (error) {
    ElMessage.warning({ message: error, duration: 3000 })
    return
  }
  emit('ok', { ...form })
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="新增物资采购信息"
    width="620px"
    @confirm="onConfirm"
    @cancel="visible = false"
  >
    <el-form label-width="120px" class="goods-item-form">
      <el-form-item label="物品名称：" required>
        <OaDictSelect
          v-model="form.goodsName"
          source="custom"
          :key-code="LEDGER_DICT_KEY.metericalType"
          placeholder="请选择物品名称"
          class="form-input"
          @change="onGoodsNameChange"
        />
      </el-form-item>
      <el-form-item label="结算周期：" required>
        <el-date-picker
          v-model="form.setPeriod"
          type="month"
          value-format="YYYY-MM"
          placeholder="请输入结算周期"
          class="form-input"
        />
      </el-form-item>
      <el-form-item label="规格型号：">
        <el-input v-model="form.specifications" placeholder="" maxlength="100" />
      </el-form-item>
      <el-form-item label="计量单位：">
        <OaDictSelect
          v-model="form.measuringUnit"
          source="custom"
          :key-code="LEDGER_DICT_KEY.unit"
          placeholder="请选择计量单位"
          class="form-input"
          @change="onUnitChange"
        />
      </el-form-item>
      <el-form-item label="供货数量：">
        <el-input v-model="form.supNum" placeholder="" />
      </el-form-item>
      <el-form-item label="结算价：">
        <el-input v-model="form.price" placeholder="" />
      </el-form-item>
      <el-form-item label="结算金额：">
        <el-input v-model="form.account" readonly />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-input {
  width: 100%;
}
</style>
