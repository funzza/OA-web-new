<template>
  <el-dialog
    :model-value="visible"
    title="批量员工配置"
    width="500px"
    append-to-body
    @update:model-value="handleVisibleChange"
  >
    <el-form label-width="100px" size="small">
      <el-form-item label="操作类型">
        <el-select v-model="form.operationType" class="full-width">
          <el-option label="设置模板" value="template"></el-option>
          <el-option label="设置个人方案" value="personalScheme"></el-option>
          <el-option label="设置发布组" value="publisherGroup"></el-option>
          <el-option label="启用/停用" value="enabled"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item v-if="form.operationType === 'template'" label="模板">
        <PaginatedOptionSelect
          v-model="form.templateId"
          :state="templateState"
          :options="templateOptionsView"
          :load-more-value="LOAD_MORE_TEMPLATES_VALUE"
          load-more-label="加载更多模板…"
          placeholder="选择模板"
          load-error-text="模板选项加载失败，请重试"
          data-invalid-text="模板选项返回数据异常，请重试"
          empty-hint-text="本期暂无可用模板，需先创建并启用模板后才能选择"
          @load-more="handleTemplateLoadMore"
          @retry="handleTemplateRetry"
        ></PaginatedOptionSelect>
      </el-form-item>
      <el-form-item v-if="form.operationType === 'personalScheme'" label="个人方案">
        <PaginatedOptionSelect
          v-model="form.personalSchemeId"
          :state="schemeState"
          :options="schemeOptionsView"
          :load-more-value="LOAD_MORE_SCHEMES_VALUE"
          load-more-label="加载更多方案…"
          placeholder="选择方案"
          load-error-text="个人方案选项加载失败，请重试"
          data-invalid-text="个人方案选项返回数据异常，请重试"
          empty-hint-text="本期暂无可用个人方案，需先创建并启用方案后才能选择"
          @load-more="handleSchemeLoadMore"
          @retry="handleSchemeRetry"
        ></PaginatedOptionSelect>
      </el-form-item>
      <el-form-item v-if="form.operationType === 'publisherGroup'" label="发布组">
        <!-- form.publisherGroupId 为 unknown 入口（normalizeEnabledVersionId 契约），
             类型收窄经 script 投影（模板内联联合类型的 | 会被 vue/no-deprecated-filter
             误判为过滤器；清空 emit '' 仍由 buildBatchPatch 非空校验拦截） -->
        <el-select
          :model-value="publisherGroupValue"
          placeholder="选择发布组"
          clearable
          filterable
          class="full-width"
          @update:model-value="handlePublisherGroupChange"
        >
          <el-option
            v-for="g in groupOptions"
            :key="String(g.groupId)"
            :label="g.name"
            :value="g.groupId"
          ></el-option>
        </el-select>
      </el-form-item>
      <el-form-item v-if="form.operationType === 'enabled'" label="启用">
        <el-switch v-model="form.enabled"></el-switch>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="handleVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="saving" @click="handleConfirmClick">确认提交</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 批量员工配置弹窗（T-0038 G4 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigs.vue`（只读参照
 * 76d3468 基准）:263-362 的弹窗模板与 :429-444/:687-719 的弹窗态与打开
 * 管道拆出（Vue3 无 options modal 内嵌状态）。
 *
 * 行为要点（逐条对应旧实现）：
 * - 表单默认值（旧 :429-435,:690-696）：操作类型 template、各绑定值 null、
 *   启用开关 true；每次打开整体重置；
 * - 打开即重拉模板/方案选项（旧 :706-709）：**不带 status 过滤**（冻结绑定
 *   SPEC：可选性只看行 enabledVersionId），全新状态；发布组以
 *   listPublicationGroups(status:'ENABLED', pageSize:100) 重拉（仅第一页
 *   100 条为旧限制、失败静默——候选问题，见 G4.md 差异汇总 8/9）；
 * - "加载更多"伪选项与不可用哨兵的选择值拦截由地基 PaginatedOptionSelect
 *   承接（旧 handleBatchTemplateSelect/handleBatchSchemeSelect :795-821 的
 *   还原语义；v-model 恒保持真实选择值，旧 lastBatchXxxSelection 由地基
 *   组件内部 lastCommitted 等价承载）；
 * - 提交前置校验与 patch 构建走 useEmployeeConfigs.ts 导出的纯函数
 *   buildBatchPatch（旧 submitBatch :823-858：校验失败 warning 提示且不发
 *   确认框），校验通过 emit confirm 由页面继续 $confirm 与提交管道。
 *
 * 弹窗选项加载复用地基 useOptionList：批量场景无"已保存绑定"，savedId
 * 恒为 null，绝不产生保留提示行（旧弹窗亦无该机制）。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  listPersonalSchemes,
  listPublicationGroups,
  listTemplates
} from '@/api/performance-v2-settings'
import type { EmployeeConfigAggregate, PublicationGroupItem } from '@/api/performance-v2-settings'
import { useOptionList } from '../../composables/useOptionList'
import { buildBatchPatch } from '../../composables/useEmployeeConfigs'
import type { BatchConfigForm } from '../../composables/useEmployeeConfigs'
import {
  LOAD_MORE_SCHEMES_VALUE,
  LOAD_MORE_TEMPLATES_VALUE,
  createOptionState
} from '../../models/template-scheme-options'
import PaginatedOptionSelect from './PaginatedOptionSelect.vue'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 批量提交中（页面批量管道 batchSaving；确认按钮 loading） */
  saving: boolean
  /** 当前选中周期（页面保证弹窗仅在 hasValidPeriod 守卫内打开） */
  period: () => { periodType: string; periodKey: string }
}>()

