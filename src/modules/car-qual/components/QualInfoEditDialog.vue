<script setup lang="ts">
/**
 * 资质信息新增/编辑弹窗（T-0025，/qualInfo/index）
 * 对照旧前端：src/views/qualInfo/Index.vue:27-44,52-78,209-232,254-299
 * 表单：资质名称（必填）、资质类型（必填，1 资质大类/2 专业类型/3 资质等级）、排序（必填，默认 10）；
 * 保存：POST /sys/aptitude/save（顶级 upAptitudeId=0，子级取选中节点 aptitudeId）；
 * 修改：POST /sys/aptitude/update（编辑态回传 aptitudeId，不回传 upAptitudeId）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { saveQualInfoApi, updateQualInfoApi, type QualInfoItem } from '@/api/car-qual'
import {
  buildQualSavePayload,
  buildQualUpdatePayload,
  validateQualForm
} from '../composables/fuelQualPure'
import { createQualForm, QUAL_TYPE_OPTIONS, type QualFormModel } from '../types'

const props = defineProps<{
  modelValue: boolean
  /** top 顶级新增 / sub 子级新增 / edit 编辑 */
  mode: 'top' | 'sub' | 'edit'
  /** 子级新增时的上级资质名称（标题用） */
  parentName?: string
  /** 子级新增时的上级资质 ID（保存载荷 upAptitudeId 用） */
  parentId?: number | string
  /** 编辑态行数据 */
  editing: QualInfoItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 弹窗标题（对齐旧 :214-218,221-222） */
const dialogTitle = computed(() => {
  if (props.mode === 'edit') return '资质信息编辑'
  return props.mode === 'sub'
    ? `资质信息新增【上级资质名称：${props.parentName ?? ''}】`
    : '资质信息新增【顶级资质信息】'
})

const form = reactive<QualFormModel>(createQualForm())
const saving = ref(false)

/**
 * 打开时全量重置或回填（铁律⑤）
 * 对齐旧 :213 onAdd 深拷 formData、:221-230 onEdit 拷 selectedMenu 同名字段；
 * immediate 覆盖初始可见态。三种模式（顶级/子级/编辑）切换必须整单重建，
 * 严禁残留上一条记录的 aptitudeId、资质名称与排序
 */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createQualForm())
    if (props.mode === 'edit' && props.editing) {
      form.aptitudeId = props.editing.aptitudeId ?? ''
      form.aptitudeName = String(props.editing.aptitudeName ?? '')
      form.aptitudeType = props.editing.aptitudeType ?? ''
      form.sort = String(props.editing.sort ?? '')
    }
  },
  { immediate: true }
)

/** 确定：校验 → 编辑走 update、新增按 mode 归算 upAptitudeId（对齐旧 :254-299） */
async function handleConfirm() {
  const check = validateQualForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    if (props.mode === 'edit') {
      await updateQualInfoApi(buildQualUpdatePayload(form))
      ElMessage.success('修改成功！')
    } else {
      // 子级新增取选中节点 aptitudeId 作为上级；空值由 buildQualSavePayload 归算为顶级 0
      const selectedMenu = props.parentId ? { aptitudeId: props.parentId } : null
      await saveQualInfoApi(buildQualSavePayload(form, { addType: props.mode, selectedMenu }))
      ElMessage.success('保存成功！')
    }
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
    width="520px"
    :confirm-loading="saving"
    @confirm="handleConfirm"
  >
    <el-form :model="form" label-width="100px">
      <el-form-item label="资质名称：" required>
        <el-input v-model.trim="form.aptitudeName" placeholder="请输入资质名称" maxlength="30" />
      </el-form-item>
      <el-form-item label="资质类型：" required>
        <el-select v-model="form.aptitudeType" placeholder="选择资质类型" class="form-select">
          <el-option
            v-for="item in QUAL_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input v-model="form.sort" type="number" placeholder="请输入排序" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-select {
  width: 100%;
}
</style>
