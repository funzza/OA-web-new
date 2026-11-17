<script setup lang="ts">
/**
 * 流程信息模板新增/编辑弹窗
 * 对照旧前端：src/views/flow/form/fm_config/fm_info_mod/Edit.vue:1-303
 * 修复 LI-079②：cateModId 下拉占位使用空值（旧代码绑 :value="'null'"），
 * 未选择业务流程类型时严格拦截并提示"业务流程类型不能为空"
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  createFlowInfoModApi,
  updateFlowInfoModApi,
  type FlowCateModItem,
  type FlowInfoModItem
} from '@/api/flow/fmConfig'
import { COMMON_OPTIONS, EDIT_STATE_OPTIONS, createFlowInfoModForm } from '../types'
import {
  isFlowInfoModEditMode,
  normalizeOptionalNumber,
  normalizeOptionalSelectId,
  normalizeSortDefault,
  validateFlowInfoModForm,
  validateSortValue
} from '../composables/fmConfigPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    flowMod?: FlowInfoModItem | null
    cateModList?: FlowCateModItem[]
  }>(),
  {
    flowMod: null,
    cateModList: () => []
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

/** 表单模型（默认值对照 fm_info_mod/Edit.vue:88-143，tacheType 固定 2） */
const form = reactive(createFlowInfoModForm())

/** 弹窗打开时回填旧行数据（对照旧 loadFormFieldData） */
function loadFormFieldData(): void {
  Object.assign(form, createFlowInfoModForm())
  const row = props.flowMod
  if (!row) return
  form.wfModId = row.wfModId ?? ''
  form.wfName = row.wfName ?? ''
  form.wfCode = row.wfCode ?? ''
  form.cateModId = normalizeOptionalSelectId(row.cateModId)
  form.baseUrl = row.baseUrl ?? ''
  form.mobUrl = row.mobUrl ?? ''
  form.state = normalizeOptionalNumber(row.state, 1)
  form.tacheType = normalizeOptionalNumber(row.tacheType, 2)
  form.wfDesc = row.wfDesc ?? ''
  form.sort = normalizeSortDefault(row.sort, 10)
  form.isCommon = normalizeOptionalNumber(row.isCommon, 1)
}

watch(
  () => [props.modelValue, props.flowMod],
  ([val]) => {
    if (val) {
      loadFormFieldData()
    } else {
      Object.assign(form, createFlowInfoModForm())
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

/** 提交保存：凭主键 wfModId 分流修改 / 新增 */
async function handleSubmit(): Promise<void> {
  const result = validateFlowInfoModForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message || '信息有误，请检查。')
    return
  }
  const payload = {
    wfModId: form.wfModId,
    wfName: form.wfName,
    wfCode: form.wfCode,
    cateModId: form.cateModId,
    baseUrl: form.baseUrl,
    mobUrl: form.mobUrl,
    state: form.state,
    tacheType: form.tacheType,
    wfDesc: form.wfDesc,
    sort: form.sort,
    isCommon: form.isCommon
  }
  saveLoading.value = true
  try {
    if (isFlowInfoModEditMode(form)) {
      await updateFlowInfoModApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await createFlowInfoModApi(payload)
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
    title="业务流程信息编辑"
    width="720px"
    :confirm-loading="saveLoading"
    @confirm="handleSubmit"
  >
    <el-form label-width="110px" class="flow-info-mod-form">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="流程名称" required>
            <el-input
              v-model="form.wfName"
              placeholder="请输入业务流程名称"
              maxlength="30"
              show-word-limit
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="流程编码" required>
            <el-input v-model="form.wfCode" placeholder="请输入业务流程编码" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="web入口URL" required>
            <el-input v-model="form.baseUrl" placeholder="请输入web入口URL" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="H5入口URL">
            <el-input v-model="form.mobUrl" placeholder="请输入H5入口URL" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="流程分类" required>
            <el-select v-model="form.cateModId" placeholder="请选择业务流程分类" class="full-width">
              <el-option
                v-for="item in cateModList"
                :key="String(item.cateModId)"
                :label="item.cateName"
                :value="item.cateModId ?? ''"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="流程排序" required>
            <el-input
              v-model="form.sort"
              placeholder="请输入业务流程排序"
              maxlength="10"
              @blur="onSortBlur"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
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
        <el-input
          v-model="form.wfDesc"
          type="textarea"
          :rows="2"
          placeholder="业务流程描述，选填"
          maxlength="256"
          show-word-limit
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.flow-info-mod-form {
  padding-top: 8px;
}

.full-width {
  width: 100%;
}
</style>
