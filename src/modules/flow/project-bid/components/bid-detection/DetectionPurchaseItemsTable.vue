<script setup lang="ts">
/**
 * 检测采购物品明细表与新增/修改弹窗
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - detectionPurchase.vue:90-128（表格：序号/拟采购物品/单价/数量/总额/操作 + 添加按钮）
 * - :131-157（新增检测采购物品弹窗：purchaseName/price/num/account 四项）
 * - :463-497（onEditOk：校验 → 修改行原位更新 / 新增 push）
 * - :502-524（onAdd 重置、onEdit 回填、onDelete 确认后删除）
 */
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { DetectionOsItem } from '../../composables/useDetectionPurchaseForm'
import { validateDetectionPurchaseItem } from '../../utils/bidDetectionPure'

const props = withDefaults(
  defineProps<{
    items: DetectionOsItem[]
    isFormEdit: boolean
  }>(),
  {
    items: () => [],
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'confirm', payload: { index: number | null; values: DetectionOsItem }): void
  (e: 'remove', index: number): void
}>()

/** 弹窗显隐（旧 isEdit） */
const dialogVisible = ref(false)
/** 编辑行下标（旧 editRow，null 为新增） */
const editIndex = ref<number | null>(null)

/** 弹窗草稿（旧 addForm） */
const draft = reactive({
  purchaseName: '',
  price: '',
  num: '',
  account: ''
})

/** 打开新增（旧 onAdd：清空草稿） */
function openAdd() {
  editIndex.value = null
  draft.purchaseName = ''
  draft.price = ''
  draft.num = ''
  draft.account = ''
  dialogVisible.value = true
}

/** 打开修改（旧 onEdit：回填当前行） */
function openEdit(index: number) {
  editIndex.value = index
  const row = props.items[index]
  draft.purchaseName = row?.purchaseName ?? ''
  draft.price = row?.price ?? ''
  draft.num = row?.num ?? ''
  draft.account = row?.account ?? ''
  dialogVisible.value = true
}

/** 弹窗确定（旧 onEditOk：先校验后回抛，校验失败保持弹窗打开） */
function onDialogConfirm() {
  const result = validateDetectionPurchaseItem({ ...draft })
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }
  emit('confirm', {
    index: editIndex.value,
    values: {
      purchaseName: draft.purchaseName,
      price: draft.price,
      num: draft.num,
      account: draft.account
    }
  })
  dialogVisible.value = false
}

function onDialogCancel() {
  dialogVisible.value = false
}

defineExpose({ dialogVisible })
</script>

<template>
  <div class="detection-items-table">
    <div class="table-toolbar">
      <el-button v-if="isFormEdit" type="primary" plain size="small" @click="openAdd">
        添加
      </el-button>
    </div>

    <el-table :data="items" stripe border size="small" class="items-table">
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column
        prop="purchaseName"
        label="拟采购物品"
        min-width="180"
        show-overflow-tooltip
      />
      <el-table-column prop="price" label="单价" min-width="100" />
      <el-table-column prop="num" label="数量" min-width="90" />
      <el-table-column prop="account" label="总额" min-width="100" />
      <el-table-column v-if="isFormEdit" label="操作" width="140" align="center">
        <template #default="{ $index }">
          <el-button type="primary" size="small" @click="openEdit($index)">修改</el-button>
          <el-button type="danger" size="small" @click="emit('remove', $index)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <span class="empty-tip">暂无采购明细</span>
      </template>
    </el-table>

    <el-dialog
      v-model="dialogVisible"
      title="新增检测采购物品"
      width="480px"
      destroy-on-close
      class="detection-item-dialog"
      @close="onDialogCancel"
    >
      <el-form label-width="90px" class="item-form">
        <el-form-item label="拟采购物品：" required>
          <el-input v-model="draft.purchaseName" maxlength="50" placeholder="请输入拟采购物品" />
        </el-form-item>
        <el-form-item label="单价：">
          <el-input v-model="draft.price" maxlength="30" placeholder="请输入单价" />
        </el-form-item>
        <el-form-item label="数量：" required>
          <el-input v-model="draft.num" type="number" placeholder="请输入数量" />
        </el-form-item>
        <el-form-item label="金额：" required>
          <el-input v-model="draft.account" type="number" placeholder="请输入金额" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="onDialogCancel">取消</el-button>
        <el-button type="primary" @click="onDialogConfirm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.detection-items-table {
  width: 100%;
}

.table-toolbar {
  margin-bottom: 10px;
}

.items-table {
  width: 100%;
}

.empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
