<script setup lang="ts">
/**
 * 企业管理员配置弹窗（分配账号）
 * 对照旧前端：src/views/system/open/EntAdminConfig.vue:1-192
 * LI-075：① 修复旧 EntAdminConfig.vue:68-69 将 this.formFields.shortName 误写为 this.formatField.shortName
 *           导致的标题取值错误；② 企业未设置管理员时账号默认取 `${shortName}_admin`、姓名默认取
 *           `${shortName}管理员`（纯函数 buildDefaultAdminLoginName/buildDefaultAdminUserName）
 * 接口契约：后端 EntController.java:59-68 仅接收 { entId, loginCode }，账号与姓名均由服务端派生
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { assignEntUserApi, type SmEntItem } from '@/api/system/entConfig'
import { buildDefaultAdminLoginName, buildDefaultAdminUserName } from '../composables/entConfigPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待分配账号的企业行 */
    entRow?: SmEntItem | null
  }>(),
  { entRow: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const loginCode = ref('')
const saveLoading = ref(false)

/** 弹窗标题：修复旧代码 formatField/shortName 属性名笔误（LI-075） */
const dialogTitle = computed(() => {
  const row = props.entRow
  const name = row && (row.fullName || row.shortName)
  return name ? `分配账号【${name}】` : '分配账号'
})

/** 是否尚未设置管理员 */
const isUnassigned = computed(() => Boolean(props.entRow) && !props.entRow?.entLoginCode)

/** 未设置管理员时的默认账号与姓名提示 */
const defaultLoginName = computed(() => buildDefaultAdminLoginName(props.entRow?.shortName))
const defaultUserName = computed(() => buildDefaultAdminUserName(props.entRow?.shortName))

/** 打开时回填账号：已设置用原账号，未设置用默认生成账号（LI-075） */
watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    const row = props.entRow
    loginCode.value = row?.entLoginCode || buildDefaultAdminLoginName(row?.shortName)
  },
  { immediate: true }
)

/** 提交分配账号 */
async function handleConfirm() {
  const row = props.entRow
  if (!row || !row.entId) {
    ElMessage.warning('未获取到您选择的企业,请重新选择！')
    return
  }
  if (!String(loginCode.value ?? '').trim()) {
    ElMessage.warning('管理员账号必填')
    return
  }
  saveLoading.value = true
  try {
    await assignEntUserApi({ entId: row.entId, loginCode: String(loginCode.value).trim() })
    ElMessage.success('操作成功！')
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    // 账号已存在等错误由拦截器统一提示，保持弹窗打开
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="dialogTitle"
    width="520px"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="130px" class="ent-admin-form">
      <el-form-item label="系统管理员账号：" required>
        <el-input v-model="loginCode" placeholder="系统管理员账号,必填" maxlength="50" />
      </el-form-item>
      <div v-if="isUnassigned" class="default-tip">
        该企业尚未设置管理员，已按企业简称生成默认账号【{{ defaultLoginName }}】（管理员姓名：{{
          defaultUserName
        }}），可自行修改。
      </div>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.ent-admin-form {
  padding-top: 12px;
}

.default-tip {
  margin-top: 4px;
  padding: 8px 12px;
  border-radius: var(--radius-input);
  background-color: var(--blue-pale);
  color: var(--muted);
  font-size: var(--font-size-mini);
  line-height: var(--line-height-base);
}
</style>
