<template>
  <el-card class="form-section" shadow="never">
    <template #header><strong>基础配置</strong></template>

    <el-form-item label="启用考核">
      <el-switch
        :model-value="enabled"
        data-test="enabled-switch"
        @update:model-value="emit('update:enabled', $event as boolean)"
      ></el-switch>
    </el-form-item>

    <!-- 停用提示（旧 :138-146） -->
    <el-alert
      v-if="!enabled"
      data-test="disabled-config-hint"
      type="info"
      :closable="false"
      show-icon
      title="停用配置提示"
      description="停用仅保存停用状态，不删除已开始考核责任或撤销历史评分。"
    ></el-alert>

    <!-- 周期类型只读展示（旧 :148-154） -->
    <el-form-item label="周期类型">
      <div class="period-target-display">
        <el-tag size="small">{{ periodTypeLabel }}</el-tag>
        <span v-if="periodKey" class="period-target-key">{{ periodKey }}</span>
        <span class="period-target-hint"
          >（配置期已由管理列表选定，如需更换配置期请返回列表切换）</span
        >
      </div>
    </el-form-item>

    <!-- 考核表模板（旧 :156-225）：分页选项 + 加载失败/数据异常/全无可用三态 -->
    <el-form-item label="考核表模板">
      <PaginatedOptionSelect
        :model-value="templateId"
        :state="templateState"
        :options="templateOptions"
        :load-more-value="loadMoreTemplatesValue"
        load-more-label="加载更多模板…"
        placeholder="请选择模板"
        load-error-text="模板选项加载失败，请重试"
        data-invalid-text="模板选项返回数据异常，请重试"
        :empty-hint-text="'本期暂无可用模板，需先创建并启用模板后才能选择'"
        @update:model-value="emit('update:templateId', $event as string | number | null)"
        @load-more="emit('template-load-more')"
        @retry="emit('template-retry')"
      >
        <template #extra-action>
          <el-button
            v-if="canManageTemplates"
            text
            type="primary"
            size="small"
            @click="emit('template-manage')"
          >
            前往模板管理
          </el-button>
        </template>
      </PaginatedOptionSelect>

      <!-- 绑定模板入口（旧 :199-224；T-0041 边界：点击跳模板管理占位路由） -->
      <div class="bound-template-entry">
        <span v-if="!boundEntry.templateId" class="bound-template-hint">
          {{ boundEntry.message }}
        </span>
        <span v-if="boundEntry.templateName" class="bound-template-name">
          已绑定考核表：{{ boundEntry.templateName }}
        </span>
        <span v-if="boundEntry.canNavigate" class="bound-template-root-id">
          编辑目标模板根 ID：{{ boundEntry.templateRootId }}
        </span>
        <!-- 旧 :disabled="false" 恒假死绑定不迁（旧 :213-214，核对表 §3.5） -->
        <el-button
          v-if="boundEntry.canNavigate"
          text
          type="primary"
          size="small"
          data-test="open-bound-template"
          @click="emit('open-bound-template')"
          >打开绑定模板</el-button
        >
        <span v-else-if="boundEntry.templateId" class="bound-template-hint">
          {{ boundEntry.message }}
        </span>

        <span v-if="boundEntry.templateId" class="bound-template-diagnostic">
          当前绑定模板版本 ID：{{ boundEntry.templateId }}
        </span>
      </div>
    </el-form-item>

    <!-- 个人系数方案（旧 :227-270）：与模板下拉同构 -->
    <el-form-item label="个人系数方案">
      <PaginatedOptionSelect
        :model-value="personalSchemeId"
        :state="schemeState"
        :options="schemeOptions"
        :load-more-value="loadMoreSchemesValue"
        load-more-label="加载更多方案…"
        placeholder="请选择方案"
        load-error-text="个人方案选项加载失败，请重试"
        data-invalid-text="个人方案选项返回数据异常，请重试"
        :empty-hint-text="'本期暂无可用个人方案，需先创建并启用方案后才能选择'"
        @update:model-value="emit('update:personalSchemeId', $event as string | number | null)"
        @load-more="emit('scheme-load-more')"
        @retry="emit('scheme-retry')"
      >
        <template #extra-action>
          <el-button
            v-if="canManageSchemes"
            text
            type="primary"
            size="small"
            @click="emit('scheme-manage')"
          >
            前往方案管理
          </el-button>
        </template>
      </PaginatedOptionSelect>
    </el-form-item>

    <!-- 发布组（旧 :272-287）：ENABLED 选项，失败静默由编排层承接 -->
    <el-form-item label="发布组">
      <el-select
        :model-value="publisherGroupId"
        placeholder="请选择发布组"
        clearable
        filterable
        class="full-width"
        data-test="publisher-group-select"
        @update:model-value="emit('update:publisherGroupId', $event as string | number | null)"
      >
        <el-option
          v-for="g in publisherGroupOptions"
          :key="g.groupId"
          :label="g.name"
          :value="g.groupId"
        ></el-option>
      </el-select>
    </el-form-item>
  </el-card>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——基础配置区（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :131-288 的"基础配置"卡片等价改写（只读参照 76d3468 基准）：启用考核
 * 开关 + 停用提示 + 周期类型只读展示 + 考核表模板/个人系数方案/发布组
 * 三个下拉 + 绑定模板入口。
 *
 * 模板/方案下拉复用前置分组交付的 PaginatedOptionSelect + useOptionList
 * （选项管道与"加载更多"/不可用哨兵拦截在组件与 composable 内承接，旧
 * handleTemplateSelect/handleSchemeSelect :1178-1193/:1231-1243 语义不变）。
 * 绑定模板入口按旧闸门（canNavigate，:774-802）显示；T-0041 边界下点击
 * 上抛事件、由视图跳模板管理占位路由（核对表差异 §3.2）。
 * 本组件置于外层 el-form 内，控件禁用随 el-form :disabled 上下文级联。
 */
