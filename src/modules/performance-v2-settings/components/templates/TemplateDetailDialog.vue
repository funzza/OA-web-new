<template>
  <!-- 模板详情抽屉（旧 TemplateDetail.vue:1-126） -->
  <div v-loading="loading" class="template-detail">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
      <el-button size="small" @click="loadDetail">重试</el-button>
    </el-alert>

    <div v-else-if="template" class="detail-content">
      <!-- 基本信息（旧 :11-51） -->
      <el-descriptions title="基本信息" :column="2" border size="small">
        <el-descriptions-item label="模板名称">{{ template.name }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="templateStatusTagType(template.status)" size="small">
            {{ templateStatusLabel(template.status) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="当前版本">v{{ template.version }}</el-descriptions-item>
        <el-descriptions-item label="Root Version">{{ template.rootVersion }}</el-descriptions-item>
        <el-descriptions-item label="启用版本">
          <span v-if="template.activeVersion">v{{ template.activeVersion }}</span>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="草稿版本">
          <span v-if="template.currentDraftVersion">v{{ template.currentDraftVersion }}</span>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="内容类型">
          {{ contentTypeLabel(template.contentType) }}
        </el-descriptions-item>
        <el-descriptions-item label="评价方式">
          {{ evaluationTypeLabel(template.evaluationType) }}
        </el-descriptions-item>
        <el-descriptions-item label="KPI满分">
          <span v-if="isPresentValue(template.declaredKpiTotal)">{{
            template.declaredKpiTotal
          }}</span>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="生效周期">
          <span
            v-if="template.effectiveFromPeriod && formatPeriodLabel(template.effectiveFromPeriod)"
          >
            {{ formatPeriodLabel(template.effectiveFromPeriod) }}
          </span>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="当前关联">
          <span v-if="isPresentValue(template.associatedCount)"
            >{{ template.associatedCount }} 处</span
          >
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="创建/更新">
          <div class="audit-cell">
            <div v-if="template.updatedBy || template.updatedAt">
              更新：{{ formatAuditPerson(template.updatedBy) }}
              <span v-if="template.updatedAt"> · {{ formatAuditTime(template.updatedAt) }}</span>
            </div>
            <div v-else-if="template.createdBy || template.createdAt">
              创建：{{ formatAuditPerson(template.createdBy) }}
              <span v-if="template.createdAt"> · {{ formatAuditTime(template.createdAt) }}</span>
            </div>
            <div v-else>-</div>
          </div>
        </el-descriptions-item>
      </el-descriptions>

      <!-- 历史版本选择（旧 :54-61） -->
      <div class="version-selector">
        <span>查看版本：</span>
        <el-select v-model="viewVersion" class="version-select" size="small" @change="loadDetail">
          <el-option label="当前版本" :value="CURRENT_VERSION_SENTINEL"></el-option>
          <el-option
            v-for="v in availableVersions"
            :key="v"
            :label="'v' + v"
            :value="v"
          ></el-option>
        </el-select>
        <el-tag v-if="isHistoricalVersion" type="info" size="small" class="historical-tag">
          历史版本（只读）
        </el-tag>
      </div>

      <!-- 文档预览（旧 :63-81）：完整 templateDocument 经 T-0035 渲染层只读渲染 -->
      <h4 class="section-title">模板文档预览</h4>
      <div class="document-preview">
        <el-alert
          v-if="renderError"
          :title="renderError"
          type="error"
          :closable="false"
          show-icon
        ></el-alert>
        <v-form-json-renderer
          v-else-if="renderReady"
          :form-json="renderFormJson"
          :form-data="renderFormData"
          :option-data="renderOptionData"
        ></v-form-json-renderer>
        <el-empty v-else description="模板文档为空或不可渲染"></el-empty>
      </div>

      <!-- 生命周期历史（旧 :84-99；拆为子组件以满足 D18 行数门禁） -->
      <template-lifecycle-history
        :entries="template.lifecycleHistory || []"
      ></template-lifecycle-history>

      <!-- 冻结/不可写选中周期且有待启用草稿：启用新版本保持隐藏，操作者得到
           显式切换周期提示；推送到本期不受影响（旧 :101-113） -->
      <el-alert
        v-if="frozenEnableHintVisible"
        type="warning"
        :closable="false"
        show-icon
        class="frozen-enable-hint"
        title="当前考核周期不可写入，无法启用草稿新版本"
        description="该考核周期已冻结或已开始，请切换到可写的考核周期后再操作「启用新版本」；「推送到本期」不受影响。"
      ></el-alert>
      <!-- 操作按钮（旧 :116-123）。详情加载成功后 templateId 必有值，api 类型
            层面为可选字段，故以窄型断言收敛为 string | number，运行时不改变取值 -->
      <div v-if="canWrite && !isHistoricalVersion" class="detail-actions">
        <el-button
          v-if="template.status === 'DRAFT' || template.status === 'ENABLED'"
          type="primary"
          size="small"
          @click="$emit('edit', template.templateId as string | number)"
          >编辑</el-button
        >
        <el-button size="small" @click="$emit('copy', template.templateId as string | number)"
          >复制为新模板</el-button
        >
        <el-button
          v-if="template.status === 'DRAFT'"
          type="primary"
          plain
          size="small"
          @click="$emit('lifecycle', { action: 'enable', record: template })"
          >启用</el-button
        >
        <el-button
          v-if="template.status === 'ENABLED' && template.currentDraftVersion"
          type="primary"
          plain
          size="small"
          @click="$emit('lifecycle', { action: 'enable', record: template })"
          >启用新版本</el-button
        >
        <el-button
          v-if="template.status === 'ENABLED'"
          type="danger"
          plain
          size="small"
          @click="$emit('lifecycle', { action: 'disable', record: template })"
          >停用</el-button
        >
        <el-button
          v-if="template.status === 'DRAFT'"
          type="danger"
          size="small"
          @click="$emit('lifecycle', { action: 'delete', record: template })"
          >删除草稿</el-button
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 模板详情抽屉（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateDetail.vue`（只读参照
 * 76d3468 基准，315 行）等价改写：分区、字段、版本下拉、只读渲染与操作按钮
 * 逐字对齐；死 prop `readOnlyVersion` 与死监听 `@refresh` 按 D17 不迁
 * （核对表 ③ #5、⑧ #1/#8）；`v-form-render` 由 T-0035 `VFormJsonRenderer`
 * 等价承接（D6.4）。
 */
import { computed, ref, watch } from 'vue'
import { getTemplate } from '@/api/performance-v2-settings'
import type { TemplateDetail } from '@/api/performance-v2-settings'
import { tryNormalizeVFormDocument, VFormJsonRenderer } from '@/flow/dynamic-form'
import type { VFormDataModel, VFormDocument } from '@/flow/dynamic-form'
import TemplateLifecycleHistory from './TemplateLifecycleHistory.vue'
import {
  contentTypeLabel,
  evaluationTypeLabel,
  formatAuditPerson,
  formatAuditTime,
  formatPeriodLabel,
  templateStatusLabel,
  templateStatusTagType
} from '../../models/template-display'
import { isPresentValue } from '../../models/valueGuards'

const props = defineProps<{
  templateId: string | number
  /** 当前选中考核周期（详情 GET 的范围） */
  period: { periodType: string; periodKey: string } | null
  /** 周期配置写（父级 canWriteSelectedPeriod） */
  canWrite: boolean
  /** 平台写权限本身（仅影响冻结提示显隐） */
  hasWritePermission: boolean
  /** 写成功后父级下发的权威详情快照 */
  detail?: TemplateDetail | null
}>()

defineEmits<{
  (e: 'edit', templateId: string | number): void
  (e: 'copy', templateId: string | number): void
  (e: 'lifecycle', payload: { action: string; record: TemplateDetail }): void
}>()

const loading = ref(false)
const error = ref<string | null>(null)
const template = ref<TemplateDetail | null>(null)
const viewVersion = ref<number | ''>('')
const renderReady = ref(false)
const renderError = ref<string | null>(null)
const renderFormJson = ref<VFormDocument | null>(null)
const renderFormData = ref<VFormDataModel>({})
const renderOptionData = ref<VFormDataModel>({})
let loadSeq = 0

/**
 * 「当前版本」选项的哨兵值。旧实现用 null 作 value（Element Plus 对 null 值
 * 选项告警且会把禁用行误判为已选中），故以空串哨兵表达「当前版本」语义，
 * 与旧 `viewVersion === null` 判定等价（空串即非历史版本）。
 */
const CURRENT_VERSION_SENTINEL = ''

/** 任何显式版本选择都是历史（不可变）视图（旧 :164-167） */
const isHistoricalVersion = computed(() => viewVersion.value !== CURRENT_VERSION_SENTINEL)

/**
 * 冻结/不可写选中周期且有待启用草稿，供持有平台写权限的操作者（旧 :176-180）：
 * 启用新版本保持隐藏（周期配置写），提示切到可写周期；只读用户绝不看到该提示
 * （他们的问题是缺少授权，而非周期状态）。
 */
const frozenEnableHintVisible = computed(() => {
  const t = template.value
  return Boolean(
    t &&
    t.status === 'ENABLED' &&
    t.currentDraftVersion &&
    !props.canWrite &&
    props.hasWritePermission
  )
})

/** 可选版本（旧 :181-192）：启用版本 + 草稿版本 + 生命周期历史目标版本，降序 */
const availableVersions = computed(() => {
  const versions: number[] = []
  const t = template.value
  if (!t) return versions
  if (t.activeVersion) versions.push(t.activeVersion)
  if (t.currentDraftVersion) versions.push(t.currentDraftVersion)
  if (t.lifecycleHistory) {
    t.lifecycleHistory.forEach((entry) => {
      if (entry.targetVersion && versions.indexOf(entry.targetVersion) === -1) {
        versions.push(entry.targetVersion)
      }
    })
  }
  return versions.sort((a, b) => b - a)
})

/** 只读渲染准备（旧 setupRender :235-258） */
function setupRender(): void {
  const doc = template.value && template.value.templateDocument
  renderError.value = null
  if (!doc || typeof doc !== 'object') {
    renderReady.value = false
    renderFormJson.value = null
    return
  }
  // 归一化克隆供渲染层消费；权威 templateDocument 绝不被预览修改
  const result = tryNormalizeVFormDocument(doc)
  if (!result.ok) {
    renderReady.value = false
    renderFormJson.value = null
    renderError.value =
      (result.error && (result.error as { userMessage?: string }).userMessage) ||
      '模板文档不是可渲染的表单结构'
    return
  }
  renderFormJson.value = result.document
  renderFormData.value = {}
  renderOptionData.value = {}
  renderReady.value = true
}

/** 详情加载（旧 loadDetail :201-234） */
function loadDetail(): void {
  const seq = ++loadSeq
  const period = props.period
  const detail = props.detail
  // 父级下发的权威详情属于同根同周期时直消费，否则回落权威 GET；
  // 历史版本视图始终保持自己的版本范围 GET
  if (
    viewVersion.value === CURRENT_VERSION_SENTINEL &&
    detail &&
    detail.templateId === props.templateId &&
    detail.effectiveFromPeriod &&
    period &&
    detail.effectiveFromPeriod.periodType === period.periodType &&
    detail.effectiveFromPeriod.periodKey === period.periodKey
  ) {
    template.value = detail
    loading.value = false
    error.value = null
    setupRender()
    return
  }
  if (!period) {
    loading.value = false
    error.value = '模板详情加载失败，请重试'
    return
  }
  const params: { periodType: string; periodKey: string; version?: number } = {
    periodType: period.periodType,
    periodKey: period.periodKey
  }
  if (viewVersion.value !== CURRENT_VERSION_SENTINEL) {
    params.version = viewVersion.value as number
  }
  loading.value = true
  error.value = null
  renderReady.value = false
  getTemplate(props.templateId, params)
    .then((data) => {
      if (seq !== loadSeq) return
      template.value = data
      loading.value = false
      setupRender()
    })
    .catch(() => {
      if (seq !== loadSeq) return
      loading.value = false
      // 普通读：全局拦截器已弹一次后端 message，只保留通用 fail-closed 态
      error.value = '模板详情加载失败，请重试'
    })
}

watch(
  () => props.detail,
  () => loadDetail()
)
watch(
  () => props.templateId,
  () => {
    viewVersion.value = CURRENT_VERSION_SENTINEL
    loadDetail()
  }
)
loadDetail()

/* ------------------------------ 标签映射与格式化 ------------------------------ */
/* 状态/内容类型/评价方式/审计人与周期文案统一取自 models/template-display
   （旧 TemplateDetail.vue:262-301 的同一组映射，避免多页重复实现）；
   生命周期历史的 command 映射与时间格式化见 TemplateLifecycleHistory.vue。 */
</script>

<style scoped>
.template-detail {
  padding: 4px 8px;
}
.version-select {
  width: 120px;
  max-width: 100%;
}
.historical-tag {
  margin-left: 8px;
}
.section-title {
  margin: 20px 0 12px;
  font-weight: 600;
}
.document-preview {
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
  padding: 16px;
  background: var(--el-bg-color);
  overflow-x: auto;
}
.version-selector {
  margin: 16px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.detail-actions {
  margin-top: 20px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.frozen-enable-hint {
  margin-bottom: 12px;
}
.audit-cell {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}
.lifecycle-meta {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
</style>
