<script setup lang="ts">
/**
 * 流程中心五合一列表顶部筛选过滤栏组件
 * 对照旧前端：src/views/flow/Index.vue:6-85
 * Wave 3：收敛杂色按钮层级、展开高级筛选时隐藏顶栏重复查询按钮、补齐 Jackson 空串守卫
 */

import { computed } from 'vue'
import { Search, Download, Operation } from '@element-plus/icons-vue'
import { usePermission } from '@/core/permission'
import type { FlowCateItem, FlowInfoSimpleItem } from '@/api/flow/center'
import { DATE_TYPE_OPTIONS, type FlowCenterType, type FlowCenterQueryParams } from '../types'

const props = withDefaults(
  defineProps<{
    type: FlowCenterType
    param: FlowCenterQueryParams
    cateLists?: FlowCateItem[]
    wfList?: FlowInfoSimpleItem[]
    showAdvanced?: boolean
    loading?: boolean
  }>(),
  {
    cateLists: () => [],
    wfList: () => [],
    showAdvanced: false,
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:param', val: FlowCenterQueryParams): void
  (e: 'update:showAdvanced', val: boolean): void
  (e: 'handle-is-h', isH: number | null): void
  (e: 'search'): void
  (e: 'reset'): void
  (e: 'toggle-year'): void
  (e: 'change-wf-cate', wfCateId: number | string): void
  (e: 'export'): void
}>()

const { hasPermission } = usePermission()
const canExport = computed<boolean>(() => hasPermission('process:inst:exportProc'))

const isCustomDateRange = computed<boolean>(() => {
  const raw = props.param.createTimeType
  return raw !== '' && raw !== null && raw !== undefined && Number(raw) === 6
})

function updateField<K extends keyof FlowCenterQueryParams>(key: K, val: FlowCenterQueryParams[K]) {
  emit('update:param', {
    ...props.param,
    [key]: val
  })
}

function onIsHClick(isH: number | null) {
  emit('handle-is-h', isH)
}

function onWfCateChange(val: string | number) {
  updateField('wfCateId', val)
  emit('change-wf-cate', val)
}

function onToggleAdvanced() {
  emit('update:showAdvanced', !props.showAdvanced)
}
</script>

<template>
  <div class="flow-center-filter-bar card">
    <!-- 顶栏主要切换与快速搜索区 -->
    <div class="filter-top-row">
      <div class="top-left">
        <!-- 非待办事项(type !== 3)：归档状态按钮组 -->
        <el-button-group v-if="props.type !== 3">
          <el-button
            :type="props.param.isH === null ? 'primary' : 'default'"
            @click="onIsHClick(null)"
          >
            全部
          </el-button>
          <el-button :type="props.param.isH === 0 ? 'primary' : 'default'" @click="onIsHClick(0)">
            未归档
          </el-button>
          <el-button :type="props.param.isH === 1 ? 'primary' : 'default'" @click="onIsHClick(1)">
            已归档
          </el-button>
        </el-button-group>

        <!-- 待办事项(type === 3)：流程名称关键字搜索输入框 -->
        <div v-else class="keyword-search">
          <el-input
            :model-value="props.param.wfTitle"
            placeholder="输入流程名称或标题关键字查询"
            clearable
            class="keyword-input"
            @update:model-value="(val) => updateField('wfTitle', val)"
            @keyup.enter="emit('search')"
          />
          <el-button
            v-if="!props.showAdvanced"
            type="primary"
            :icon="Search"
            class="top-search-btn"
            @click="emit('search')"
          >
            查询
          </el-button>
        </div>
      </div>

      <div class="top-right">
        <el-button v-if="canExport" :icon="Download" @click="emit('export')"> 导出 </el-button>
        <el-button
          :type="props.showAdvanced ? 'primary' : 'default'"
          :plain="props.showAdvanced"
          :icon="Operation"
          @click="onToggleAdvanced"
        >
          {{ props.showAdvanced ? '收起高级筛选' : '高级筛选' }}
        </el-button>
      </div>
    </div>

    <!-- 高级筛选折叠展开区 -->
    <el-collapse-transition>
      <div v-show="props.showAdvanced" class="advanced-filter-panel">
        <el-form label-width="82px" class="advanced-form">
          <div class="filter-grid">
            <el-form-item label="流程类型：">
              <el-select
                :model-value="props.param.wfCateId"
                placeholder="全部"
                clearable
                class="filter-select"
                @update:model-value="onWfCateChange"
              >
                <el-option label="全部" value="" />
                <el-option
                  v-for="item in props.cateLists"
                  :key="String(item.wfCateId)"
                  :label="item.cateName"
                  :value="item.wfCateId ?? ''"
                />
              </el-select>
            </el-form-item>

            <el-form-item label="流程名称：">
              <el-select
                :model-value="props.param.wfId"
                placeholder="全部"
                clearable
                class="filter-select"
                @update:model-value="(val) => updateField('wfId', val)"
              >
                <el-option label="全部" value="" />
                <el-option
                  v-for="item in props.wfList"
                  :key="String(item.wfId)"
                  :label="item.wfName"
                  :value="item.wfId ?? ''"
                />
              </el-select>
            </el-form-item>

            <el-form-item v-if="props.type !== 3" label="流程标题：">
              <el-input
                :model-value="props.param.wfTitle"
                placeholder="请输入流程标题关键字"
                clearable
                @update:model-value="(val) => updateField('wfTitle', val)"
                @keyup.enter="emit('search')"
              />
            </el-form-item>

            <el-form-item label="创建日期：">
              <el-select
                :model-value="props.param.createTimeType"
                placeholder="全部"
                class="filter-select"
                @update:model-value="(val) => updateField('createTimeType', val)"
              >
                <el-option
                  v-for="item in DATE_TYPE_OPTIONS"
                  :key="String(item.value)"
                  :label="item.text"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>

            <template v-if="isCustomDateRange">
              <el-form-item label="发起时间：">
                <el-date-picker
                  :model-value="props.param.beginDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  placeholder="开始时间"
                  class="date-picker-item"
                  @update:model-value="(val) => updateField('beginDate', val ?? '')"
                />
              </el-form-item>

              <el-form-item label="至：">
                <el-date-picker
                  :model-value="props.param.endDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  placeholder="结束时间"
                  class="date-picker-item"
                  @update:model-value="(val) => updateField('endDate', val ?? '')"
                />
              </el-form-item>
            </template>
          </div>

          <div class="advanced-actions-row">
            <div class="action-buttons-left">
              <el-button type="primary" :icon="Search" @click="emit('search')"> 查询 </el-button>
              <el-button @click="emit('reset')">重置</el-button>
            </div>

            <div class="action-buttons-right">
              <el-button
                :type="props.param.thisYear ? 'default' : 'primary'"
                :plain="!props.param.thisYear"
                @click="emit('toggle-year')"
              >
                {{ props.param.thisYear ? '全部数据' : '近一年数据' }}
              </el-button>
            </div>
          </div>
        </el-form>
      </div>
    </el-collapse-transition>
  </div>
</template>

<style scoped lang="scss">
.flow-center-filter-bar {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  padding: 14px 18px;
}

.filter-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.top-left {
  display: flex;
  align-items: center;
}

.keyword-search {
  display: flex;
  align-items: center;
  gap: 8px;
}

.keyword-input {
  width: 260px;
}

.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.advanced-filter-panel {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line-soft);
}

.advanced-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px 16px;

  @media (max-width: 1280px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
}

.filter-select,
.date-picker-item {
  width: 100%;
}

.advanced-actions-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
  padding-top: 10px;
  border-top: 1px dashed var(--line-soft);
}

.action-buttons-left,
.action-buttons-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