import PaginatedOptionSelect from '../PaginatedOptionSelect.vue'
import {
  LOAD_MORE_TEMPLATES_VALUE,
  LOAD_MORE_SCHEMES_VALUE
} from '../../../models/template-scheme-options'
import type { MappedOption, OptionState } from '../../../models/template-scheme-options'
import type { OaId } from '@/api/performance-v2-settings'

/** 绑定模板入口展示视图（模型 resolveBoundTemplateEntry 返回 + 视图跨类型拦截分支的公共形状） */
interface BoundEntryView {
  templateId?: unknown
  templateRootId?: unknown
  templateName?: string | null
  canNavigate: boolean
  message: string
}

/** 发布组下拉选项行 */
interface PublisherGroupOption {
  groupId: OaId
  name: string
}

defineProps<{
  /** 启用考核（旧 form.enabled） */
  enabled: boolean
  /** 周期类型展示标签（月度/季度，统一走模型 cycleTypeLabel） */
  periodTypeLabel: string
  /** 周期 key 展示（旧 period.periodKey） */
  periodKey: string
  /** 绑定的模板版本 id（旧 form.templateId，行的 enabledVersionId） */
  templateId: string | number | null
  /** 绑定的个人方案版本 id（旧 form.personalSchemeId） */
  personalSchemeId: string | number | null
  /** 发布组 id（旧 form.publisherGroupId） */
  publisherGroupId: string | number | null
  /** 模板选项状态（useOptionList.state） */
  templateState: OptionState
  /** 模板选项视图（useOptionList.optionsView，含保留提示行） */
  templateOptions: MappedOption[]
  /** 方案选项状态 */
  schemeState: OptionState
  /** 方案选项视图 */
  schemeOptions: MappedOption[]
  /** 模板管理入口权限（旧 canManageTemplates = perf:template:read && perf:template:save） */
  canManageTemplates: boolean
  /** 方案管理入口权限（旧 canManageSchemes） */
  canManageSchemes: boolean
  /** 绑定模板入口展示视图（旧 boundTemplateEntry） */
  boundEntry: BoundEntryView
  /** 发布组选项（旧 publisherGroupOptions） */
  publisherGroupOptions: PublisherGroupOption[]
}>()

const emit = defineEmits<{
  (e: 'update:enabled', value: boolean): void
  (e: 'update:templateId', value: string | number | null): void
  (e: 'update:personalSchemeId', value: string | number | null): void
  (e: 'update:publisherGroupId', value: string | number | null): void
  /** 模板"加载更多"伪选项触发（旧 loadTemplateOptions(false)） */
  (e: 'template-load-more'): void
  /** 模板选项状态行重试（旧 reloadTemplateOptions） */
  (e: 'template-retry'): void
  /** 方案"加载更多" */
  (e: 'scheme-load-more'): void
  /** 方案选项状态行重试 */
  (e: 'scheme-retry'): void
  /** 前往模板管理（旧 goTemplateManagement） */
  (e: 'template-manage'): void
  /** 前往方案管理（旧 goSchemeManagement） */
  (e: 'scheme-manage'): void
  /** 打开绑定模板（T-0041 边界：视图改跳模板管理占位路由） */
  (e: 'open-bound-template'): void
}>()

/** "加载更多"伪选项哨兵值（契约不变） */
const loadMoreTemplatesValue = LOAD_MORE_TEMPLATES_VALUE
const loadMoreSchemesValue = LOAD_MORE_SCHEMES_VALUE
</script>

<style scoped>
.form-section {
  margin-bottom: 20px;
}

.full-width {
  width: 100%;
}

.period-target-display {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.period-target-key {
  font-weight: 600;
  color: var(--text);
}

.period-target-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}

.bound-template-entry {
  margin-top: 6px;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bound-template-hint {
  color: var(--perf-warning-hint);
}

.bound-template-name {
  font-weight: 500;
  color: var(--text);
}

.bound-template-diagnostic {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
