<script setup lang="ts">
/**
 * 签章主体新增/编辑弹窗（T-0029，签章主体设置页）
 * 对照旧前端：src/views/signatureManagement/EntitySetting.vue:32-84,223-244
 * 落实：仅表单校验通过且保存接口成功后才关闭弹窗（旧 onAddEntityOk 无校验直接提交）；
 *       编辑态凭 seqId 判断（旧版新增/编辑均走 save，后端凭 seqId 分流）；
 *       修正旧弹窗标题与账号ID占位文案的复制残留（旧标题恒为"添加印章"、账号ID占位"请输入印章编号"，
 *       按 D17 文案笔误修复先例处理已在核对表登记）；
 *       LI-107 裁定口径（docs/legacy-issues.md:147、docs/tasks/T-0065.md:85）：
 *       标题按主键区分「新增签章主体/编辑签章主体」（严禁误写为"新增印章"）
 * 弹窗约定：OaDialog 默认 teleport 挂载至 document.body（T-0065 清除内联 append-to-body=false），
 *       校验采用纯函数 + ElMessage.warning；重开时经 createEntityForm() 全量重置表单
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { saveEntityApi, type EntitySettingItem } from '@/api/signature'
import {
  buildEntitySavePayload,
  createEntityForm,
  isValidSeqId,
  validateEntityForm
} from '../composables/signaturePure'
import { type EntityFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的签章主体行；为空表示新增 */
    entity?: EntitySettingItem | null
  }>(),
  {
    entity: null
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

/** 是否编辑态（凭主键 seqId 判断；铁律④：isValidSeqId 显式判定，空串视为新增态） */
const isEdit = computed(() => isValidSeqId(props.entity?.seqId))

// LI-107 裁定口径（docs/legacy-issues.md:147、docs/tasks/T-0065.md:85）：新增态标题为「新增签章主体」
const dialogTitle = computed(() => (isEdit.value ? '编辑签章主体' : '新增签章主体'))

/** 表单模型（编辑态整行回填，新增态经 createEntityForm() 全量重置） */
const form = reactive<EntityFormModel>(createEntityForm())

/** 保存中（按钮 loading） */
const saving = ref(false)

watch(
  () => [props.modelValue, props.entity],
  () => {
    if (!props.modelValue) return
    if (props.entity) {
      form.orgId = props.entity.orgId ?? ''
      form.orgName = props.entity.orgName ?? ''
      form.transactorName = props.entity.transactorName ?? ''
      form.transactorPhone = props.entity.transactorPhone ?? ''
      form.remark = props.entity.remark ?? ''
    } else {
      // 铁律⑤：全量重置，杜绝残留上一主体的主键、账号ID与备注
      Object.assign(form, createEntityForm())
    }
  },
  { immediate: true }
)

/** 提交：纯函数校验通过 → save（后端凭 seqId 分流增改）→ 成功后才关窗并刷新列表 */
async function handleSubmit() {
  const check = validateEntityForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await saveEntityApi(buildEntitySavePayload(form, props.entity?.seqId ?? null))
    ElMessage.success(isEdit.value ? '签章主体信息修改成功!' : '新建签章主体信息成功!')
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
    width="640px"
    :confirm-loading="saving"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="120px">
      <el-form-item label="账号ID：">
        <el-input v-model.trim="form.orgId" placeholder="请输入账号ID 选填" />
      </el-form-item>
      <el-form-item label="主体名称：" required>
        <el-input v-model.trim="form.orgName" placeholder="请输入主体名称 必填" />
      </el-form-item>
      <el-form-item label="经办人：" required>
        <el-input v-model.trim="form.transactorName" placeholder="请输入经办人姓名 必填" />
      </el-form-item>
      <el-form-item label="经办人电话：" required>
        <el-input v-model.trim="form.transactorPhone" placeholder="请输入经办人电话 必填" />
      </el-form-item>
      <el-form-item label="备注说明：">
        <el-input
          v-model.trim="form.remark"
          type="textarea"
          :rows="2"
          placeholder="请输入备注 选填"
        />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
