<template>
  <!-- 选择来源面板（旧 TemplateEditor.vue:163-273） -->
  <el-dialog
    :model-value="visible"
    title="选择来源"
    width="960px"
    top="8vh"
    append-to-body
    class="perf-v2-source-panel-dialog"
    :close-on-click-modal="false"
    @update:model-value="(v) => emit('update:visible', v)"
  >
    <el-tabs :model-value="activeTab" @update:model-value="onTabChange">
      <!-- 标准母版 tab（旧 :173-211） -->
      <el-tab-pane label="标准母版" name="preset">
        <div class="source-toolbar">
          <el-input
            :model-value="presetName"
            placeholder="按名称筛选"
            clearable
            size="small"
            class="source-search-input"
            @update:model-value="onPresetNameInput"
            @keyup.enter="onPresetSearch"
            @clear="onPresetSearch"
          ></el-input>
          <el-button size="small" :loading="presetLoading" @click="onPresetSearch">查询</el-button>
        </div>
        <div v-if="presetError" class="source-inline-error">
          <el-alert :title="presetError" type="error" :closable="false" show-icon></el-alert>
        </div>
        <div v-if="detailError" class="source-inline-error">
          <el-alert :title="detailError" type="error" :closable="false" show-icon></el-alert>
        </div>
        <el-table
          v-loading="presetLoading"
          :data="presetItems"
          size="small"
          empty-text="暂无可用的标准母版"
        >
          <el-table-column prop="name" label="名称" min-width="220"></el-table-column>
          <el-table-column prop="updatedAt" label="更新时间" min-width="160"></el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }">
              <el-button link type="primary" @click="$emit('presetUse', row)">使用此设计</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-pagination
          v-if="presetTotal > 0"
          layout="total, prev, pager, next"
          :total="presetTotal"
          :page-size="10"
          :current-page="presetPage"
          class="source-pagination"
          @current-change="onPresetPageChange"
        ></el-pagination>
      </el-tab-pane>

      <!-- 同部门模板 tab（旧 :212-271：仅普通模板模式开放，母版模式不渲染此页签） -->
      <el-tab-pane v-if="!presetMode" label="同部门模板" name="dept">
        <!-- 员工配置入口带目标员工部门上下文；管理页入口需显式选部门。
             部门绝不从部门名或管理员自身部门推断。 -->
        <template v-if="sourceOrgProvided">
          <div v-if="isPresentValue(activeOrgId)" class="source-dept-line">
            当前部门：{{ sourceOrgName || '未命名部门' }}
          </div>
          <div v-else class="source-dept-line source-dept-empty">
            该员工当前没有可用部门，无法使用同部门模板来源。
          </div>
        </template>
        <template v-else>
          <div class="source-dept-line">
            <span class="source-dept-label">选择部门：</span>
            <el-cascader
              :model-value="selectedOrgId"
              :options="cascaderOptions"
              :props="orgCascaderProps"
              placeholder="请选择部门"
              clearable
              filterable
              class="source-dept-cascader"
              @update:model-value="onOrgChange"
            ></el-cascader>
            <span v-if="orgTreeLoading" class="source-dept-hint">部门列表加载中…</span>
            <span v-else-if="orgTreeError" class="source-dept-hint source-dept-error">
              部门列表加载失败，请重试
            </span>
            <span
              v-else-if="orgTreeLoaded && !orgTree.length"
              class="source-dept-hint source-dept-empty"
            >
              暂无可选部门
            </span>
          </div>
          <div v-if="!isPresentValue(selectedOrgId)" class="source-dept-line source-dept-empty">
            请先选择部门，再查看该部门可参考的考核模板。
          </div>
        </template>

        <div v-if="deptError" class="source-inline-error">
          <el-alert :title="deptError" type="error" :closable="false" show-icon></el-alert>
        </div>
        <div v-if="detailError" class="source-inline-error">
          <el-alert :title="detailError" type="error" :closable="false" show-icon></el-alert>
        </div>
        <el-table
          v-if="isPresentValue(activeOrgId)"
          v-loading="deptLoading"
          :data="deptItems"
          size="small"
          empty-text="该部门在当前周期暂无可参考的模板"
        >
          <el-table-column prop="name" label="名称" min-width="220"></el-table-column>
          <el-table-column prop="orgName" label="所属部门" min-width="160"></el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }">
              <el-button link type="primary" @click="$emit('deptUse', row)">使用此设计</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-pagination
          v-if="deptTotal > 0"
          layout="total, prev, pager, next"
          :total="deptTotal"
          :page-size="10"
          :current-page="deptPage"
          class="source-pagination"
          @current-change="onDeptPageChange"
        ></el-pagination>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 选择来源面板（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue:163-273` 的
 * 嵌套来源面板等价改写（只读参照 76d3468 基准）。两个业务来源：ENABLED 标准
 * 母版 / 同部门普通模板（显式部门）。加载、序号防护与注入消毒在
 * useTemplateSources。
 */
import { computed, ref } from 'vue'
import type { PropType } from 'vue'
import type { CascaderOption } from 'element-plus'
import type { OrgCascaderNode } from '@/modules/performance-shared'
import type { TemplatePresetListItem, TemplateReuseSourceRow } from '@/api/performance-v2-settings'
import { isPresentValue } from '../../models/valueGuards'

/** 组织 cascader 属性（旧 SOURCE_ORG_CASCADER_PROPS :304-310） */
const orgCascaderProps = {
  value: 'orgId',
  label: 'orgName',
  children: 'children',
  checkStrictly: true,
  emitPath: false
}

const props = defineProps({
  visible: { type: Boolean, default: false },
  presetMode: { type: Boolean, default: false },
  activeTab: { type: String, default: 'preset' },
  presetName: { type: String, default: '' },
  presetLoading: { type: Boolean, default: false },
  // 错误文案由 composable 以可空 ref 持有（null 即无错误），与默认值 null 对齐
  presetError: { type: String as PropType<string | null>, default: null },
  presetItems: { type: Array as PropType<TemplatePresetListItem[]>, default: () => [] },
  presetPage: { type: Number, default: 1 },
  presetTotal: { type: Number, default: 0 },
  deptName: { type: String, default: '' },
  deptLoading: { type: Boolean, default: false },
  // 错误文案由 composable 以可空 ref 持有（null 即无错误），与默认值 null 对齐
  deptError: { type: String as PropType<string | null>, default: null },
  deptItems: { type: Array as PropType<TemplateReuseSourceRow[]>, default: () => [] },
  deptPage: { type: Number, default: 1 },
  deptTotal: { type: Number, default: 0 },
  selectedOrgId: { type: [String, Number] as PropType<string | number | null>, default: null },
  // 部门树：composable 侧经共享层 toOrgCascaderTree 归一为 OrgCascaderNode[]
  orgTree: { type: Array as PropType<OrgCascaderNode[]>, default: () => [] },
  orgTreeLoading: { type: Boolean, default: false },
  orgTreeError: { type: Boolean, default: false },
  orgTreeLoaded: { type: Boolean, default: false },
  sourceOrgProvided: { type: Boolean, default: false },
  sourceOrgName: { type: String, default: '' },
  // 来源详情错误文案由 composable 以可空 ref 持有（null 即无错误）
  detailError: { type: String as PropType<string | null>, default: null },
  /** 当前生效部门 id（员工上下文优先，否则显式选择） */
  activeOrgId: { type: [String, Number] as PropType<string | number | null>, default: null }
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:activeTab', tab: 'preset' | 'dept'): void
  (e: 'update:presetName', value: string): void
  (e: 'update:deptName', value: string): void
  (e: 'update:selectedOrgId', value: string | number | null): void
  (e: 'presetSearch'): void
  (e: 'presetPageChange', page: number): void
  (e: 'presetUse', row: TemplatePresetListItem): void
  (e: 'deptSearch'): void
  (e: 'deptPageChange', page: number): void
  (e: 'deptUse', row: TemplateReuseSourceRow): void
}>()

function toCascaderOptions(nodes: OrgCascaderNode[]): CascaderOption[] {
  return nodes.map((node) => ({
    orgId: node.orgId,
    orgName: node.orgName,
    value: node.orgId,
    label: node.orgName,
    ...(node.children ? { children: toCascaderOptions(node.children) } : {})
  }))
}

const cascaderOptions = computed<CascaderOption[]>(() => toCascaderOptions(props.orgTree))

/** 母版名称筛选中间态（受控值由父级 composable 持有） */
const presetDraft = ref(props.presetName)

function onTabChange(tab: string | number): void {
  // tab 切换使在途来源详情响应失效（旧 watch sourceActiveTab :554）；
  // el-tabs 的 update:model-value 负载为 TabPaneName（string | number），
  // 仅本组件登记的两个页签名有效，其余值忽略、不改变态
  if (tab === 'preset' || tab === 'dept') {
    emit('update:activeTab', tab)
  }
}

function onPresetNameInput(value: string): void {
  presetDraft.value = value
  emit('update:presetName', value)
}

function onPresetSearch(): void {
  // Enter / 清空 / 点击查询都走同一条查询路径（trim 与页码重置由 composable 负责）
  emit('presetSearch')
}

function onPresetPageChange(page: number): void {
  emit('presetPageChange', page)
}

function onDeptPageChange(page: number): void {
  emit('deptPageChange', page)
}

function onOrgChange(value: unknown): void {
  // el-cascader 的 update:model-value 负载为 CascaderValue（单值或路径
  // 数组）| null | undefined；本组件配置 emitPath:false 且不开启 multiple，
  // 运行时只会是单值或空，故窄化为标量后透传，绝不猜测或拼装部门 id
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    emit('update:selectedOrgId', isPresentValue(value) ? value : null)
  }
}
</script>

<style scoped>
.source-search-input {
  width: 220px;
  max-width: 100%;
}
.source-dept-cascader {
  width: 320px;
  max-width: 100%;
}
.source-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.source-inline-error {
  margin-bottom: 8px;
}
.source-pagination {
  margin-top: 12px;
  text-align: right;
}
.source-dept-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: var(--font-size-caption);
}
.source-dept-label {
  color: var(--el-text-color-regular);
}
.source-dept-hint {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-placeholder);
}
.source-dept-hint.source-dept-error {
  color: var(--el-color-danger);
}
.source-dept-empty {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
</style>
