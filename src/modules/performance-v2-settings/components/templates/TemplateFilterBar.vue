<template>
  <!-- 模板筛选栏（旧 Templates.vue:82-115） -->
  <div class="filter-bar">
    <el-select
      :model-value="status"
      placeholder="状态筛选"
      clearable
      size="small"
      class="status-select"
      :disabled="!!listError"
      @change="onStatusChange"
      @clear="onStatusClear"
    >
      <el-option label="草稿" value="DRAFT"></el-option>
      <el-option label="已启用" value="ENABLED"></el-option>
      <el-option label="已停用" value="DISABLED"></el-option>
    </el-select>
    <!-- 关联员工发现：搜索作用于同一个模板列表 GET（可选 staffName）；
         Enter、搜索按钮或清空均以重置分页重载；键入只回写过滤器值不重载
         （EP 2.14.7 el-input 仅声明受控 prop modelValue，故用 :model-value） -->
    <el-input
      :model-value="staffName"
      placeholder="按关联员工姓名搜索"
      clearable
      size="small"
      class="staff-search-input"
      :disabled="!!listError"
      @keyup.enter="onSearch"
      @clear="onClear"
      @update:model-value="onStaffNameInput"
    >
      <template #append>
        <el-button :icon="Search" :disabled="!!listError" @click="onSearch"></el-button>
      </template>
    </el-input>
    <el-button
      v-if="canWriteSelectedPeriod"
      type="primary"
      :icon="Plus"
      size="small"
      :disabled="!!listError"
      @click="$emit('create')"
    >
      新建模板
    </el-button>
    <el-button :icon="Refresh" size="small" @click="$emit('refresh')">刷新</el-button>
  </div>
</template>

<script setup lang="ts">
/**
 * 模板筛选栏（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:82-115` 的筛选栏
 * 等价改写（只读参照 76d3468 基准）。控件、选项、禁用条件与旧逐字一致；
 * 姓名搜索经 trim 后随同一列表 GET 下发（服务端过滤，旧 :933-943）。
 *
 * 受控面（B1 返工）：EP 2.14.7 的 el-select/el-input 只声明受控 prop
 * `modelValue`（select.mjs:26、input.mjs:36），故一律 `:model-value` 绑定，
 * 旧 `:value=` 只会沦为 fallthrough 属性（原生输入恒空、选中项不回显、
 * showClear 永不出现）。键入只回写过滤器值（旧 v-model 语义），重载只由
 * Enter / 清空 / 搜索按钮触发（旧 :99-110 无逐键重载路径）。
 */
import { Plus, Refresh, Search } from '@element-plus/icons-vue'

const props = defineProps<{
  /** 周期可写闸门（旧 canWriteSelectedPeriod） */
  canWriteSelectedPeriod: boolean
  /** 列表失败文案（非空时禁用全部控件） */
  listError: string | null
  /** 状态筛选值 */
  status: string
  /** 关联员工姓名搜索值 */
  staffName: string
}>()

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'refresh'): void
  (e: 'statusChange', value: string): void
  (e: 'staffSearch', value: string): void
  /** 键入实时回显：只写过滤器值，不触发重载（旧 v-model="filters.staffName"） */
  (e: 'staffNameUpdate', value: string): void
}>()

/** 键入只回写过滤器值（旧 v-model 语义），不触发重载 */
function onStaffNameInput(value: string): void {
  emit('staffNameUpdate', value)
}

/** Enter / 点击搜索按钮：以当前受控值重载（trim 由 composable 负责） */
function onSearch(): void {
  emit('staffSearch', props.staffName)
}

/**
 * 清空输入：EP 2.14.7 el-input 的 clear 先 emit update:modelValue('') 再
 * emit clear（input.vue :328-334），空值已由受控面回写，此处显式以空值
 * 重载，语义同旧 `@clear="handleStaffNameSearch"`。
 */
function onClear(): void {
  emit('staffSearch', '')
}

/**
 * 选中项变化（带值）。el-select 清空时会先发一次 change(undefined)
 * （useSelect.mjs:319-323 的 valueOnClear 缺省 undefined），由 @clear 负责
 * 清空重载，故此处只处理有值选中，避免一次清空触发两次重载。
 */
function onStatusChange(value: string | undefined): void {
  if (value === undefined || value === null || value === '') return
  emit('statusChange', value)
}

/**
 * 清空状态筛选：el-select 的 clear 事件签名无载荷（useSelect.mjs:323），
 * 与带值的 change 分开处理；语义与旧实现一致——清空即回到「全部状态」。
 */
function onStatusClear(): void {
  emit('statusChange', '')
}
</script>

<style scoped>
.status-select {
  width: 150px;
  max-width: 100%;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.staff-search-input {
  width: 220px;
}
</style>
