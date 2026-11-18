<script setup lang="ts">
/**
 * 印章新增/编辑弹窗（T-0029，印章设置页）
 * 对照旧前端：src/views/signatureManagement/SealSetting.vue:70-131,331-352
 * 落实：仅表单校验通过且保存接口成功后才关闭弹窗（旧 onAddSealOk 无校验直接提交）；
 *       编辑态凭 seqId 判断（旧版新增/编辑均走 save，后端凭 seqId 分流）
 * 弹窗约定：OaDialog 默认 teleport 挂载至 document.body（T-0065 清除内联 append-to-body=false），
 *       校验采用纯函数 + ElMessage.warning；重开时经 createSealForm() 全量重置表单
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { saveSealApi, type SealSettingItem } from '@/api/signature'
import {
  buildSealSavePayload,
  createSealForm,
  validateSealForm
} from '../composables/signaturePure'
import { SEAL_TYPE_OPTIONS, type SealFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的印章行；为空表示新增 */
    seal?: SealSettingItem | null
  }>(),
  {
    seal: null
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

/** 是否编辑态（凭主键 seqId 判断） */
const isEdit = computed(() => Boolean(props.seal?.seqId))

const dialogTitle = computed(() => (isEdit.value ? '编辑印章' : '添加印章'))

/** 表单模型（编辑态整行回填，新增态经 createSealForm() 全量重置；关联主体输入框复刻旧版自由文本形态） */
const form = reactive<SealFormModel>(createSealForm())

/** 保存中（按钮 loading） */
const saving = ref(false)

watch(
  () => [props.modelValue, props.seal],
  () => {
    if (!props.modelValue) return
    if (props.seal) {
      form.sealCode = props.seal.sealCode ?? ''
      form.sealName = props.seal.sealName ?? ''
      form.sealType = props.seal.sealType ?? ''
      form.ownershipOfSeal = props.seal.ownershipOfSeal ?? ''
      form.relevanceEntity = props.seal.relevanceEntity ?? ''
      form.remark = props.seal.remark ?? ''
    } else {
      // 铁律⑤：全量重置，杜绝残留上一印章的主键、关联主体与备注
      Object.assign(form, createSealForm())
    }
  },
  { immediate: true }
)

/** 提交：纯函数校验通过 → save（后端凭 seqId 分流增改）→ 成功后才关窗并刷新列表 */
async function handleSubmit() {
  const check = validateSealForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await saveSealApi(buildSealSavePayload(form, props.seal?.seqId ?? null))
    ElMessage.success(isEdit.value ? '印章信息修改成功!' : '新建印章信息成功!')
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
      <el-form-item label="印章编号：" required>
        <el-input v-model.trim="form.sealCode" placeholder="请填入印章编号" />
      </el-form-item>
      <el-form-item label="印章名称：" required>
        <el-input v-model.trim="form.sealName" placeholder="请填入印章名称" />
      </el-form-item>
      <el-form-item label="印章分类：">
        <el-select v-model="form.sealType" placeholder="请选择印章分类" class="dialog-select">
          <el-option
            v-for="item in SEAL_TYPE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="所属公司/项目：">
        <el-input v-model.trim="form.ownershipOfSeal" placeholder="请填入印章所属公司/项目" />
      </el-form-item>
      <el-form-item label="关联主体：">
        <el-input v-model="form.relevanceEntity" placeholder="请通过「关联签章主体」选择" />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model.trim="form.remark" type="textarea" :rows="2" placeholder="请填入备注" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.dialog-select {
  width: 100%;
}
</style>
