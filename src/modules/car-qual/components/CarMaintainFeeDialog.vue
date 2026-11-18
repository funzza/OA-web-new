<script setup lang="ts">
/**
 * 车辆维护费用弹窗（T-0025，/car/bmdefend 维修/保养/年检）
 * 对照旧前端：src/views/car/message_maintenance/MsgMaintenance.vue:78-84,253-293
 * 校验：维护费用不能为空、不能小于 0（旧 :273-283）；
 * 保存：GET /car/manage/car/maintain，参数 { carId, maintainType, maintainFee }（旧 :284-288）
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { maintainCarApi } from '@/api/car-qual'
import { buildCarMaintainParams, validateMaintainFee } from '../composables/carQualPure'
import { MAINTAIN_TYPE_LABELS } from '../types'

const props = defineProps<{
  modelValue: boolean
  carId: number | string
  /** 维护类型 1 维修 2 保养 3 年检 */
  maintainType: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 弹窗标题（对齐旧 :258-264：维修车辆/保养车辆/年检车辆） */
const dialogTitle = computed(() => `${MAINTAIN_TYPE_LABELS[props.maintainType] ?? ''}车辆`)

const maintainFee = ref('')
const saving = ref(false)

/**
 * 打开即清空费用（铁律⑤）
 * 对齐旧 MsgMaintenance.vue:255-256 maintain(type) 中的 this.maintainFee = ''，
 * 修复迁移遗漏：旧版每次打开都清空，漏清会把上一条车辆的维护费用残留为本次默认值
 */
watch(
  () => props.modelValue,
  (val) => {
    if (val) maintainFee.value = ''
  },
  { immediate: true }
)

/** 确定：校验通过后保存并刷新（旧 :271-291，成功后由父层刷新列表） */
async function handleConfirm() {
  const check = validateMaintainFee(maintainFee.value)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await maintainCarApi(buildCarMaintainParams(props.carId, props.maintainType, maintainFee.value))
    ElMessage.success('维护成功！')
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
    :title="dialogTitle"
    width="480px"
    confirm-text="保存"
    :confirm-loading="saving"
    @confirm="handleConfirm"
  >
    <el-form :model="{ maintainFee }" label-width="120px">
      <el-form-item label="维护费用(元)：">
        <el-input v-model="maintainFee" type="number" maxlength="19" placeholder="输入维护费用" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
