<template>
  <div class="form-editor-shell">
    <div class="editor-header">
      <span class="editor-title">HF绩效考核表设计</span>
    </div>

    <div class="editor-toolbar">
      <el-dropdown trigger="click" @command="onTemplateCommand">
        <el-button type="primary" plain>
          加载模板
          <el-icon class="el-icon--right"><arrow-down /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item disabled>非自营项目员工考核表</el-dropdown-item>
            <el-dropdown-item
              v-for="(item, idx) in nonOwnedItems"
              :key="item.entry?.key"
              :command="String(item.commandIndex)"
            >
              #{{ idx + 1 }} {{ item.entry?.title }}
            </el-dropdown-item>
            <el-dropdown-item disabled divided>自营项目员工考核表</el-dropdown-item>
            <el-dropdown-item
              v-for="(item, idx) in ownedItems"
              :key="item.entry?.key"
              :command="String(item.commandIndex)"
            >
              #{{ idx + 1 }} {{ item.entry?.title }}
            </el-dropdown-item>
            <el-dropdown-item disabled divided>同部门考核表</el-dropdown-item>
            <el-dropdown-item
              v-for="item in formItems"
              :key="String(item.formId)"
              :command="String(item.commandIndex)"
            >
              {{ item.title }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>

      <el-dropdown trigger="click" @command="onAddFieldCommand">
        <el-button type="primary" plain>
          新增字段
          <el-icon class="el-icon--right"><arrow-down /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="type in FIELD_WIDGET_TYPES" :key="type" :command="type">
              {{ FIELD_TYPE_LABELS[type] }}（{{ type }}）
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>

      <el-button @click="designer.addRow()">新增行</el-button>
      <el-button @click="designer.deleteSelected()">删除选中</el-button>

      <div class="toolbar-spacer" />

      <el-button type="primary" class="save-button" @click="designer.saveFormToServer()">
        保存表单
      </el-button>
    </div>

    <div class="editor-body">
      <aside class="editor-aside">
        <StructureTreePanel
          :nodes="designer.structureTree.value"
          :selected-key="designer.selectedKey.value"
          @select="onSelectNode"
        />
      </aside>
      <main class="editor-preview">
        <VFormJsonRenderer :form-json="designer.previewDoc.value" />
      </main>
      <aside class="editor-aside property-aside">
        <WidgetPropertyPanel
          :selection="designer.selection.value"
          @change="designer.updateSelectedOptions"
        />
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 考核表设计器三栏外壳（T-0037 designer 组，D13 路线 A）
 *
 * 工具栏编排对齐旧 UMD 在用能力：模板加载（3 内置入口 + 同部门 formId 复用列表，
 * 旧 UMD:71010 模板卡片区）、字段增删（收敛 8 类型）、行增删、保存（UMD:72333
 * 绿色「保存表单」按钮）；旧顶部标题「HF绩效考核表设计」原样保留（UMD:71000）。
 * mounted 链路：loadForm() + loadFormListByOrgId()（旧 FormDesigner.vue:24-27）。
 */
import { computed, inject, onMounted } from 'vue'
import { ArrowDown } from '@element-plus/icons-vue'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import StructureTreePanel from './StructureTreePanel.vue'
import WidgetPropertyPanel from './WidgetPropertyPanel.vue'
import {
  DESIGNER_QUERY_KEY,
  FIELD_TYPE_LABELS,
  FIELD_WIDGET_TYPES
} from '@/modules/performance-v1/composables/form-editor/designerDocument'
import { useFormDesigner } from '@/modules/performance-v1/composables/form-editor/useFormDesigner'
import type {
  FieldWidgetType,
  TemplateDropdownItem
} from '@/modules/performance-v1/composables/form-editor/designerDocument'

const query = inject(DESIGNER_QUERY_KEY)
if (!query) {
  // 仅 FormDesignerView 经 provide 进入（路由直挂不存在此路径）
  throw new Error('FormEditorShell 必须在 FormDesignerView 的 provide 上下文中使用')
}

const designer = useFormDesigner(query)

/** 同路径切换人员时全量重置设计器状态并重新拉取考核表与同部门列表 */
function resetAndReload(): void {
  designer.resetState()
  designer.loadForm()
  designer.loadFormListByOrgId()
}

defineExpose({ resetAndReload })

onMounted(() => {
  designer.loadForm()
  designer.loadFormListByOrgId()
})

/** 下拉条目附带的 command 索引（全量列表下标，onTemplateCommand 据此回查分派） */
interface DropdownItemView {
  commandIndex: number
  entry?: Extract<TemplateDropdownItem, { kind: 'builtin' }>['entry']
  formId?: number | string
  title?: string
}

/** 全量条目视图（index 与 templateDropdownItems 一一对应） */
const allItemViews = computed<DropdownItemView[]>(() =>
  designer.templateDropdownItems.value.map((item, index) => ({
    commandIndex: index,
    entry: item.kind === 'builtin' ? item.entry : undefined,
    formId: item.kind === 'form' ? item.formId : undefined,
    title: item.kind === 'form' ? item.title : undefined
  }))
)

/** 非自营区：内置模板前 2 项（旧卡片 #1/#2）；自营区：第 3 项（旧卡片 #1，idx+3） */
const nonOwnedItems = computed(() => allItemViews.value.slice(0, 2))
const ownedItems = computed(() => allItemViews.value.slice(2, 3))
const formItems = computed(() => allItemViews.value.slice(3))

/** 模板下拉命令 → 按 dropdown 全量下标分派（确认框在 loadTemplate 内） */
function onTemplateCommand(command: string | number | object): void {
  const item = designer.templateDropdownItems.value[Number(command)]
  if (item) {
    designer.loadTemplate(item)
  }
}

function onAddFieldCommand(command: string | number | object): void {
  designer.addField(command as FieldWidgetType)
}

/** 结构树选中（保持 el-tree current 高亮由 selectedKey 驱动） */
function onSelectNode(key: string): void {
  designer.selectedKey.value = key
}
</script>

<style scoped lang="scss">
.form-editor-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 12px;
}

.editor-header {
  padding: 4px 0;
}

.editor-title {
  color: var(--blue);
  font-style: italic;
  font-size: 18px;
  font-weight: bold;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-spacer {
  flex: 1;
}

.save-button {
  min-width: 96px;
}

.editor-body {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
}

.editor-aside {
  width: 260px;
  flex-shrink: 0;
  overflow: auto;
}

.property-aside {
  width: 320px;
}

.editor-preview {
  flex: 1;
  min-width: 0;
  overflow: auto;
}
</style>