const emit = defineEmits<{
  /** visible 同步（v-model:visible；取消按钮与右上角关闭同走此事件） */
  (e: 'update:visible', value: boolean): void
  /** 前置校验通过后的确认事件（patch 已按操作类型构建，页面继续确认框与提交） */
  (e: 'confirm', patch: Partial<EmployeeConfigAggregate>): void
}>()

/** 表单（旧 data.batchForm；默认值同旧 :429-435） */
const form = reactive<BatchConfigForm>({
  operationType: 'template',
  templateId: null,
  personalSchemeId: null,
  publisherGroupId: null,
  enabled: true
})

/** 发布组选项（旧 data.batchGroupOptions；status ENABLED 仅第一页 100 条） */
const groupOptions = ref<PublicationGroupItem[]>([])

/**
 * 模板选项管道（旧 loadBatchTemplateOptions :726-756 的加载态/token 面由
 * useOptionList 承接；新 api 层 resolve 解包 data，此处回包一层封套供
 * mapOptionPage 按冻结契约校验）。
 */
const {
  state: templateState,
  optionsView: templateOptionsView,
  load: loadTemplatePage,
  reload: reloadTemplateOptions
} = useOptionList({
  fetchPage: (params) => listTemplates(params).then((data) => ({ data })),
  period: props.period,
  savedId: () => null,
  noticeKey: '__batch_template_bound_notice__',
  noticeLabelPrefix: '当前绑定版本 ID '
})

/** 个人方案选项管道（旧 loadBatchSchemeOptions :758-788 同构） */
const {
  state: schemeState,
  optionsView: schemeOptionsView,
  load: loadSchemePage,
  reload: reloadSchemeOptions
} = useOptionList({
  fetchPage: (params) => listPersonalSchemes(params).then((data) => ({ data })),
  period: props.period,
  savedId: () => null,
  noticeKey: '__batch_scheme_bound_notice__',
  noticeLabelPrefix: '当前绑定方案版本 ID '
})

/** 重置表单为默认值（旧 openBatchDialog :690-696） */
function resetForm(): void {
  form.operationType = 'template'
  form.templateId = null
  form.personalSchemeId = null
  form.publisherGroupId = null
  form.enabled = true
}

/** 发布组选项加载（旧 :711-718：ENABLED + pageSize 100；失败静默） */
function loadGroupOptions(): void {
  const current = props.period()
  listPublicationGroups({
    periodType: current.periodType,
    periodKey: current.periodKey,
    status: 'ENABLED',
    pageSize: 100
  }).then(
    function (data) {
      groupOptions.value = (data && data.items) || []
    },
    function () {
      // 旧 :718 静默吞掉失败（候选问题，见 G4.md 差异汇总 9）
    }
  )
}

/** 发布组下拉绑定值：unknown 契约字段向 el-select 的收窄投影 */
const publisherGroupValue = computed(function () {
  return form.publisherGroupId as string | number | undefined
})

/** 发布组下拉回写（el-select 清空 emit '' 仍由 buildBatchPatch 非空校验拦截） */
function handlePublisherGroupChange(value: string | number): void {
  form.publisherGroupId = value
}

/** 弹窗打开：重置表单 + 全新选项状态并重拉（旧 openBatchDialog :687-719） */
watch(
  () => props.visible,
  function (visible) {
    if (!visible) return
    resetForm()
    templateState.value = createOptionState()
    schemeState.value = createOptionState()
    void loadTemplatePage(true)
    void loadSchemePage(true)
    loadGroupOptions()
  }
)

/** "加载更多模板…"伪选项：恢复由地基组件完成后续传下一页（旧 :796-799） */
function handleTemplateLoadMore(): void {
  void loadTemplatePage(false)
}

/** 模板选项状态行重试（旧 :296-303 的重试按钮） */
function handleTemplateRetry(): void {
  void reloadTemplateOptions()
}

/** "加载更多方案…"伪选项（旧 :810-813 同构） */
function handleSchemeLoadMore(): void {
  void loadSchemePage(false)
}

/** 方案选项状态行重试（旧 :334-341 同构） */
function handleSchemeRetry(): void {
  void reloadSchemeOptions()
}

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/**
 * 确认提交：前置校验与 patch 构建（旧 submitBatch :823-858 的前端段），
 * 校验失败 warning 且不发确认框；通过后交页面确认框与提交管道。
 */
function handleConfirmClick(): void {
  const result = buildBatchPatch({ ...form })
  if (!result.ok) {
    ElMessage.warning(result.warning)
    return
  }
  emit('confirm', result.patch)
}
</script>

<style scoped>
.full-width {
  width: 100%;
}
</style>
