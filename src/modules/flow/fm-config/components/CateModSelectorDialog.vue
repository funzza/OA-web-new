<script setup lang="ts">
/**
 * 从流程类型模板库中添加流程类型（双表选择弹窗）
 * 对照旧前端：src/views/flow/form/fm_config/fm_cate/CateModSelector.vue:1-269
 * 修复 LI-079③：未勾选任何模板点确定时提示"请至少选择一条模板记录"并拦截提交，
 * 严禁向后端发送空串 cateModIds: ""
 */
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addFlowCateFromModApi,
  listCanAddWfCateModApi,
  type FlowCateModItem
} from '@/api/flow/fmConfig'
import { buildCateModIds, resolveCateIconClass } from '../composables/fmConfigPure'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 流程类型模板库全量列表（对照旧 flowCateModList） */
const modList = ref<FlowCateModItem[]>([])
/** 本次已选列表（对照旧 flowCateList） */
const selectedList = ref<FlowCateModItem[]>([])
const submitLoading = ref(false)

/** 待选列表：模板库中排除已选（按 cateModId，对照旧 unSelectedLists） */
const unSelectedList = computed<FlowCateModItem[]>(() => {
  if (!modList.value.length) return []
  if (!selectedList.value.length) return modList.value
  return modList.value.filter(
    (mod) => !selectedList.value.some((sel) => String(sel.cateModId) === String(mod.cateModId))
  )
})

/** 打开弹窗时重置已选并加载可添加的流程类型模板列表 */
function openSelector(): void {
  selectedList.value = []
  listCanAddWfCateModApi()
    .then((res) => {
      modList.value = Array.isArray(res) ? res : []
    })
    .catch(() => {
      modList.value = []
    })
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      openSelector()
    } else {
      selectedList.value = []
    }
  }
)

// 兼容直接以打开态挂载（如单测直挂）：此时 watch 不触发，需主动加载
onMounted(() => {
  if (props.modelValue) openSelector()
})

/** 右移：选择流程类型模板 */
function onSelect(row: FlowCateModItem): void {
  selectedList.value.push(row)
}

/** 左移：取消选择 */
function onUnselect(row: FlowCateModItem): void {
  selectedList.value = selectedList.value.filter(
    (item) => String(item.cateModId) !== String(row.cateModId)
  )
}

/** 确定：去重拼接 cateModIds 并提交（LI-079③ 空选拦截） */
async function onConfirm(): Promise<void> {
  const result = buildCateModIds(selectedList.value)
  if (!result.ok) {
    ElMessage.warning(result.message)
    return
  }
  submitLoading.value = true
  try {
    await addFlowCateFromModApi({ cateModIds: result.ids })
    ElMessage.success('添加成功！')
    emit('saved')
    visible.value = false
  } catch {
    // 异常提示已由 http 拦截器统一处理
  } finally {
    submitLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="从流程类型库中添加"
    width="760px"
    :confirm-loading="submitLoading"
    @confirm="onConfirm"
  >
    <div class="selector-head">
      <span>待选类型</span>
      <span>已选类型</span>
    </div>
    <div class="selector-body">
      <div class="selector-col">
        <el-table
          :data="unSelectedList"
          border
          max-height="360"
          empty-text="流程类型模板数据已被您选完。"
        >
          <el-table-column label="图标" width="70" align="center">
            <template #default="{ row }">
              <i
                v-if="resolveCateIconClass(row.cateIcon)"
                :class="resolveCateIconClass(row.cateIcon)"
              ></i>
              <span v-else class="icon-empty">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="cateName" label="类型名称" min-width="140" show-overflow-tooltip />
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="onSelect(row)">添加</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <div class="selector-col">
        <el-table
          :data="selectedList"
          border
          max-height="360"
          empty-text="您本次还没有选择流程类型。"
        >
          <el-table-column label="图标" width="70" align="center">
            <template #default="{ row }">
              <i
                v-if="resolveCateIconClass(row.cateIcon)"
                :class="resolveCateIconClass(row.cateIcon)"
              ></i>
              <span v-else class="icon-empty">—</span>
            </template>
          </el-table-column>
          <el-table-column prop="cateName" label="类型名称" min-width="140" show-overflow-tooltip />
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ row }">
              <el-button link type="danger" @click="onUnselect(row)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.selector-head {
  display: flex;
  justify-content: space-between;
  padding: 4px 0 10px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);

  span {
    flex: 1;
    text-align: center;
  }
}

.selector-body {
  display: flex;
  gap: 12px;

  .selector-col {
    flex: 1;
    min-width: 0;
  }
}

.icon-empty {
  color: var(--muted);
}
</style>
