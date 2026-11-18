<script setup lang="ts">
/**
 * 入库退货 / 出库退货编辑弹窗（T-0027）
 * 对照旧前端 src/views/drp/StoreRecord.vue:115-145（两个退货弹窗）与
 * :592-699（onInUpdate / onOutUpdate / checkInUpdate / checkOutUpdate）
 *
 * 旧缺陷：StoreRecord.vue 的 @cancel 绑定 outUpdateCancel / inUpdateCancel，
 * 但两个方法均未定义，点击取消即抛错；新仓由 OaDialog 统一处理取消行为。
 * 校验规则与旧逐字一致：备注必填、退货数量 1~maxReturnValue。
 *
 * T-0066：
 * - 弹窗移除内联挂载属性（appendToBody=false），改由默认 teleport 渲染，
 *   防 SPA 切路由时 Element Plus 空指针锁死 router-view；
 * - row 由索引签名敞口类型收敛为 StoreRecordTableRow（真实字段类型）；
 * - 每次打开经 createInitialForm() 全量重置，杜绝上一条记录的主键/备注残留（必查⑤）；
 * - 可退数量用 toCount 显式判空，防空串被 Number("") 变 0（必查④）。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { InStoreReturnPayload, OutStoreReturnPayload } from '@/api/drp-material'
import { buildReturnNote, validateReturnNum } from '../composables/drpMaterialPure'
import { toCount, type StoreRecordTableRow } from '../composables/useStoreRecord'
import type { ReturnEditMode } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** in 入库退货 / out 出库退货 */
    mode?: ReturnEditMode
    /** 回填数据（出入库记录行） */
    row?: StoreRecordTableRow | null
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

/** 弹窗初始态：每次打开全量重置，禁局部赋值残留（必查⑤） */
function createInitialForm(): ReturnEditForm {
  return {
    goodsId: '',
    inStoreId: '',
    outStoreId: '',
    goodsName: '',
    num: '',
    neckNum: '',
    remark: '',
    note: ''
  }
}

const form = reactive<ReturnEditForm>(createInitialForm())

/** 退货数量上限提示（旧 returnNote） */
const returnNote = ref('')
const returnUnit = ref('')
const maxReturnValue = ref<number | string>('')

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    // 全量重置后再回填，杜绝上一条记录的主键与文本残留
    Object.assign(form, createInitialForm())
    const row = props.row
    if (row) {
      form.goodsId = row.goodsId ?? ''
      form.inStoreId = row.inStoreId ?? ''
      form.outStoreId = row.outStoreId ?? ''
      form.goodsName = row.goodsName ?? ''
    }
    // 旧 onInUpdate:604-605 / onOutUpdate:622-623：清空退货数量与备注
    form.num = ''
    form.neckNum = ''
    form.remark = ''
    form.note = ''
    // 旧 :601-603 / :619-621：可退数量 = 原数量 + 已退货数量（退货记录 num 为负）
    const base = isIn.value ? row?.num : row?.neckNum
    maxReturnValue.value = toCount(base) + toCount(row?.returnNum)
    returnUnit.value = String(row?.unit ?? '')
    returnNote.value = buildReturnNote(maxReturnValue.value, returnUnit.value)
  },
  { immediate: true }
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
    })
  } else {
    emit('confirm', {
      goodsId: form.goodsId,
      outStoreId: form.outStoreId,
      goodsName: form.goodsName,
      neckNum: form.neckNum,
      note: form.note
    })
  }
  visible.value = false
}
</script>

<template>
  <OaDialog v-model="visible" :title="title" width="520px" @confirm="onConfirm">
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
