<script setup lang="ts">
/**
 * 入库退货 / 出库退货编辑弹窗（T-0027）
 * 对照旧前端 src/views/drp/StoreRecord.vue:115-145（两个退货弹窗）与
 * :592-699（onInUpdate / onOutUpdate / checkInUpdate / checkOutUpdate）
 *
 * 旧缺陷：StoreRecord.vue 的 @cancel 绑定 outUpdateCancel / inUpdateCancel，
 * 但两个方法均未定义，点击取消即抛错；新仓统一实现取消行为。
 * 校验规则与旧逐字一致：备注必填、退货数量 1~maxReturnValue。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { InStoreReturnPayload, OutStoreReturnPayload } from '@/api/drp-material'
import { buildReturnNote, validateReturnNum } from '../composables/drpMaterialPure'
import type { ReturnEditMode } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** in 入库退货 / out 出库退货 */
    mode?: ReturnEditMode
    /** 回填数据 */
    row?: Record<string, unknown> | null
  }>(),
  {
    modelValue: false,
    mode: 'in',
    row: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', payload: InStoreReturnPayload | OutStoreReturnPayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const isIn = computed(() => props.mode === 'in')
const title = computed(() => (isIn.value ? '物资入库退货编辑' : '物资出库退货编辑'))

/** 退货编辑表单（旧 inUpdateForm / outUpdateForm 字段并集） */
interface ReturnEditForm {
  goodsId: number | string
  inStoreId: number | string
  outStoreId: number | string
  goodsName: string
  num: number | string
  neckNum: number | string
  remark: string
  note: string
}

const form = reactive<ReturnEditForm>({
  goodsId: '',
  inStoreId: '',
  outStoreId: '',
  goodsName: '',
  num: '',
  neckNum: '',
  remark: '',
  note: ''
})

/** 退货数量上限提示（旧 returnNote） */
const returnNote = ref('')
const returnUnit = ref('')
const maxReturnValue = ref<number | string>('')

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    const row = props.row ?? {}
    ;(Object.keys(form) as Array<keyof ReturnEditForm>).forEach((key) => {
      ;(form[key] as number | string) = (row[key] ?? '') as number | string
    })
    // 旧 onInUpdate:604-605 / onOutUpdate:622-623：清空退货数量与备注
    form.num = ''
    form.neckNum = ''
    form.remark = ''
    form.note = ''
    const base = isIn.value ? Number(row.num ?? 0) : Number(row.neckNum ?? 0)
    const returned = Number(row.returnNum ?? 0)
    maxReturnValue.value = base + returned
    returnUnit.value = String(row.unit ?? '')
    returnNote.value = buildReturnNote(maxReturnValue.value, returnUnit.value)
  }
)

/** 校验（旧 checkInUpdate / checkOutUpdate） */
function validate(): boolean {
  const noteValue = isIn.value ? form.remark : form.note
  if (noteValue === '') {
    ElMessage.error('请检查是否填写备注！')
    return false
  }
  const numValue = isIn.value ? form.num : form.neckNum
  const check = validateReturnNum(numValue, maxReturnValue.value)
  if (!check.valid) {
    ElMessage.error(
      `原${isIn.value ? '入库' : '出库'}记录(减去退货)为${maxReturnValue.value}${returnUnit.value},请检查你所填写的退货数量！`
    )
    return false
  }
  return true
}

function onConfirm() {
  if (!validate()) return
  if (isIn.value) {
    emit('confirm', {
      goodsId: form.goodsId,
      inStoreId: form.inStoreId,
      goodsName: form.goodsName,
      num: form.num,
      remark: form.remark
    } as InStoreReturnPayload)
  } else {
    emit('confirm', {
      goodsId: form.goodsId,
      outStoreId: form.outStoreId,
      goodsName: form.goodsName,
      neckNum: form.neckNum,
      note: form.note
    } as OutStoreReturnPayload)
  }
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="520px"
    :append-to-body="false"
    @confirm="onConfirm"
  >
    <el-form label-width="110px">
      <el-form-item label="商品名称：">
        <el-input v-model="form.goodsName" readonly />
      </el-form-item>
      <el-form-item label="退货数量：">
        <el-input v-if="isIn" v-model="form.num" type="number" :placeholder="returnNote" />
        <el-input v-else v-model="form.neckNum" type="number" :placeholder="returnNote" />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-if="isIn" v-model="form.remark" placeholder="请填写备注备忘" />
        <el-input v-else v-model="form.note" placeholder="请填写备注备忘" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
