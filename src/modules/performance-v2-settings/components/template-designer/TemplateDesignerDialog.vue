<template>
  <!-- 模板设计器弹窗（旧 TemplateEditor.vue:1-157） -->
  <el-dialog
    :model-value="visible"
    :title="modalTitle"
    width="1420px"
    top="4vh"
    append-to-body
    class="perf-v2-template-editor-dialog"
    :fullscreen="maximized"
    :close-on-click-modal="false"
    :destroy-on-close="true"
    @update:model-value="onVisibleChange"
    @close="onClose"
  >
    <template #header>
      <div class="editor-title-bar">
        <span class="editor-title-text">{{ modalTitle }}</span>
        <el-button link type="primary" class="editor-max-toggle" @click="maximized = !maximized">
          {{ maximized ? '还原' : '最大化' }}
        </el-button>
      </div>
    </template>

    <div v-loading="loading">
      <!-- 未知结果冻结：精确命令被冻结，只允许同键重放（旧 :20-32） -->
      <el-alert
        v-if="replayPending"
        type="warning"
        :closable="false"
        show-icon
        class="stale-alert"
        :title="replayAlertTitle"
      >
        <p class="stale-hint">
          上次提交结果未确认，重试不会重复提交（{{
            recoveryIdentityText
          }}）。关闭对话框不会解除这次未完成的操作；如需放弃，请等待结果后再操作。
        </p>
      </el-alert>

      <!-- 版本过期恢复：原命令所有者拥有本流程，权威详情须刷新成功且用户显式
           重新确认后才发新命令（旧 :34-63） -->
      <el-alert
        v-if="stalePending"
        type="warning"
        :closable="false"
        show-icon
        class="stale-alert"
        :title="staleAlertTitle"
      >
        <p class="stale-hint">
          您未保存的内容已保留。当前恢复对象：{{
            recoveryIdentityText
          }}。关闭对话框不会放弃恢复；重新打开仍处理该对象，如需放弃请点击「放弃恢复」。
        </p>
        <div v-if="staleReady">
          <el-checkbox :model-value="staleConfirmed" @update:model-value="onStaleConfirmedChange">
            我已查看最新状态，确认重新保存
          </el-checkbox>
        </div>
        <div v-else>
          <el-button
            size="small"
            type="primary"
            plain
            :loading="staleRefreshing"
            @click="$emit('refreshStale')"
          >
            重新读取最新状态
          </el-button>
        </div>
        <div v-if="staleLoadError" class="stale-hint">
          <el-alert :title="staleLoadError" type="error" :closable="false" show-icon></el-alert>
        </div>
        <div class="stale-hint" style="margin-top: 8px">
          <el-button size="small" plain @click="$emit('abandonStale')">放弃恢复</el-button>
        </div>
      </el-alert>

      <el-form label-width="140px" size="small">
        <!-- 名称（冻结或 stale 恢复态只读：期间的编辑会被所有者绑定的重放/
             重新确认静默丢弃，旧 :66-71）。EP 2.14.7 的 el-input 受控面只认
             modelValue（input.mjs:36）：传 :value 时 nativeInputValue 恒空，
             show-word-limit 计数恒 0/N、clearable 清空图标永不出现，且并非真
             受控（父级重渲染会把陈旧值贴回输入框） -->
        <el-form-item :label="nameFieldLabel" prop="name">
          <el-input
            :model-value="name"
            :placeholder="nameFieldPlaceholder"
            maxlength="100"
            show-word-limit
            style="width: 420px"
            :disabled="nameDisabled"
            @update:model-value="onNameInput"
          ></el-input>
        </el-form-item>

        <!-- 生效周期：仅普通模板。copy 自选目标周期；edit/create 用页面周期只读；
             恢复态始终显示捕获的所有者周期。预设跨周期，绝无周期字段（旧 :73-95） -->
        <el-form-item v-if="!presetMode" :label="periodFieldLabel">
          <!-- 恢复态（冻结重放/stale 恢复）绝不渲染可改周期的选择器（旧
               showCopyTargetSelector :495-497：!presetMode && !getRecoveryOwner()
               && isCopy），改显所有者周期的只读值 -->
          <el-select
            v-if="isCopy && !recoveryActive"
            :model-value="targetPeriodValue"
            style="width: 420px"
            size="small"
            placeholder="请选择目标生效周期"
            @update:model-value="onTargetPeriodInput"
          >
            <el-option
              v-for="p in writableTargetPeriods"
              :key="p.periodType + '|' + p.periodKey"
              :label="formatPeriodLabel(p)"
              :value="p.periodType + '|' + p.periodKey"
            ></el-option>
          </el-select>
          <el-input
            v-else
            :model-value="recoveryActive ? recoveryPeriodLabel : periodLabel"
            disabled
            style="width: 420px"
          ></el-input>
        </el-form-item>

        <!-- 冻结元数据只读（旧 :97-113）。EP 2.14.7 的 el-input 受控面只认
             modelValue（input.mjs:36；attrs 回退仅能让初始值显示，nativeInputValue
             恒空会使 showClear/show-word-limit 等派生面失效），故只读框同样
             走 :model-value，不用 :value / value= -->
        <template v-if="!presetMode">
          <el-form-item label="内容类型/评价方式">
            <el-input
              :model-value="'SCORE_TABLE（得分表） / SCORE（打分制）'"
              disabled
              style="width: 420px"
            ></el-input>
          </el-form-item>
          <el-form-item label="KPI 声明总分">
            <el-input :model-value="'100'" disabled style="width: 420px"></el-input>
          </el-form-item>
          <el-form-item label="文档说明">
            <div class="editor-hint">
              <p>新模板从标准考核表结构开始。</p>
              <p>
                请在此编制正式 KPI 业务内容后再启用；文档中的组件 id
                与绑定名保持完整，不得改名或扁平化。
              </p>
            </div>
          </el-form-item>
        </template>
        <el-form-item v-else label="说明">
          <div class="editor-hint">
            <p>
              标准母版是跨周期的标准设计样表，不绑定某个考核周期；保存后即可作为新建考核模板的参考来源。
            </p>
            <p>已依据标准母版创建的考核模板是独立副本，之后修改或停用标准母版不会改变它们。</p>
          </div>
        </el-form-item>
      </el-form>

      <!-- 来源入口：参考母版/同部门设计，确认后替换当前设计（旧 :122-135） -->
      <div class="source-entry-bar">
        <el-button
          size="small"
          :icon="DocumentCopy"
          :disabled="replayPending || stalePending || !!loadError"
          @click="$emit('openSource')"
        >
          选择来源
        </el-button>
        <span class="source-entry-hint">
          可参考标准母版或同部门考核模板的设计，确认后替换当前设计内容；不影响被参考的对象，替换后仍需手动保存。
        </span>
      </div>

      <!-- 结构化设计区：冻结/stale 恢复态盖遮罩，重放/重新确认成功前绝不静默
           丢弃期间编辑（旧 :137-151） -->
      <div v-show="!loadError" class="designer-area">
        <div v-if="editorMasked" class="designer-mask"></div>
        <el-tabs v-model="activePane" class="designer-tabs">
          <el-tab-pane label="结构编辑" name="structure">
            <kpi-structure-editor
              :structure="structure"
              :structure-error="structureError"
              @change="onStructureChange"
            ></kpi-structure-editor>
          </el-tab-pane>
          <el-tab-pane label="预览" name="preview">
            <designer-preview-panel :document="document"></designer-preview-panel>
          </el-tab-pane>
        </el-tabs>
      </div>
      <div v-if="loadError" class="designer-error">
        <el-alert :title="loadError" type="error" :closable="false" show-icon></el-alert>
      </div>
    </div>

    <template #footer>
      <el-button @click="onVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="$emit('submit')">
        {{ submitLabel }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 模板设计器弹窗（T-0041，D13 路线 A 自研轻量结构化设计器）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue`（只读参照
 * 76d3468 基准，1557 行）的编辑器外壳等价改写：分区、文案、冻结/恢复交互与
 * 底部操作栏逐字对齐；差异在于设计器本体由 vendored `v-form-designer` 换成
 * 「结构化 KPI 编辑 + T-0035 渲染层预览」（核对表 ③ #1~#3）。
 */
import { computed, ref } from 'vue'
import type { PropType } from 'vue'
import { DocumentCopy } from '@element-plus/icons-vue'
import KpiStructureEditor from './KpiStructureEditor.vue'
import DesignerPreviewPanel from './DesignerPreviewPanel.vue'
import { formatPeriodLabel } from '../../models/template-display'

const props = defineProps({
  visible: { type: Boolean, default: false },
  modalTitle: { type: String, default: '' },
  submitLabel: { type: String, default: '创建' },
  name: { type: String, default: '' },
  nameDisabled: { type: Boolean, default: false },
  nameFieldLabel: { type: String, default: '模板名称' },
  nameFieldPlaceholder: { type: String, default: '请输入模板名称' },
  structure: {
    type: Object as PropType<{
      kpiRows: Array<{ name: string; weight: string; standard: string }>
    }>,
    default: () => ({ kpiRows: [] })
  },
  structureError: { type: String, default: null },
  document: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  submitting: { type: Boolean, default: false },
  loadError: { type: String, default: null },
  editorMasked: { type: Boolean, default: false },
  replayPending: { type: Boolean, default: false },
  replayAlertTitle: { type: String, default: '' },
  recoveryIdentityText: { type: String, default: '' },
  stalePending: { type: Boolean, default: false },
  staleAlertTitle: { type: String, default: '' },
  staleReady: { type: Boolean, default: false },
  staleConfirmed: { type: Boolean, default: false },
  staleRefreshing: { type: Boolean, default: false },
  staleLoadError: { type: String, default: null },
  presetMode: { type: Boolean, default: false },
  isCopy: { type: Boolean, default: false },
  targetPeriodValue: { type: String, default: '' },
  writableTargetPeriods: {
    type: Array as PropType<Array<{ periodType: string; periodKey: string }>>,
    default: () => []
  },
  periodLabel: { type: String, default: '' },
  periodFieldLabel: { type: String, default: '生效周期' },
  /**
   * 恢复态只读周期标签（composable 的 recoveryPeriodLabel，旧 displayedPeriodLabel
   * 的所有者口径）。视图侧（TemplateDialogStack）接线；未接线时为空串——恢复态
   * 周期字段显示为空，也绝不用活周期冒充所有者周期。
   */
  recoveryPeriodLabel: { type: String, default: '' }
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:name', value: string): void
  (e: 'update:targetPeriodValue', value: string): void
  (e: 'update:staleConfirmed', value: boolean): void
  (
    e: 'structureChange',
    structure: { kpiRows: Array<{ name: string; weight: string; standard: string }> }
  ): void
  (e: 'submit'): void
  (e: 'openSource'): void
  (e: 'refreshStale'): void
  (e: 'abandonStale'): void
}>()

/** 编辑器会话内最大化态（旧 maximized；上一次会话的状态绝不带入） */
const maximized = ref(false)
/** 设计器内部页签（旧 designerConfig 仅开预览按钮；新设计器结构/预览双页签） */
const activePane = ref('structure')
/**
 * 恢复态（未知结果冻结重放或 stale 版本恢复）进行中（旧 getRecoveryOwner
 * :1183-1187 的等价面）：此期间 chrome 绑定命令所有者，可改周期的选择器
 * 必须让位给只读展示。
 */
const recoveryActive = computed(() => Boolean(props.replayPending) || Boolean(props.stalePending))

function onVisibleChange(value: boolean): void {
  if (!value) {
    maximized.value = false
    activePane.value = 'structure'
  }
  emit('update:visible', value)
}

function onClose(): void {
  maximized.value = false
  activePane.value = 'structure'
}

function onNameInput(value: string): void {
  emit('update:name', value)
}

function onTargetPeriodInput(value: string): void {
  emit('update:targetPeriodValue', value)
}

function onStaleConfirmedChange(value: boolean | string | number): void {
  emit('update:staleConfirmed', value === true)
}

function onStructureChange(structure: {
  kpiRows: Array<{ name: string; weight: string; standard: string }>
}): void {
  emit('structureChange', structure)
}
</script>

<style scoped>
.editor-hint {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin: 0;
}
.editor-hint p {
  margin: 2px 0;
}
.designer-area {
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
  min-height: 420px;
  position: relative;
  padding: 8px;
}
.designer-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
}
.designer-error {
  margin-top: 12px;
}
.designer-tabs {
  width: 100%;
}
.stale-alert {
  margin-bottom: 12px;
}
.stale-hint {
  margin: 6px 0 0;
  font-size: var(--font-size-mini);
  line-height: 1.6;
}
.source-entry-bar {
  display: flex;
  align-items: center;
  margin: 4px 0 8px;
}
.source-entry-hint {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
  line-height: 1.5;
  margin-left: 10px;
}
.editor-title-bar {
  display: flex;
  align-items: center;
}
.editor-title-text {
  font-size: var(--font-size-medium);
  color: var(--el-text-color-primary);
}
.editor-max-toggle {
  margin-left: 16px;
  padding: 0;
}
</style>

<style>
/* 布局规则仅命名空间到本编辑器弹窗类：不改全局 .el-dialog__body 或 vendored
   规则，其他弹窗不受影响（旧 :1535-1547 同口径）。
   - 自适应宽度：首选固定 1420px + 硬性视口保护
   - 弹窗体纵向滚动，底部操作栏始终可达 */
.perf-v2-template-editor-dialog.el-dialog {
  max-width: calc(100vw - 24px);
}
.perf-v2-template-editor-dialog .el-dialog__body {
  max-height: calc(96vh - 150px);
  overflow-y: auto;
}
</style>
