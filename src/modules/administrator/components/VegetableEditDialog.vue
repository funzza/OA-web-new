<script setup lang="ts">
/**
 * 菜系添加/编辑弹窗（T-0026，菜系添加页）
 * 对照旧前端：src/views/adminitstrator/vegetableEdit.vue:66-87,213-220,248-284
 * LI-101-③ 落实：旧 :80 使用未注册组件 vue-datepicker-local，新实现改用 el-date-picker
 * （value-format="YYYY-MM-DD"，clearable），保存时经 toVegetablesDatePayload 转为毫秒时间戳
 * 弹窗约定：OaDialog 以 append-to-body=false 内联挂载（仓库先例见 BankAccountDialog.vue:134），
 * 校验采用纯函数 + ElMessage.warning（audit-bid/role-auth 各弹窗同款模式）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { AdminVegetablesItem } from '@/api/administrator'
import { saveVegetablesApi, updateVegetablesApi } from '@/api/administrator'
import { buildVegetablesPayload, validateVegetableForm } from '../composables/administratorPure'
import { VEGETABLE_FORM_DEFAULTS, type VegetableFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的行数据；为空表示新增 */
    vegetable?: AdminVegetablesItem | null
  }>(),
  {
    vegetable: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 是否编辑态：凭主键 vegetablesId 判断（对齐旧 :269 的 dataInfo.vegetablesId 判分支） */
const isEdit = computed(() => Boolean(props.vegetable?.vegetablesId))

const dialogTitle = computed(() => (isEdit.value ? '菜系编辑' : '菜系添加'))

/** 表单模型（编辑态回填整行，新增态用默认值） */
const form = reactive<VegetableFormModel>({ ...VEGETABLE_FORM_DEFAULTS })

/** 保存中（按钮 loading） */
const saving = ref(false)

watch(
  () => [props.modelValue, props.vegetable],
  () => {
    if (!props.modelValue) return
    const row = props.vegetable
    if (row) {
      form.vegetablesId = row.vegetablesId ?? null
      form.vegetablesName1 = row.vegetablesName1 ?? ''
      form.vegetablesName2 = row.vegetablesName2 ?? ''
      form.vegetablesName3 = row.vegetablesName3 ?? ''
      form.vegetablesDate = toDateInputValue(row.vegetablesDate)
      form.remark = row.remark ?? ''
    } else {
      Object.assign(form, VEGETABLE_FORM_DEFAULTS)
    }
  },
  { immediate: true }
)

/**
 * 行日期值转 el-date-picker 输入值：'2026-01-05 00:00:00' → '2026-01-05'
 * 后端日期序列化为 'yyyy-MM-dd HH:mm:ss'（WebMvcConfigurer.java:102），取前 10 位即可
 */
function toDateInputValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  const text = String(value)
  const ymd = /^(\d{4}-\d{2}-\d{2})/.exec(text)
  return ymd ? ymd[1] : ''
}

/**
 * 提交：纯函数校验通过 → 按主键走 update/save → 成功后才关闭弹窗并刷新列表
 * 对照旧 vegetableEdit.vue:261-284（旧版无任何校验直接提交）
 */
async function handleSubmit() {
  const check = validateVegetableForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  const payload = buildVegetablesPayload(form)
  saving.value = true
  try {
    if (isEdit.value) {
      await updateVegetablesApi(payload)
      ElMessage.success('修改信息成功！')
    } else {
      await saveVegetablesApi(payload)
      ElMessage.success('添加信息成功！')
    }
    emit('saved')
    visible.value = false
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
    width="520px"
    :confirm-loading="saving"
    :append-to-body="false"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="90px">
      <el-form-item label="菜系1：" required>
        <el-input v-model.trim="form.vegetablesName1" placeholder="请输入菜系1" maxlength="50" />
      </el-form-item>
      <el-form-item label="菜系2：">
        <el-input v-model.trim="form.vegetablesName2" placeholder="请输入菜系2" maxlength="50" />
      </el-form-item>
      <el-form-item label="菜系3：">
        <el-input v-model.trim="form.vegetablesName3" placeholder="请输入菜系3" maxlength="50" />
      </el-form-item>
      <el-form-item label="日期：">
        <el-date-picker
          v-model="form.vegetablesDate"
          type="date"
          placeholder="请选择日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="date-picker"
        />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model.trim="form.remark" placeholder="请输入备注" maxlength="200" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.date-picker {
  width: 100%;
}
</style>
