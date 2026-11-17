<script setup lang="ts">
/**
 * 流程类型 / 流程类型模板复用编辑弹窗
 * 对照旧前端：
 * - src/views/flow/form/fm_config/fm_cate/Edit.vue:1-239（mode = cate）
 * - src/views/flow/form/fm_config/fm_cate_mod/Edit.vue:1-236（mode = cateMod）
 * 修复 LI-079①：凭主键 wfCateId（cate 模式）判定修改分支，替代旧 cateModId 误判
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  createFlowCateModApi,
  createFlowCateApi,
  updateFlowCateApi,
  updateFlowCateModApi,
  type FlowCateItem,
  type FlowCateModItem
} from '@/api/flow/fmConfig'
import {
  CATE_ICON_OPTIONS,
  EDIT_STATE_OPTIONS,
  createFlowCateForm,
  type CateEditMode
} from '../types'
import {
  isCateEditMode,
  isCateModEditMode,
  normalizeOptionalNumber,
  normalizeSortDefault,
  validateCateForm,
  validateCateModForm,
  validateSortValue
} from '../composables/fmConfigPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    mode?: CateEditMode
    cate?: FlowCateItem | FlowCateModItem | null
  }>(),
  {
    mode: 'cate',
    cate: null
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

const dialogTitle = computed(() => (props.mode === 'cateMod' ? '流程类型编辑' : '流程类型信息编辑'))
const saveLoading = ref(false)

/**
 * 统一表单模型：cate 模式使用全部字段（含 wfCateId / entId / cateModId），
 * cateMod 模式仅使用 cateModId / cateName / cateIcon / sort / state / cateDesc
 * （默认值对照 fm_cate/Edit.vue:44-84 与 fm_cate_mod/Edit.vue:46-78）
 */
const form = reactive({
  entId: '' as string,
  wfCateId: '' as number | string,
  cateModId: '' as number | string,
  cateName: '',
  cateIcon: '',
  sort: 10 as number | string,
  state: 1,
  cateDesc: ''
})

/** 弹窗打开时回填旧行数据（对照旧 loadFormFieldData） */
function loadFormFieldData(): void {
  Object.assign(form, createFlowCateForm())
  const row = props.cate
  if (!row) return

  if (props.mode === 'cateMod') {
    const mod = row as FlowCateModItem
    form.cateModId = mod.cateModId ?? ''
    form.cateName = mod.cateName ?? ''
    form.cateIcon = mod.cateIcon ?? ''
    form.sort = normalizeSortDefault(mod.sort, 10)
    form.state = normalizeOptionalNumber(mod.state, 1)
    form.cateDesc = mod.cateDesc ?? ''
    return
  }

  const cate = row as FlowCateItem
  form.entId = String(cate.entId ?? '')
  form.wfCateId = cate.wfCateId ?? ''
  form.cateModId = cate.cateModId ?? ''
  form.cateName = cate.cateName ?? ''
  form.cateIcon = cate.cateIcon ?? ''
  form.sort = normalizeSortDefault(cate.sort, 10)
  form.state = normalizeOptionalNumber(cate.state, 1)
  form.cateDesc = cate.cateDesc ?? ''
}

watch(
  () => [props.modelValue, props.cate],
  ([val]) => {
    if (val) {
      loadFormFieldData()
    } else {
      Object.assign(form, createFlowCateForm())
    }
  },
  { immediate: true }
)

/** 排序输入失焦即时校验（对照旧 formatField 行为） */
function onSortBlur(): void {
  const result = validateSortValue(form.sort)
  if (!result.valid && result.message) {
    ElMessage.warning(result.message)
  }
}

/** 提交保存 */
async function handleSubmit(): Promise<void> {
  if (props.mode === 'cateMod') {
    const result = validateCateModForm({
      cateModId: form.cateModId,
      cateName: form.cateName,
      cateIcon: form.cateIcon,
      sort: form.sort,
      state: form.state,
      cateDesc: form.cateDesc
    })
    if (!result.valid) {
      ElMessage.warning(result.message || '信息有误，请检查。')
      return
    }
    saveLoading.value = true
    try {
      if (isCateModEditMode({ cateModId: form.cateModId })) {
        await updateFlowCateModApi({
          cateModId: form.cateModId,
          cateName: form.cateName,
          cateIcon: form.cateIcon,
          sort: form.sort,
          state: form.state,
          cateDesc: form.cateDesc
        })
        ElMessage.success('修改成功！')
      } else {
        await createFlowCateModApi({
          cateName: form.cateName,
          cateIcon: form.cateIcon,
          sort: form.sort,
          state: form.state,
          cateDesc: form.cateDesc
        })
        ElMessage.success('添加成功！')
      }
      emit('saved')
      visible.value = false
    } catch {
      // 异常提示已由 http 拦截器统一处理
    } finally {
      saveLoading.value = false
    }
    return
  }

  const result = validateCateForm({
    entId: form.entId,
    wfCateId: form.wfCateId,
    cateModId: form.cateModId,
    cateName: form.cateName,
    cateIcon: form.cateIcon,
    sort: form.sort,
    state: form.state,
    cateDesc: form.cateDesc
  })
  if (!result.valid) {
    ElMessage.warning(result.message || '信息有误，请检查。')
    return
  }
  saveLoading.value = true
  try {
    if (isCateEditMode({ wfCateId: form.wfCateId })) {
      await updateFlowCateApi({
        wfCateId: form.wfCateId,
        entId: form.entId,
        cateModId: form.cateModId,
        cateName: form.cateName,
        cateIcon: form.cateIcon,
        sort: form.sort,
        state: form.state,
        cateDesc: form.cateDesc
      })
      ElMessage.success('修改成功！')
    } else {
      await createFlowCateApi({
        entId: form.entId,
        cateName: form.cateName,
        cateIcon: form.cateIcon,
        sort: form.sort,
        state: form.state,
        cateDesc: form.cateDesc
      })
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
    :title="dialogTitle"
    width="560px"
    :confirm-loading="saveLoading"
    @confirm="handleSubmit"
  >
    <el-form label-width="110px" class="cate-edit-form">
      <el-form-item label="流程类型名称" required>
        <el-input
          v-model="form.cateName"
          placeholder="请输入流程类型名称"
          maxlength="30"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="流程类型图标">
        <el-select
          v-model="form.cateIcon"
          placeholder="流程类型图标,选填"
          filterable
          allow-create
          clearable
          class="icon-select"
        >
          <el-option v-for="icon in CATE_ICON_OPTIONS" :key="icon" :label="icon" :value="icon">
            <i :class="icon" class="icon-preview"></i>
            <span class="icon-label">{{ icon }}</span>
          </el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="排序" required>
        <el-input
          v-model="form.sort"
          placeholder="请输入排序..."
          maxlength="10"
          @blur="onSortBlur"
        />
      </el-form-item>
      <el-form-item label="流程类型描述">
        <el-input
          v-model="form.cateDesc"
          type="textarea"
          :rows="2"
          placeholder="流程类型描述，选填"
          maxlength="256"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="启用状态" required>
        <el-select v-model="form.state" placeholder="请选择是否启用...">
          <el-option
            v-for="item in EDIT_STATE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.cate-edit-form {
  padding-top: 8px;
}

.icon-select {
  width: 100%;
}

.icon-preview {
  display: inline-block;
  width: 20px;
  margin-right: 8px;
  text-align: center;
  vertical-align: middle;
}

.icon-label {
  vertical-align: middle;
}
</style>
