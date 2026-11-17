<script setup lang="ts">
/**
 * 证件费用台账编辑弹窗（T-0028，/licencemanage/account）
 * 对照旧前端：src/views/licenceManage/Account.vue:133-250（弹窗结构）、
 * :360-364（不计费联动备注）、:468-517（onEdit/onEditOk）、:519-566（checkForm）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { LicenceAccountItem } from '@/api/licence'
import {
  ACCOUNT_IS_FREE_OPTIONS,
  IS_STAFF_OPTIONS,
  PAY_MODE_OPTIONS,
  YES_NO_OPTIONS
} from '../types'
import type { LicenceAccountEditModel } from '../types'
import {
  buildAccountSavePayload,
  fillAccountEditModel,
  validateStandardValue
} from '../composables/licenceCostPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的台账行 */
    account?: LicenceAccountItem | null
    /** 保存请求进行中状态（由父组件异步请求周期驱动） */
    saving?: boolean
  }>(),
  { account: null, saving: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved', payload: LicenceAccountItem): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 编辑表单（旧 currentXxx 系列） */
const form = reactive<LicenceAccountEditModel>({
  isStaff: '',
  isFree: '',
  payMode: '',
  isCompany: '',
  companyStandard: '',
  addItems: '',
  addItemsStandard: '',
  realAmount: '',
  payRemark: ''
})
/** 回填守卫（修复 P0-2：打开弹窗 Object.assign 回填期间抑制 isFree watch 覆盖原有 payRemark） */
const isFilling = ref(false)

/** 不计费时计费说明固定为“不计费”（旧 Account.vue:361-364 watch；修复 P0-2：仅用户主动切换时触发） */
watch(
  () => form.isFree,
  (val) => {
    if (isFilling.value) return
    form.payRemark = String(val) === '1' ? '不计费' : ''
  },
  { flush: 'sync' }
)

watch(
  () => [props.modelValue, props.account],
  ([val]) => {
    if (val && props.account) {
      isFilling.value = true
      try {
        Object.assign(form, fillAccountEditModel(props.account))
      } finally {
        isFilling.value = false
      }
    }
  },
  { immediate: true }
)

/** 确定（旧 onEditOk：checkForm 校验 → 保存；标准值还原小数由 buildAccountSavePayload 完成） */
function handleConfirm() {
  const companyCheck = validateStandardValue(form.companyStandard, '公司标准')
  if (!companyCheck.valid) {
    ElMessage.warning({ message: companyCheck.message, duration: 1500 })
    return
  }
  const addItemsCheck = validateStandardValue(form.addItemsStandard, '增项标准')
  if (!addItemsCheck.valid) {
    ElMessage.warning({ message: addItemsCheck.message, duration: 1500 })
    return
  }
  const realAmountText = String(form.realAmount ?? '').trim()
  if (
    String(form.isFree) !== '1' &&
    realAmountText !== '' &&
    (Number.isNaN(Number(realAmountText)) || Number(realAmountText) < 0)
  ) {
    ElMessage.warning({ message: '实际计费金额格式不正确，请填写非负数字！', duration: 1500 })
    return
  }
  emit('saved', buildAccountSavePayload(props.account ?? {}, form))
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="证书计费明细"
    width="720px"
    :confirm-loading="props.saving"
    @confirm="handleConfirm"
  >
    <div class="dialog-subtitle">{{ account?.ownerName }} {{ account?.cateName }}</div>
    <el-form :model="form" label-width="150px">
      <el-form-item label="是否为本公司人员：">
        <el-select v-model="form.isStaff" placeholder="请选择">
          <el-option
            v-for="item in IS_STAFF_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="是否计费：">
        <el-select v-model="form.isFree" placeholder="请选择">
          <el-option
            v-for="item in ACCOUNT_IS_FREE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="计费周期：">
        <el-select
          v-model="form.payMode"
          placeholder="请选择"
          :disabled="String(form.isFree) === '1'"
        >
          <el-option
            v-for="item in PAY_MODE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="是否为公司标准：">
        <el-select
          v-model="form.isCompany"
          placeholder="请选择"
          :disabled="String(form.isFree) === '1'"
        >
          <el-option
            v-for="item in YES_NO_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="公司标准：">
        <el-input v-model="form.companyStandard" :readonly="String(form.isCompany) === '1'" />
        <span v-if="String(form.isCompany) === '0'" class="field-tip"
          >请填写浮点数或百分数(大于0)，例：0.7 或 70%</span
        >
      </el-form-item>
      <el-form-item label="是否增项：">
        <el-select
          v-model="form.addItems"
          placeholder="请选择"
          :disabled="String(form.isFree) === '1'"
        >
          <el-option
            v-for="item in YES_NO_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="增项标准：">
        <el-input v-model="form.addItemsStandard" :readonly="String(form.addItems) === '1'" />
        <span v-if="String(form.addItems) === '0'" class="field-tip"
          >请填写浮点数或百分数(大于0)，例：0.7 或 70%</span
        >
      </el-form-item>
      <el-form-item label="实际计费金额：">
        <el-input v-model="form.realAmount" :readonly="String(form.isFree) === '1'" />
      </el-form-item>
      <el-form-item label="计费说明：">
        <el-input v-model="form.payRemark" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.dialog-subtitle {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.field-tip {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--muted);
  line-height: 1.5;
}
</style>
