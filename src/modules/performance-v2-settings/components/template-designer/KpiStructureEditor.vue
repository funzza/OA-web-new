<template>
  <!-- KPI 结构化编辑区（T-0041，D13 路线 A；替代旧 vendored 设计器画布） -->
  <div class="kpi-structure-editor">
    <div class="kpi-toolbar">
      <span class="kpi-summary">
        KPI 指标行：{{ rows.length }} 条（业务字段合计 {{ 4 * rows.length + 14 }} 个 = 4n+14）
      </span>
      <el-button size="small" :icon="Plus" type="primary" plain @click="addRow">
        新增指标行
      </el-button>
    </div>
    <el-table :data="rows" border size="small" class="kpi-table" empty-text="暂无 KPI 指标行">
      <el-table-column label="序号" width="70">
        <template #default="{ $index }">{{ $index + 1 }}</template>
      </el-table-column>
      <el-table-column label="指标名称" min-width="200">
        <template #default="{ row }">
          <el-input v-model="row.name" size="small" @input="onEdit"></el-input>
        </template>
      </el-table-column>
      <el-table-column label="权重" width="140">
        <template #default="{ row }">
          <el-input v-model="row.weight" size="small" @input="onEdit"></el-input>
        </template>
      </el-table-column>
      <el-table-column label="考核标准" min-width="240">
        <template #default="{ row }">
          <el-input
            v-model="row.standard"
            size="small"
            type="textarea"
            :rows="2"
            @input="onEdit"
          ></el-input>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150">
        <template #default="{ $index }">
          <el-button
            link
            type="primary"
            size="small"
            :disabled="$index === 0"
            @click="moveUp($index)"
          >
            上移
          </el-button>
          <el-button
            link
            type="primary"
            size="small"
            :disabled="$index === rows.length - 1"
            @click="moveDown($index)"
          >
            下移
          </el-button>
          <el-button link size="small" class="danger-text" @click="removeRow($index)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="structureError" class="kpi-structure-error">{{ structureError }}</p>
    <p class="kpi-hint">
      结构为 KPI_ADJUSTMENT_V1 固定骨架：每行生成「指标描述行 + 4 个绑定字段行」
      （自评/完成情况/负责人评分/负责人评分说明）；14 个固定绑定字段与表头、
      小计、总计由结构自动生成，不可编辑。权重为文本占位，后端保存期校验 declaredKpiTotal 恒为 100。
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * KPI 结构化编辑区（T-0041，D13 路线 A）
 *
 * 替代旧 vendored `v-form-designer` 的自由画布（LI-045/LI-119：3.05MB 定制
 * Vue2 UMD 无法在 Vue 3 复用，任务卡 §5.1 明令不做自由拖拽、不迁 UMD、不引入
 * vform3-builds）。可编辑面严格收敛为任务卡授权范围：KPI 行增删、上下移与
 * 三文本编辑（指标名称/权重/考核标准）；序号由位置自动生成。
 */
import { ref, watch } from 'vue'
import type { Ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'

/** 单行结构化配置 */
export interface KpiRow {
  name: string
  weight: string
  standard: string
}

const props = defineProps<{
  /** 结构化配置（父级持有，编辑后整体回传） */
  structure: { kpiRows: KpiRow[] }
  /** 结构自检失败文案（保存前即时反馈） */
  structureError: string | null
}>()

const emit = defineEmits<{
  (e: 'change', structure: { kpiRows: KpiRow[] }): void
}>()

/** 本地可编辑副本（深拷贝，避免直接改父级对象） */
const rows: Ref<KpiRow[]> = ref(props.structure.kpiRows.map((row) => ({ ...row })))

/**
 * B5：本地副本跟随父级结构的**外部载入**同步。
 *
 * 旧实现只在 setup 时深拷贝一次：而权威详情 GET（编辑/复制打开）、来源注入
 * 与 stale/重放恢复还原都会在首帧之后整体替换父级 structure，表格因此停在
 * 空表或上一次会话的行；随后任一次 onEdit 都会把陈旧行回灌成新文档，整份
 * 覆盖刚载入的权威文档（丢 id/绑定名）。
 *
 * 用户每次编辑同样会回灌父级再回流（emit change → setStructure → structure
 * 换新引用），故用逐字段深比较区分「外部载入」与「自我回流」：内容一致时
 * 绝不覆盖本地副本（避免自我覆盖与输入光标丢失）。
 */
watch(
  () => props.structure,
  (next) => {
    const incoming = next && Array.isArray(next.kpiRows) ? next.kpiRows : []
    if (sameKpiRows(rows.value, incoming)) return
    rows.value = incoming.map((row) => ({ ...row }))
  }
)

/** 两段 KPI 行内容是否一致（逐字段比较，引用与键序差异不误判） */
function sameKpiRows(a: KpiRow[], b: KpiRow[]): boolean {
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) {
    if (a[index].name !== b[index].name) return false
    if (a[index].weight !== b[index].weight) return false
    if (a[index].standard !== b[index].standard) return false
  }
  return true
}

function emitChange(): void {
  emit('change', { kpiRows: rows.value.map((row) => ({ ...row })) })
}

function onEdit(): void {
  emitChange()
}

function addRow(): void {
  rows.value.push({ name: '', weight: '', standard: '' })
  emitChange()
}

function removeRow(index: number): void {
  if (rows.value.length <= 1) {
    // 后端 4n+14 要求 n≥1：至少保留一行
    return
  }
  rows.value.splice(index, 1)
  emitChange()
}

function moveUp(index: number): void {
  if (index <= 0) return
  const item = rows.value[index]
  rows.value.splice(index, 1)
  rows.value.splice(index - 1, 0, item)
  emitChange()
}

function moveDown(index: number): void {
  if (index >= rows.value.length - 1) return
  const item = rows.value[index]
  rows.value.splice(index, 1)
  rows.value.splice(index + 1, 0, item)
  emitChange()
}
</script>

<style scoped>
.kpi-structure-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.kpi-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.kpi-summary {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-secondary);
}
.kpi-table {
  width: 100%;
}
.kpi-hint {
  margin: 0;
  font-size: var(--font-size-mini);
  color: var(--el-text-color-placeholder);
  line-height: 1.6;
}
.kpi-structure-error {
  margin: 0;
  font-size: var(--font-size-mini);
  color: var(--el-color-danger);
  line-height: 1.6;
}
.danger-text {
  color: var(--el-color-danger);
}
</style>
