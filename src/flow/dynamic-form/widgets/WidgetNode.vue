<template>
  <!-- 表格容器：外层横滚容器承接 375px 窄屏（旧实测溢出 42px，POC 仅取证未实现） -->
  <div
    v-if="props.widget.type === 'table'"
    v-show="!isHidden"
    class="vfj-table-scroll vform-static-table"
  >
    <table class="vfj-table" :style="tableStyle">
      <tbody>
        <tr v-for="(row, ri) in tableRows" :key="row.id || ri">
          <td
            v-for="(col, ci) in rowCols(row)"
            :key="col.id || ci"
            :colspan="cellOption(col, 'colspan', 1) as number"
            :rowspan="cellOption(col, 'rowspan', 1) as number"
            :style="cellStyle(col)"
            :class="cellOption(col, 'customClass', '') as string"
          >
            <widget-node
              v-for="(child, idx) in cellChildren(col)"
              :key="child.id || idx"
              :widget="child"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- 栅格容器：el-row/el-col -->
  <el-row
    v-else-if="props.widget.type === 'grid'"
    v-show="!isHidden"
    class="vfj-grid"
    :gutter="gridGutter"
  >
    <el-col v-for="(col, ci) in gridCols" :key="col.id || ci" :span="gridColSpan(col)">
      <widget-node
        v-for="(child, idx) in col.widgetList || []"
        :key="child.id || idx"
        :widget="child"
      />
    </el-col>
  </el-row>

  <!-- 页签容器：el-tabs/el-tab-pane -->
  <el-tabs
    v-else-if="props.widget.type === 'tab'"
    v-show="!isHidden"
    v-model="activeTab"
    class="vfj-tabs"
  >
    <el-tab-pane
      v-for="(pane, pi) in tabPanes"
      :key="pane.id || pi"
      :label="tabPaneLabel(pane, pi)"
      :name="String(pi)"
    >
      <widget-node
        v-for="(child, idx) in pane.widgetList || []"
        :key="child.id || idx"
        :widget="child"
      />
    </el-tab-pane>
  </el-tabs>

  <!-- 卡片容器：el-card -->
  <el-card
    v-else-if="props.widget.type === 'card'"
    v-show="!isHidden"
    class="vfj-card"
    shadow="never"
  >
    <template v-if="widgetOptions.label" #header>{{ widgetOptions.label }}</template>
    <widget-node
      v-for="(child, idx) in props.widget.widgetList || []"
      :key="child.id || idx"
      :widget="child"
    />
  </el-card>

  <!-- 其余（字段类 / gap / unsupported / 容器隐式子类型）经 FieldWidget 分支渲染 -->
  <field-widget v-else :widget="props.widget" />
</template>

<script setup lang="ts">
/**
 * widget 节点递归分发器（T-0035）
 *
 * 生产化关键修正（POC 缺陷，核对表六-11）：POC 四个容器组件的模板只渲染
 * FieldWidget 子级，容器套容器（如 grid 内嵌 table）会整体丢失；本组件以
 * 自引用递归分发承接任意嵌套层级：
 *   根 widgetList → WidgetNode →(容器)→ 子 widgetList → WidgetNode → …
 *   WidgetNode →(非容器)→ FieldWidget（叶子，无循环依赖）。
 *
 * 布局语义对照旧 vendored bundle：
 *  - table：原生 table/tbody 渲染 rows/cols，colspan/rowspan/customClass 透传
 *    （colspan 保真已由 POC 实测：mixed-v1-style.json:21 → td colspan="2"）；
 *  - cellWidth/cellHeight 带 !important、wordBreak → break-all（对齐旧 td 渲染）；
 *  - grid options.gutter → el-row gutter、grid-col options.span → el-col span；
 *  - tab/tabs options.label → el-tab-pane label。
 */
import { computed, ref } from 'vue'
import FieldWidget from './FieldWidget.vue'
import type { VFormTableRow, VFormWidget } from '../types'

const props = defineProps<{ widget: VFormWidget }>()

const widgetOptions = computed(() => props.widget.options || {})
const isHidden = computed(() => Boolean(widgetOptions.value.hidden))

// ---- table 容器 ----
const tableRows = computed(() => props.widget.rows || [])
const tableStyle = computed(() => {
  const o = widgetOptions.value
  return {
    borderColor: (o.borderColor as string) || 'var(--form-table-border)',
    borderWidth: ((o.borderWidth as number) || 1) + 'px',
    borderStyle: (o.borderStyle as string) || 'solid'
  }
})
function rowCols(row: VFormTableRow): VFormWidget[] {
  return row.cols || []
}
function cellChildren(col: VFormWidget): VFormWidget[] {
  return col.widgetList || []
}
function cellOption(
  col: VFormWidget,
  key: 'colspan' | 'rowspan' | 'customClass',
  fallback: unknown
): unknown {
  const value = col.options && col.options[key]
  return value == null || value === '' ? fallback : value
}
function cellStyle(col: VFormWidget): Record<string, string> {
  const o = (col && col.options) || {}
  const style: Record<string, string> = {}
  if (o.cellWidth) style.width = String(o.cellWidth) + ' !important'
  if (o.cellHeight) style.height = String(o.cellHeight) + ' !important'
  if (o.wordBreak) style.wordBreak = 'break-all'
  return style
}

// ---- grid 容器 ----
const gridCols = computed(() => props.widget.cols || [])
const gridGutter = computed(() => (widgetOptions.value.gutter as number) || 0)
function gridColSpan(col: VFormWidget): number {
  return ((col.options && (col.options.span as number)) || 12) as number
}

// ---- tab 容器 ----
const tabPanes = computed(() => props.widget.tabs || [])
const activeTab = ref('0')
function tabPaneLabel(pane: VFormWidget, index: number): string {
  return ((pane.options && (pane.options.label as string)) || '页签' + (index + 1)) as string
}
</script>

<style scoped lang="scss">
/* 窄屏策略（总纲 2.1 H5 可填写）：表格宽度超出视口时容器横向滚动 */
.vfj-table-scroll,
.vform-static-table {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.vfj-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  table-layout: fixed;
}

.vfj-table :deep(td) {
  border: 1px solid var(--form-table-border);
  padding: 6px 8px;
  vertical-align: middle;
}

.vfj-grid {
  width: 100%;
}

.vfj-tabs {
  width: 100%;
}

.vfj-card {
  margin-bottom: 12px;
}
</style>
