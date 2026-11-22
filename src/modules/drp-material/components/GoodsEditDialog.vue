<script setup lang="ts">
/**
 * 物资新增 / 编辑 / 盘点弹窗（T-0027）
 * 对照旧前端 src/views/drp/drpManage/GoodShopEdit.vue（363 行）与
 * src/views/drp/NewGoodsbaseAdd.vue:92-153（新增弹窗体）
 *
 * 三态（旧 GoodShopEdit.vue 的 editForm 属性 + NewGoodsbaseAdd 的 isEdit）：
 * - add  新增：可填类别/名称/单价/单位/数量/仓库/入库时间/备注/图片
 * - edit 修改：单位与名称只读（旧 :22,30 :readonly="this.editForm"）
 * - check 盘点：仅展示单位与盘点数量（旧 :36-39 physical）
 *
 * LI-102 修复②：旧 NewGoodsbaseAdd.vue:132 与 GoodShopEdit.vue:49 使用
 * <vue-datepicker-local> 且未在 components 中注册，导致入库时间控件无法渲染；
 * 新仓统一使用 <el-date-picker value-format="YYYY-MM-DD">。
 *
 * T-0066 返工项 2（弹窗重开残留展开态）：打开弹窗时先无条件 resetForm()
 * 全量重置（含类别下拉树浮层展开态 treeVisible），再按 edit/check 回填，
 * watch 加 { immediate: true }；严禁仅 add 分支重置导致 edit/check 重开残留。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadRequestOptions } from 'element-plus'
import { uploadAttachmentApi } from '@/api/file'
import {
  fetchGoodsTypeTreeApi,
  type GoodsTypeNode,
  type GoodsbaseItem,
  type GoodsbaseSavePayload,
  type UploadedAttachment
} from '@/api/drp-material'
import { formatDateYmd, formatGoodsTypeTree } from '../composables/drpMaterialPure'
import { useDict } from '@/components/dict/useDict'
import type { GoodsEditDialogMode } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 模式：add 新增 / edit 修改 / check 盘点 */
    mode?: GoodsEditDialogMode
    /** 回填数据（edit/check 模式，GoodsbaseItem 行契约） */
    row?: GoodsbaseItem | null
    /** 仓库名称字典项（entrepot，由外层加载后注入） */
    entrepotList?: Array<{ keyValue: number | string; valueName: string }>
  }>(),
  {
    modelValue: false,
    mode: 'add',
    row: null,
    entrepotList: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', payload: GoodsbaseSavePayload): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => {
  if (props.mode === 'check') return '物资盘点'
  if (props.mode === 'edit') return '修改物资基本信息信息'
  return '新增物资基本信息'
})

/**
 * 三态拆分（旧 NewGoodsbaseAdd.vue 的 isEdit 与 GoodShopEdit.vue 的 editForm 是两套独立语义）：
 * - add   新增：全部字段可编辑
 * - edit  修改（/drp/goodsbaseadd 行「编辑」）：单位与首次录入数量只读，其余可编辑，隐藏图片
 * - check 盘点（/drp/goodMaintain「物资盘点」）：仅物资名称/单位只读 + 盘点数量可编辑
 */
const isAdd = computed(() => props.mode === 'add')
const isEdit = computed(() => props.mode === 'edit')
const isCheck = computed(() => props.mode === 'check')

/** 表单字段值类型：el-input / el-select / el-date-picker 可接受的值域 */
type FieldValue = string | number | null | undefined

interface GoodsEditForm {
  goodsId: FieldValue
  typeId: FieldValue
  typeName: FieldValue
  goodsName: FieldValue
  price: FieldValue
  unit: FieldValue
  num: FieldValue
  physical: FieldValue
  entrepot: FieldValue
  entrepotDate: FieldValue
  remark: FieldValue
}

/**
 * 表单初始值工厂（T-0066 必查⑤）
 * 新增/编辑/盘点弹窗重开必须经此工厂全量重置，
 * 严禁局部 Object.assign 残留上一条记录的主键 ID、图片附件或明细行。
 */
function createInitialForm(): GoodsEditForm {
  return {
    goodsId: '',
    typeId: '',
    typeName: '',
    goodsName: '',
    price: '',
    unit: '',
    num: '',
    physical: '',
    entrepot: '',
    entrepotDate: '',
    remark: ''
  }
}

const form = reactive<GoodsEditForm>(createInitialForm())

const treeVisible = ref(false)
const treeData = ref<GoodsTypeNode[]>([])
const attachs = ref<UploadedAttachment[]>([])
const uploading = ref(false)

