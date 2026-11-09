<script setup lang="ts">
/**
 * 合同种类新增/编辑弹窗（T-0022：/crm/contract 右栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/Contract.vue:78-90（弹窗字段）、:129-153（cateData）、
 * :295-297（okCate）、:559-567,568-578,521-555（打开/回填/提交）
 * 落实 LI-094：回填对 null 值做空值保护（旧 :571 v.toString() 崩溃）
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { IS_JOIN_OPTIONS, type ContractCateFormModel } from '../types'
import { safeString } from '../composables/crmHrPure'
import type { ContractCateItem, ContractCateSavePayload } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: ContractCateItem | null
    /** 左栏当前选中模板 id（新增时作为归属模板） */
    selectedTplId: number | string
  }>(),
  {
    editingRow: null,
    selectedTplId: ''
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: ContractCateSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '编辑合同种类' : '添加合同种类'))

/** 旧 cateData：isJoin 默认 '1'、remindDay 必填正整数 */
function createForm() {
  return {
    contractCateId: '',
    cateName: '',
    isJoin: '1' as number | string,
    remindDay: 0
  }
}

const form = reactive<ContractCateFormModel>(createForm())

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      if (props.editingRow) {
        form.contractCateId = props.editingRow.contractCateId ?? ''
        form.cateName = safeString(props.editingRow.cateName)
        form.isJoin = safeString(props.editingRow.isJoin)
        form.remindDay = Number(props.editingRow.remindDay ?? 0)
      } else {
        Object.assign(form, createForm())
      }
    }
  },
  { immediate: true }
)

/** 旧 okCate = validateForm(cateForm)：cateName 与 remindDay 必填 */
const canSubmit = computed(() => {
  return (
    String(form.cateName ?? '').trim().length > 0 && String(form.remindDay ?? '').trim().length > 0
  )
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项')
    return
  }
  const payload: ContractCateSavePayload = {
    contractCateId: form.contractCateId,
    // 旧 onCateOk:538-540：tplId 为空时补当前左栏选中模板
    tplId: form.contractCateId ? (props.editingRow?.tplId ?? '') : props.selectedTplId,
    cateName: form.cateName,
    isJoin: form.isJoin,
    remindDay: form.remindDay
  }
  emit('submit', payload)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="520px"
    @confirm="handleSubmit"
    @cancel="visible = false"
  >
    <el-form label-width="150px" class="contract-cate-form">
      <el-form-item label="种类名称：" required>
        <el-input
          v-model="form.cateName"
          maxlength="20"
          placeholder="请填写种类名称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="是否为入职合同：" required>
        <el-select v-model="form.isJoin" placeholder="请选择" class="full-width">
          <el-option
            v-for="item in IS_JOIN_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同到期提醒提前天数：" required>
        <el-input-number
          v-model="form.remindDay"
          :controls="false"
          :min="0"
          class="full-width"
          placeholder="请填写合同到期提醒提前天数"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.full-width {
  width: 100%;
}
</style>
