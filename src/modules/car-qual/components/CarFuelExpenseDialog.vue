<script setup lang="ts">
/**
 * 油费报销登记弹窗（T-0025，/car/fbregist）
 * 对照旧前端：src/views/car/fuelbills_bxdj/FuelbillsRegist.vue:36-61,71-108,252-280
 * 校验规则与文案逐条对齐旧 formData 的 ruleTexts（required|is_positive|max_length(16)）；
 * 提交契约：POST /car/oil/expense/reg，请求体为单元素数组，regDate 为 yyyy-MM-dd 字符串
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { regOilExpenseApi, type CarNoOption, type StaffItem } from '@/api/car-qual'
import { buildFuelExpenseSubmitPayload, validateFuelExpenseForm } from '../composables/fuelQualPure'
import { FUEL_EXPENSE_FORM_DEFAULTS, type FuelExpenseFormModel } from '../types'

const props = defineProps<{
  modelValue: boolean
  /** 车牌号下拉（GET /car/manage/list/carNo，字符串数组） */
  carNoList: CarNoOption[]
  /** 报销人下拉（GET /staff/base/page 全量） */
  staffList: StaffItem[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive<FuelExpenseFormModel>({ ...FUEL_EXPENSE_FORM_DEFAULTS })
const saving = ref(false)

/** 打开即重置表单（对齐旧 :252-255 addFuelBill；immediate 覆盖初始可见态） */
watch(
  () => props.modelValue,
  (val) => {
    if (val) Object.assign(form, FUEL_EXPENSE_FORM_DEFAULTS)
  },
  { immediate: true }
)

/** 确定：校验 → 单元素数组提交（对齐旧 :256-278） */
async function handleConfirm() {
  const check = validateFuelExpenseForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await regOilExpenseApi([buildFuelExpenseSubmitPayload(form)])
    ElMessage.success('登记成功！')
    visible.value = false
    emit('saved')
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="车费邮费报销登记"
    width="600px"
    :confirm-loading="saving"
    :append-to-body="false"
    @confirm="handleConfirm"
  >
    <el-form :model="form" label-width="100px">
      <el-form-item label="车牌号码：" required>
        <el-select v-model="form.carNo" placeholder="选择车牌号码" class="form-select">
          <el-option v-for="item in carNoList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="报销人：" required>
        <el-select v-model="form.staffId" placeholder="选择报销人" class="form-select">
          <el-option
            v-for="item in staffList"
            :key="String(item.staffId)"
            :label="item.staffName"
            :value="item.staffId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="余额：" required>
        <el-input v-model="form.balance" type="number" maxlength="19" placeholder="输入余额" />
      </el-form-item>
      <el-form-item label="报销金额：" required>
        <el-input v-model="form.amount" type="number" maxlength="19" placeholder="输入报销金额" />
      </el-form-item>
      <el-form-item label="登记日期：" required>
        <el-date-picker
          v-model="form.regDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择登记日期"
          class="form-date"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-select,
.form-date {
  width: 100%;
}
</style>