const { items: entrepotDict } = useDict('custom', 'entrepot')
const entrepotOptions = computed<Array<{ keyValue: string | number; valueName: string }>>(() => {
  if (props.entrepotList.length) return props.entrepotList
  return entrepotDict.value.map((item) => ({
    keyValue: item.keyValue ?? '',
    valueName: item.valueName ?? ''
  }))
})

async function loadTree() {
  try {
    const res = await fetchGoodsTypeTreeApi()
    const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
    treeData.value = formatGoodsTypeTree(subTypes, true)
  } catch {
    treeData.value = []
  }
}

function resetForm() {
  Object.assign(form, createInitialForm())
  attachs.value = []
  treeVisible.value = false
}

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    // 打开时先无条件全量重置（必查⑤）：严禁仅 add 分支重置，否则新增态点开
    // 类别下拉树取消后，再点行「编辑」重开时类别树浮层仍残留展开态（treeVisible 未复位）
    resetForm()
    if (props.mode !== 'add') {
      const row: GoodsbaseItem = props.row ?? {}
      ;(Object.keys(form) as Array<keyof GoodsEditForm>).forEach((key) => {
        form[key] = row[key] ?? ''
      })
      // 入库时间回填为 YYYY-MM-DD（旧 GoodShopEdit.vue:215 util.format(..., "yyyy-MM-dd")），
      // 以匹配 el-date-picker 的 value-format；后端可能返回时间戳或日期字符串
      if (form.entrepotDate) {
        form.entrepotDate = formatDateYmd(form.entrepotDate)
      }
      if (props.mode === 'check') {
        form.physical = ''
      }
      // 复制而非引用行数据附件数组，避免删除附件时反向污染列表行（必查⑤）
      attachs.value = Array.isArray(row.fileInfos) ? [...row.fileInfos] : []
    }
    if (!treeData.value.length) void loadTree()
  },
  { immediate: true }
)

function onTreeNodeClick(node: GoodsTypeNode) {
  form.typeName = node.typeName
  form.typeId = node.typeId
  treeVisible.value = false
}

/** 上传文件（对齐 el-upload 的 UploadRequestHandler 契约） */
async function onImport(options: UploadRequestOptions & { raw?: File }) {
  const raw = options?.raw
  if (!raw) return
  uploading.value = true
  try {
    const uploaded = await uploadAttachmentApi(raw)
    if (Array.isArray(uploaded) && uploaded.length) {
      attachs.value = attachs.value.concat(uploaded)
    }
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    uploading.value = false
  }
}

function removeAttach(index: number) {
  attachs.value.splice(index, 1)
}

/** 提交前校验（旧 NewGoodsbaseAdd.vue:533 validateForm 与 GoodShopEdit.vue:277 validateForm 同源） */
function validate(): string {
  // 盘点态仅校验盘点数量（类别/名称/单价均由行数据回填，旧表单虽标记 required 但字段已隐藏）
  if (isCheck.value) {
    if (form.physical === '' || form.physical === null || form.physical === undefined) {
      return '请输入盘点数量'
    }
    return ''
  }
  // 新增/编辑态：类别、名称、单价必填（旧 form 的 rules: 'required' 三项）
  if (!form.typeName) return '商品类别不能为空'
  if (!form.goodsName) return '商品名称不能为空'
  if (form.price === '' || form.price === null || form.price === undefined) {
    return '商品单价不能为空'
  }
  return ''
}

function onConfirm() {
  const message = validate()
  if (message) {
    ElMessage.warning(message)
    return
  }
  // 显式组装载荷：字段与 GoodsbaseSavePayload 逐一对应，空值归一为空串
  // （与旧 onOk:541-548 将 form 全量字段遍历进 dataInfo 的行为一致）；
  // 文本字段经 String() 归一，数值/主键/日期字段保留 number | string 形态
  const payload: GoodsbaseSavePayload = {
    goodsId: form.goodsId ?? '',
    typeId: form.typeId ?? '',
    typeName: String(form.typeName ?? ''),
    goodsName: String(form.goodsName ?? ''),
    price: form.price ?? '',
    unit: String(form.unit ?? ''),
    num: form.num ?? '',
    physical: form.physical ?? '',
    entrepot: String(form.entrepot ?? ''),
    entrepotDate: form.entrepotDate ?? '',
    remark: String(form.remark ?? '')
  }
  if (props.mode !== 'check') {
    payload.fileInfos = attachs.value
  }
  emit('confirm', payload)
  visible.value = false
}

