<template>
  <!-- 模板管理弹窗组（旧 Templates.vue:399-605 + TemplateEditor.vue:163-273）。
       根元素为 div（display:contents 不影响布局），内部各弹窗自行 Teleport。 -->
  <div class="template-dialog-stack">
    <!-- 模板详情抽屉（旧 :400-419）。templateId 是子组件必填非空 prop，而
         页面侧 currentTemplateId 为可空（打开抽屉前必先选中行），故与
         detailVisible 一并守卫，绝不以空 id 触发详情 GET。 -->
    <el-drawer
      :model-value="detailVisible"
      title="模板详情"
      size="860px"
      append-to-body
      :destroy-on-close="true"
      @update:model-value="onDetailVisibleChange"
    >
      <template-detail-dialog
        v-if="detailVisible && isPresentValue(currentTemplateId)"
        :template-id="currentTemplateId"
        :period="selectedPeriod"
        :can-write="canWriteSelectedPeriod"
        :has-write-permission="canWrite"
        :detail="drawerDetail"
        @edit="$emit('editFromDetail', $event)"
        @copy="$emit('copyFromDetail', $event)"
        @lifecycle="$emit('lifecycleFromDetail', $event)"
      ></template-detail-dialog>
    </el-drawer>

    <!-- 模板设计器（两种管理模式共用；每次进入互重置 id 空间）。
         子弹窗的可选文案/版本类 prop 形参为 `X | undefined`（声明带默认值
         null），而页面 composable 侧是同名可空 ref，故在传入处统一以
         `?? undefined` 对齐类型口径：Vue 对缺失值取默认值 null，null 与
         undefined 对子组件等价，运行时行为零改动。 -->
    <template-designer-dialog
      :visible="designerVisible"
      :modal-title="designer.modalTitle.value"
      :submit-label="designer.submitLabel.value"
      :name="designer.name.value"
      :name-disabled="designer.nameDisabled.value"
      :structure="designer.structure.value"
      :structure-error="designer.structureError.value ?? undefined"
      :document="designerDocument"
      :loading="designer.loading.value"
      :submitting="designer.submitting.value"
      :load-error="designer.loadError.value ?? undefined"
      :editor-masked="designer.editorMasked.value"
      :replay-pending="Boolean(designer.replayPending.value)"
      :replay-alert-title="designer.replayAlertTitle.value"
      :recovery-identity-text="designer.recoveryIdentityText.value"
      :stale-pending="designer.stalePending.value"
      :stale-alert-title="designer.staleAlertTitle.value"
      :stale-ready="designer.staleReady.value"
      :stale-confirmed="designer.staleConfirmed.value"
      :stale-refreshing="designer.staleRefreshing.value"
      :stale-load-error="designer.staleLoadError.value ?? undefined"
      :preset-mode="designerInput.presetMode"
      :is-copy="designer.isCopy.value"
      :target-period-value="designer.targetPeriodValue.value"
      :writable-target-periods="designer.writableTargetPeriods.value"
      :period-label="periodLabel"
      :recovery-period-label="designer.recoveryPeriodLabel.value"
      :period-field-label="designer.isCopy.value ? '目标生效周期' : '生效周期'"
      :name-field-label="presetEditorMode ? '标准母版名称' : '模板名称'"
      :name-field-placeholder="presetEditorMode ? '请输入标准母版名称' : '请输入模板名称'"
      @update:visible="$emit('designerVisibleChange', $event)"
      @update:name="$emit('designerNameChange', $event)"
      @update:target-period-value="$emit('designerTargetPeriodChange', $event)"
      @update:stale-confirmed="$emit('designerStaleConfirmedChange', $event)"
      @submit="designer.submit()"
      @structure-change="designer.setStructure($event)"
      @open-source="$emit('openSource')"
      @refresh-stale="designer.refreshStaleDetail()"
      @abandon-stale="designer.abandonStaleRecovery()"
    ></template-designer-dialog>

    <!-- 生命周期确认弹窗（旧 :438-473） -->
    <template-lifecycle-dialog
      :visible="lifecycle.visible.value"
      :title="lifecycle.title.value"
      :message="lifecycle.message.value"
      :loading="lifecycle.loading.value"
      :submitting="lifecycle.submitting.value"
      :need-reason="lifecycle.needReason.value"
      :need-confirm="lifecycle.needConfirm.value"
      :frozen="Boolean(lifecycle.frozenCommand.value)"
      @update:visible="$emit('lifecycleVisibleChange', $event)"
      @confirm="lifecycle.handleConfirm($event)"
    ></template-lifecycle-dialog>

    <!-- 推送弹窗（旧 :477-564） -->
    <template-push-dialog
      :visible="push.visible.value"
      :loading="push.loading.value"
      :submitting="push.submitting.value"
      :preview-error="push.previewError.value ?? undefined"
      :counts="push.counts.value"
      :items-truncated="push.itemsTruncated.value"
      :target-version="push.targetVersion.value ?? undefined"
      :period-label="formatPeriodLabel(push.period.value)"
      :item-lines="push.itemLines.value"
      :zero-impact-notice="push.zeroImpactNotice.value"
      :draft-not-target="push.draftNotTarget.value"
      :draft-warning-text="push.draftWarningText.value"
      :reason="push.reason.value"
      :confirmed="push.confirmed.value"
      :zero-impact="push.zeroImpact.value"
      @update:visible="$emit('pushVisibleChange', $event)"
      @update:reason="$emit('pushReasonChange', $event)"
      @update:confirmed="$emit('pushConfirmedChange', $event)"
      @confirm="push.confirm()"
      @retry="push.loadPreview()"
    ></template-push-dialog>

    <!-- 母版停用弹窗（旧 :569-605） -->
    <preset-disable-dialog
      :visible="presets.modal.value.visible"
      :message="presets.modal.value.message"
      :loading="presets.modal.value.loading"
      :submitting="presets.modal.value.submitting"
      :reason="presets.modal.value.reason"
      :confirmed="presets.modal.value.confirmed"
      :frozen="Boolean(presets.modal.value.frozenBody)"
      @update:visible="$emit('presetModalVisibleChange', $event)"
      @update:reason="$emit('presetModalReasonChange', $event)"
      @update:confirmed="$emit('presetModalConfirmedChange', $event)"
      @confirm="presets.confirmDisable()"
    ></preset-disable-dialog>

    <!-- 来源选择面板（旧 TemplateEditor.vue:163-273） -->
    <template-source-picker-dialog
      :visible="sources.visible.value"
      :preset-mode="presetEditorMode"
      :active-tab="sources.activeTab.value"
      :preset-name="sources.presetName.value"
      :preset-loading="sources.presetLoading.value"
      :preset-error="sources.presetError.value"
      :preset-items="sources.presetItems.value"
      :preset-page="sources.presetPage.value"
      :preset-total="sources.presetTotal.value"
      :dept-name="sources.deptName.value"
      :dept-loading="sources.deptLoading.value"
      :dept-error="sources.deptError.value"
      :dept-items="sources.deptItems.value"
      :dept-page="sources.deptPage.value"
      :dept-total="sources.deptTotal.value"
      :selected-org-id="sources.selectedOrgId.value"
      :active-org-id="sources.activeOrgId.value"
      :org-tree="sources.orgTree.value"
      :org-tree-loading="sources.orgTreeLoading.value"
      :org-tree-error="sources.orgTreeError.value"
      :org-tree-loaded="sources.orgTreeLoaded.value"
      :source-org-provided="sources.sourceOrgProvided.value"
      :source-org-name="sources.sourceOrgName.value"
      :detail-error="sources.detailError.value"
      @update:visible="$emit('sourcesVisibleChange', $event)"
      @update:active-tab="sources.switchTab($event)"
      @update:preset-name="$emit('sourcesPresetNameChange', $event)"
      @update:dept-name="$emit('sourcesDeptNameChange', $event)"
      @update:selected-org-id="$emit('sourcesOrgChange', $event)"
      @preset-search="sources.loadPresets(true)"
      @preset-page-change="$emit('sourcesPresetPageChange', $event)"
      @preset-use="sources.usePreset($event)"
      @dept-search="sources.loadDepartments(true)"
      @dept-page-change="$emit('sourcesDeptPageChange', $event)"
      @dept-use="sources.useDept($event)"
    ></template-source-picker-dialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 模板管理弹窗组（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:399-605` 与
 * `TemplateEditor.vue:163-273` 的弹窗面拆出（只读参照 76d3468 基准），
 * 使视图只保留骨架分区（D18 单文件 ≤400 行）。所有状态与提交管道由页面
 * composables 持有，本组件只做 props/emit 转发。
 */
import TemplateDetailDialog from './TemplateDetailDialog.vue'
import TemplateLifecycleDialog from './TemplateLifecycleDialog.vue'
import TemplatePushDialog from './TemplatePushDialog.vue'
import PresetDisableDialog from './PresetDisableDialog.vue'
import TemplateDesignerDialog from '../template-designer/TemplateDesignerDialog.vue'
import TemplateSourcePickerDialog from '../template-designer/TemplateSourcePickerDialog.vue'
import { computed } from 'vue'
import { formatPeriodLabel } from '../../models/template-display'
import { isPresentValue } from '../../models/valueGuards'
import type { UseTemplateLifecycleReturn } from '../../composables/useTemplateLifecycle'
import type { UseTemplatePushReturn } from '../../composables/useTemplatePush'
import type { UseTemplatePresetsReturn } from '../../composables/useTemplatePresets'
import type { UseTemplateDesignerReturn } from '../../composables/useTemplateDesigner'
import type { UseTemplateSourcesReturn } from '../../composables/useTemplateSources'
import type { TemplateDetail } from '@/api/performance-v2-settings'

const props = defineProps<{
  detailVisible: boolean
  currentTemplateId: string | number | null
  selectedPeriod: { periodType: string; periodKey: string } | null
  canWriteSelectedPeriod: boolean
  canWrite: boolean
  drawerDetail: TemplateDetail | null
  designerVisible: boolean
  designer: UseTemplateDesignerReturn
  designerInput: { presetMode: boolean }
  presetEditorMode: boolean
  periodLabel: string
  lifecycle: UseTemplateLifecycleReturn
  push: UseTemplatePushReturn
  presets: UseTemplatePresetsReturn
  sources: UseTemplateSourcesReturn
}>()

const emit = defineEmits<{
  (e: 'editFromDetail', templateId: string | number): void
  (e: 'copyFromDetail', templateId: string | number): void
  (e: 'lifecycleFromDetail', payload: { action: string; record: TemplateDetail }): void
  (e: 'designerVisibleChange', value: boolean): void
  (e: 'designerNameChange', value: string): void
  (e: 'designerTargetPeriodChange', value: string): void
  (e: 'designerStaleConfirmedChange', value: boolean): void
  (e: 'openSource'): void
  (e: 'lifecycleVisibleChange', value: boolean): void
  (e: 'pushVisibleChange', value: boolean): void
  (e: 'pushReasonChange', value: string): void
  (e: 'pushConfirmedChange', value: boolean): void
  (e: 'presetModalVisibleChange', value: boolean): void
  (e: 'presetModalReasonChange', value: string): void
  (e: 'presetModalConfirmedChange', value: boolean): void
  (e: 'sourcesVisibleChange', value: boolean): void
  (e: 'sourcesPresetNameChange', value: string): void
  (e: 'sourcesDeptNameChange', value: string): void
  (e: 'sourcesOrgChange', value: string | number | null): void
  (e: 'sourcesPresetPageChange', page: number): void
  (e: 'sourcesDeptPageChange', page: number): void
  /** 详情抽屉可见性（页面持有 detailVisible ref） */
  (e: 'detailVisibleChange', value: boolean): void
}>()

/**
 * 设计器生成文档窄型：useTemplateDesigner.document 为 unknown（来源可能是
 * 后端权威详情或结构化配置生成器），而 TemplateDesignerDialog 的 document
 * prop 形参为 Object；运行时该值只会是 null 或普通对象，此处仅按该口径做
 * 类型断言，节点/文档数据零转换、零改动。
 */
const designerDocument = computed(() => props.designer.document.value ?? undefined)

/** 抽屉可见性转发（旧 :visible.sync 的 update 语义） */
function onDetailVisibleChange(value: boolean): void {
  emit('detailVisibleChange', value)
}
</script>

<style scoped>
/* 根元素不参与布局：弹窗各自 Teleport 到 body */
.template-dialog-stack {
  display: contents;
}
</style>
