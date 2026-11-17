<script setup lang="ts">
/**
 * 流程信息编辑弹窗
 * 对照旧前端：src/views/flow/form/fm_config/fm_info/Edit.vue:1-235
 * 修复 LI-079②：wfCateId 下拉占位使用空值（旧代码绑 :value="'null'"），
 * 未选择流程类型时严格拦截并提示"流程类型不能为空"
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  createFlowInfoApi,
  updateFlowInfoApi,
  type FlowCateItem,
  type FlowInfoItem
} from '@/api/flow/fmConfig'
import { COMMON_OPTIONS, EDIT_STATE_OPTIONS, createFlowInfoForm } from '../types'
import {
  isFlowInfoEditMode,
  normalizeOptionalNumber,
  normalizeOptionalSelectId,
  normalizeSortDefault,
  validateFlowInfoForm,
  validateSortValue
} from '../composables/fmConfigPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    flowInfo?: FlowInfoItem | null
    cateList?: FlowCateItem[]
  }>(),
  {
    flowInfo: null,
    cateList: () => []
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

const saveLoading = ref(false)

/** 表单模型（默认值对照 fm_info/Edit.vue:47-86） */
const form = reactive(createFlowInfoForm())

/** 弹窗打开时回填旧行数据（对照旧 loadFormFieldData） */
function loadFormFieldData(): void {
  Object.assign(form, createFlowInfoForm())
  const row = props.flowInfo
  if (!row) return
  form.entId = String(row.entId ?? '')
  form.wfId = row.wfId ?? ''
  form.wfName = row.wfName ?? ''
  form.wfCateId = normalizeOptionalSelectId(row.wfCateId)
  form.state = normalizeOptionalNumber(row.state, 1)
  form.wfDesc = row.wfDesc ?? ''
  form.sort = normalizeSortDefault(row.sort, 10)
  form.isCommon = normalizeOptionalNumber(row.isCommon, 1)
}

watch(
  () => [props.modelValue, props.flowInfo],
  ([val]) => {
    if (val) {
      loadFormFieldData()
    } else {
      Object.assign(form, createFlowInfoForm())
    }
  },
  { immediate: true }
)

/** 排序输入失焦即时校验 */
function onSortBlur(): void {
  const result = validateSortValue(form.sort)
  if (!result.valid && result.message) {
    ElMessage.warning(result.message)
  }
}

/** 提交保存：凭主键 wfId 分流修改 / 新增 */
async function handleSubmit(): Promise<void> {
  const result = validateFlowInfoForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message || '信息有误，请检查。')
    return
  }
  const payload = {
    wfId: form.wfId,
    entId: form.entId,
    wfName: form.wfName,
    wfCateId: form.wfCateId,
    state: form.state,
    wfDesc: form.wfDesc,
    sort: form.sort,
    isCommon: form.isCommon
  }
  saveLoading.value = true
  try {
    if (isFlowInfoEditMode(form)) {
      await updateFlowInfoApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await createFlowInfoApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    visible.value = false
  } catch {
    // 异常提示已由 http 拦截器统一处理
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="流程信息编辑"
    width="640px"
    :confirm-loading="saveLoading"
    @confirm="handleSubmit"
  >
    <el-form label-width="110px" class="flow-info-form">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="流程名称" required>
            <el-input v-model="form.wfName" placeholder="请输入流程名称" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="流程排序" required>
            <el-input v-model="form.sort" placeholder="请输入流程排序" @blur="onSortBlur" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="流程类型" required>
            <el-select v-model="form.wfCateId" placeholder="请选择流程类型" class="full-width">
              <el-option
                v-for="item in cateList"
                :key="String(item.wfCateId)"
                :label="item.cateName"
                :value="item.wfCateId ?? ''"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="启用状态" required>
            <el-select v-model="form.state" placeholder="请选择是否启用" class="full-width">
              <el-option
                v-for="item in EDIT_STATE_OPTIONS"
                :key="item.value"
                :label="item.text"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="是否常用" required>
            <el-select v-model="form.isCommon" placeholder="请选择是否常用标志" class="full-width">
              <el-option
                v-for="item in COMMON_OPTIONS"
                :key="item.value"
                :label="item.text"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="流程描述">
        <el-input v-model="form.wfDesc" type="textarea" :rows="4" placeholder="流程描述，选填" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.flow-info-form {
  padding-top: 8px;
}

.full-width {
  width: 100%;
}
</style>