function onCancel() {
  emit('cancel')
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="620px"
    :show-cancel="true"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <el-form label-width="110px">
      <!-- 物资类别：仅盘点态隐藏（旧 NewGoodsbaseAdd.vue:100 常显；GoodShopEdit.vue:10-18 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="物资类别：" required>
        <span class="category-text" @click="treeVisible = !treeVisible">
          {{ form.typeName || '点击选择物资类别' }}
        </span>
        <div v-if="treeVisible" class="tree-box">
          <el-tree
            :data="treeData"
            node-key="typeId"
            :props="{ children: 'children', label: 'title' }"
            :expand-on-click-node="false"
            default-expand-all
            @node-click="onTreeNodeClick"
          />
        </div>
      </el-form-item>

      <!-- 物资名称：新增/编辑态可改，盘点态只读（旧 NewGoodsbaseAdd.vue:108-109 无 readonly；
           GoodShopEdit.vue:20-23 :readonly="editForm"） -->
      <el-form-item label="物资名称：" required>
        <el-input
          v-model="form.goodsName"
          :readonly="isCheck"
          maxlength="50"
          placeholder="请输入物资名称"
        />
      </el-form-item>

      <!-- 单价：盘点态隐藏（旧 NewGoodsbaseAdd.vue:111-114 常显；GoodShopEdit.vue:24-27 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="单价：" required>
        <el-input v-model="form.price" type="number" maxlength="50" placeholder="请输入单价" />
      </el-form-item>

      <!-- 单位：编辑/盘点态只读（旧 NewGoodsbaseAdd.vue:117 :readonly="isEdit"；
           GoodShopEdit.vue:28-31 :readonly="editForm"） -->
      <el-form-item label="单位：">
        <el-input v-model="form.unit" :readonly="!isAdd" maxlength="50" placeholder="请输入单位" />
      </el-form-item>

      <!-- 首次录入数量：盘点态隐藏；编辑态只读（旧 NewGoodsbaseAdd.vue:119-122 :readonly="isEdit"；
           GoodShopEdit.vue:32-35 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="首次录入数量：">
        <el-input
          v-model="form.num"
          type="number"
          :readonly="isEdit"
          maxlength="50"
          placeholder="请输入首次录入数量"
        />
      </el-form-item>

      <!-- 盘点数量：仅盘点态展示（旧 GoodShopEdit.vue:36-39 v-show="editForm"） -->
      <el-form-item v-if="isCheck" label="盘点数量：">
        <el-input
          v-model="form.physical"
          type="number"
          maxlength="50"
          placeholder="请输入盘点数量"
        />
      </el-form-item>

      <!-- 仓库名称：盘点态隐藏（旧 NewGoodsbaseAdd.vue:127-130 常显；GoodShopEdit.vue:40-47 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="仓库名称：" required>
        <el-select v-model="form.entrepot" placeholder="请选择仓库">
          <el-option
            v-for="(item, index) in entrepotOptions"
            :key="index"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </el-form-item>

      <!-- 入库时间：盘点态隐藏（旧 NewGoodsbaseAdd.vue:131-135 常显；GoodShopEdit.vue:48-52 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="入库时间：">
        <el-date-picker
          v-model="form.entrepotDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="入库时间"
          clearable
        />
      </el-form-item>

      <!-- 备注：盘点态隐藏（旧 NewGoodsbaseAdd.vue:136-139 常显；GoodShopEdit.vue:53-56 v-show="!editForm"） -->
      <el-form-item v-if="!isCheck" label="备注：">
        <el-input v-model="form.remark" maxlength="50" />
      </el-form-item>

      <!-- 物资图片：仅新增态展示（旧 NewGoodsbaseAdd.vue:140 v-show="!isEdit"；
           GoodShopEdit.vue:57 v-show="!editForm"） -->
      <el-form-item v-if="isAdd" label="物资图片：">
        <el-upload :auto-upload="true" :show-file-list="false" :http-request="onImport" multiple>
          <el-button size="small" :loading="uploading">上传图片(单张)</el-button>
        </el-upload>
        <div v-for="(item, index) in attachs" :key="index" class="file-item">
          <span class="file-name">{{ item.fileName }}</span>
          <el-button link type="primary" @click="removeAttach(index)">删除</el-button>
        </div>
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.category-text {
  display: inline-block;
  min-width: 200px;
  padding: 6px 11px;
  font-size: var(--font-size-small);
  color: var(--readonly-text);
  background-color: var(--input-readonly-bg);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  cursor: pointer;
}

.tree-box {
  position: absolute;
  z-index: 10;
  width: 320px;
  max-height: 300px;
  overflow: auto;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-input);
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}

.file-name {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
