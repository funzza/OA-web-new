<template>
  <el-card class="form-section" shadow="never">
    <template #header><strong>部门影响配置</strong></template>

    <el-form-item label="启用部门影响">
      <el-switch
        :model-value="enabled"
        data-test="department-impact-switch"
        @update:model-value="emit('update:enabled', $event as boolean)"
      ></el-switch>
    </el-form-item>

    <!-- 保存即生效联动提示（旧 :371-379） -->
    <el-alert
      v-if="enabled"
      data-test="department-impact-linkage-hint"
      type="info"
      :closable="false"
      show-icon
      title="保存即生效：按同周期联动规则自动重新判断本周期结果"
      description="开启或改变部门影响并保存后，符合配置的本周期员工结果（包括已算完、已发布、已确认）的部门派生值可能自动更新；已发布结果如有变化，将追加新结果版本并进入待重新发布，重新发布后需重新确认。保存配置是唯一业务操作，没有第二个“应用联动”步骤。"
    ></el-alert>

    <template v-if="enabled">
      <!-- 关联部门级联（旧 :382-391）：orgId 取值 / orgName 标签 / 单选任意层级 -->
      <el-form-item label="关联部门">
        <el-cascader
          :model-value="orgId"
          :options="cascaderOptions"
          :props="{
            value: 'orgId',
            label: 'orgName',
            children: 'children',
            checkStrictly: true,
            emitPath: false
          }"
          placeholder="请选择部门"
          clearable
          filterable
          class="full-width"
          data-test="department-impact-org"
          @update:model-value="emit('update:orgId', $event as string | number | null)"
        ></el-cascader>
        <div v-if="orgTreeError" class="option-status-line">
          <span class="option-status-error">部门列表加载失败，请重试</span>
          <el-button text type="primary" size="small" @click="emit('org-retry')">重试</el-button>
        </div>
        <div v-else-if="orgTreeLoaded && orgTreeOptions.length === 0" class="option-status-line">
          <span class="option-status-muted">暂无可选部门</span>
        </div>
      </el-form-item>

      <!-- 影响模式（旧 :404-412） -->
      <el-form-item label="影响模式">
        <el-radio-group
          :model-value="mode"
          @update:model-value="emit('update:mode', $event as string)"
        >
          <el-radio value="REGULAR">常规影响</el-radio>
          <el-radio value="IMMEDIATE">立即影响</el-radio>
        </el-radio-group>
        <div class="form-tip">
          常规影响：奖励连续月份达到阈值后适用部门系数；立即影响：首月即采用部门原始系数
        </div>
      </el-form-item>
    </template>
  </el-card>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——部门影响配置区（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :364-414 的"部门影响配置"卡片等价改写（只读参照 76d3468 基准）：启用
 * 开关 + 保存即生效联动提示 + 关联部门级联（orgId/orgName/children，
 * checkStrictly + emitPath:false）+ 影响模式 radio（REGULAR/IMMEDIATE）+
 * 固定提示文案。组织树的加载/失败/空态由视图编排（toOrgCascaderTree
 * 共享层转换），本组件只承接展示与回传。
 * 本组件置于外层 el-form 内，控件禁用随 el-form :disabled 上下文级联。
 */
import { computed } from 'vue'
import type { CascaderOption } from 'element-plus'
import type { OrgCascaderNode } from '@/modules/performance-shared'

const props = defineProps<{
  /** 启用部门影响（旧 form.departmentImpact.enabled） */
  enabled: boolean
  /** 关联部门 id（旧 form.departmentImpact.orgId） */
  orgId: string | number | null
  /** 影响模式（REGULAR | IMMEDIATE，旧 form.departmentImpact.mode） */
  mode: string
  /** 组织树级联选项（旧 orgTreeOptions，toOrgCascaderTree 转换结果） */
  orgTreeOptions: OrgCascaderNode[]
  /** 组织树读取失败（旧 orgTreeError，可重试行） */
  orgTreeError: boolean
  /** 组织树已加载（旧 orgTreeLoaded，与空选项共同构成"暂无可选部门"） */
  orgTreeLoaded: boolean
}>()

const emit = defineEmits<{
  (e: 'update:enabled', value: boolean): void
  (e: 'update:orgId', value: string | number | null): void
  (e: 'update:mode', value: string): void
  /** 组织树重试（旧 loadOrgTree） */
  (e: 'org-retry'): void
}>()

function toCascaderOptions(nodes: OrgCascaderNode[]): CascaderOption[] {
  return nodes.map((node) => ({
    orgId: node.orgId,
    orgName: node.orgName,
    children: node.children ? toCascaderOptions(node.children) : undefined
  }))
}

const cascaderOptions = computed<CascaderOption[]>(() => toCascaderOptions(props.orgTreeOptions))
</script>

<style scoped>
.form-section {
  margin-bottom: 20px;
}

.full-width {
  width: 100%;
}

.option-status-line {
  margin-top: 6px;
  font-size: var(--font-size-small);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.option-status-error {
  color: var(--red);
}

.option-status-muted {
  color: var(--perf-neutral-text);
}

.form-tip {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 4px;
}
</style>
