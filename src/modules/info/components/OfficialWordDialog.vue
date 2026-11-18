<script setup lang="ts">
/**
 * 发文字号新增/修改弹窗（任务卡 T-0020，LI-088）
 * 对照旧前端：src/views/info/officialDocument/officialDocument.vue:37-64（弹窗结构）、
 * :164-221（打开/确认/取消）、:222-244（部门下拉）、:275-284（编辑回填）
 * LI-088 落实：
 * - 校验未通过必须 return 拦截提交（旧 :182-188 漏写 return，校验失败仍发请求）
 * - 编辑入口使用编辑样式图标（旧 :26 误用删除样式 fa-trash）
 * 弹窗内部门下拉只读态展示部门名称，编辑态可选择（旧 addOrEdit 语义）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { saveOfficialWordApi, updateOfficialWordApi, type OfficialWordItem } from '@/api/info'
import { getOrgTreeApi } from '@/api/sys/org'
import {
  buildOfficialWordPayload,
  buildOrgSelectOptions,
  pickNonEmpty,
  resolveOfficialWordOrgName,
  validateOfficialWordForm
} from '../composables/infoPure'
import { createInitialOfficialWordForm, type OfficialWordFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 为空表示新增，否则为编辑回填 */
    row?: OfficialWordItem | null
  }>(),
  { row: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const saving = ref(false)
const orgLoading = ref(false)
const orgOptions = ref<Array<{ value: number | string; text: string }>>([])

const form = reactive<OfficialWordFormModel>({
  seqId: '',
  orgId: '',
  orgName: '',
  word: '',
  serial: ''
})

/** 是否编辑态（有 seqId 即编辑，旧 onEditWord 回填 seqId 后 addOrEdit=false） */
const isEdit = computed(() => form.seqId !== '' && form.seqId !== undefined && form.seqId !== null)

/**
 * 全量重置表单（T-0062）
 * 先经 createInitialOfficialWordForm() 清空全部字段，再按编辑行回填，
 * 杜绝弹窗重开或切换编辑行时残留上一条记录的 seqId / 附件 / 部门
 */
function resetForm() {
  Object.assign(form, createInitialOfficialWordForm())
  const row = props.row
  if (!row) return
  // 后端 Jackson2Object 全局 null -> ""，一律判非空后回填，严禁裸写 Number(val)
  form.seqId = pickNonEmpty(row.seqId, '')
  form.orgId = pickNonEmpty(row.orgId, '')
  // orgId == 0 时后端 left join sm_org 无匹配、orgName 为 ""（旧 :255-260 列表行原地补丁），
  // 编辑回填必须复用同一兜底，保证只读「部门」框展示企业名（旧 :275-284 整行拷入表单）
  form.orgName = resolveOfficialWordOrgName(row.orgId, row.orgName)
  form.word = pickNonEmpty(row.word, '')
  form.serial = pickNonEmpty(row.serial, '')
}

async function loadOrgOptions() {
  let entId: number | string | undefined
  try {
    const authStore = useAuthStore()
    entId = authStore.userInfo?.entId
  } catch {
    entId = undefined
  }
  orgLoading.value = true
  try {
    const tree = await getOrgTreeApi({ entId })
    // 旧 officialDocument.vue:230-241 只取根节点的 subOrgs 作为部门下拉
    orgOptions.value = buildOrgSelectOptions(tree[0]?.subOrgs)
  } catch {
    orgOptions.value = []
  } finally {
    orgLoading.value = false
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    resetForm()
    void loadOrgOptions()
  }
)

async function handleConfirm() {
  // LI-088：校验未通过严格 return 拦截，严禁继续提交
  const check = validateOfficialWordForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    const payload = buildOfficialWordPayload(form)
    if (isEdit.value) {
      await updateOfficialWordApi(payload)
      ElMessage.success('修改成功')
    } else {
      await saveOfficialWordApi(payload)
      ElMessage.success('保存成功')
    }
    emit('saved')
    visible.value = false
  } catch {
    ElMessage.error(isEdit.value ? '修改失败！' : '保存失败！')
  } finally {
    saving.value = false
  }
}

function handleCancel() {
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="isEdit ? '修改机关代字' : '添加机关代字'"
    width="560px"
    :confirm-loading="saving"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <el-form label-width="110px" class="official-word-form">
      <el-form-item label="部门：" required>
        <el-input v-if="isEdit" :model-value="String(form.orgName ?? '')" readonly />
        <el-select
          v-else
          v-model="form.orgId"
          placeholder="请选择部门"
          :loading="orgLoading"
          class="official-word-select"
        >
          <el-option
            v-for="item in orgOptions"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="代字：" required>
        <el-input v-model="form.word" placeholder="必填" maxlength="50" />
      </el-form-item>

      <el-form-item label="当前顺序号：">
        <el-input v-model="form.serial" placeholder="可不填，默认为'0'" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.official-word-select {
  width: 100%;
}
</style>
