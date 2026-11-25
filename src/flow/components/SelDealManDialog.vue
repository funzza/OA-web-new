<script setup lang="ts">
/**
 * 选下一环节处理人公共弹窗
 * 对照旧前端：src/views/flow/base/sel_deal_man/SelDealMan.vue:1-184
 */

import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaOrgTree from '@/components/org/OaOrgTree.vue'
import { ensureArray } from '@/core/utils/safeArray'
import { pageStaffApi, type StaffItem } from '@/api/staff'
import type { OrgTreeNode } from '@/api/sys/org'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    appendToBody?: boolean
  }>(),
  {
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', staff: StaffItem): void
  (e: 'cancel'): void
}>()

const isOnLine = ref<number | string>('')
const staffName = ref('')
const selectedOrgId = ref<string | number>('')
const selectedEntId = ref<string | number>('')

const staffList = ref<StaffItem[]>([])
const selectedStaff = ref<StaffItem | null>(null)
const loading = ref(false)

async function loadStaffs() {
  loading.value = true
  try {
    const res = await pageStaffApi({
      pageSize: 200000,
      pageNo: 1,
      entId: selectedEntId.value || undefined,
      orgId: selectedOrgId.value || undefined,
      hasUser: 1,
      isOnLine: isOnLine.value !== '' ? Number(isOnLine.value) : undefined,
      staffName: staffName.value ? staffName.value.trim() : undefined,
      state: 1,
      deleteMark: 0
    })
    staffList.value = ensureArray<StaffItem>(res?.list)
  } catch {
    staffList.value = []
  } finally {
    loading.value = false
  }
}

function onNodeClick(node: OrgTreeNode) {
  if (node.orgType === 1) {
    selectedEntId.value = node.orgId
    selectedOrgId.value = ''
  } else {
    selectedEntId.value = ''
    selectedOrgId.value = node.orgId
  }
  loadStaffs()
}

function onSearch() {
  loadStaffs()
}

function onReset() {
  isOnLine.value = ''
  staffName.value = ''
  selectedOrgId.value = ''
  selectedEntId.value = ''
  selectedStaff.value = null
  loadStaffs()
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      selectedStaff.value = null
      onReset()
    }
  },
  { immediate: true }
)

function onConfirm() {
  if (!selectedStaff.value) {
    ElMessage.warning('请选择处理人！')
    return
  }
  emit('confirm', selectedStaff.value)
  emit('update:modelValue', false)
}

function onCancel() {
  emit('cancel')
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :append-to-body="props.appendToBody"
    title="选择人员"
    width="860px"
    confirm-text="确认"
    cancel-text="取消"
    @update:model-value="(val: boolean) => emit('update:modelValue', val)"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div class="sel-deal-man">
      <!-- 顶部筛选条件 -->
      <div class="filter-bar">
        <div class="filter-item">
          <span class="filter-label">筛选条件</span>
          <el-select v-model="isOnLine" placeholder="全部" class="oa-field-w-xs" @change="onSearch">
            <el-option label="全部" value="" />
            <el-option label="上线" :value="1" />
          </el-select>
        </div>

        <div class="filter-item">
          <span class="filter-label">姓名</span>
          <el-input
            v-model="staffName"
            placeholder="请输入姓名"
            clearable
            class="oa-field-w-sm"
            @keyup.enter="onSearch"
          />
        </div>

        <div class="filter-actions">
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="onReset">重置</el-button>
        </div>
      </div>

      <!-- 左右两栏布局 -->
      <div class="stage-grid">
        <!-- 左侧机构树 -->
        <div class="card tree-pane">
          <div class="pane-header">选择机构</div>
          <div class="pane-body">
            <OaOrgTree @node-click="onNodeClick" />
          </div>
        </div>

        <!-- 右侧员工单选 -->
        <div class="card staff-pane">
          <div class="pane-header">选择用户</div>
          <div v-loading="loading" class="pane-body">
            <div v-if="staffList.length > 0" class="staff-radio-list">
              <label
                v-for="item in staffList"
                :key="item.staffId"
                class="staff-radio-item"
                :class="{ active: selectedStaff?.staffId === item.staffId }"
              >
                <input
                  type="radio"
                  name="selectedStaffRadio"
                  :value="item.staffId"
                  :checked="selectedStaff?.staffId === item.staffId"
                  @change="selectedStaff = item"
                />
                <span class="staff-name">{{ item.staffName }}</span>
                <span v-if="item.stationName" class="station-name">({{ item.stationName }})</span>
              </label>
            </div>
            <div v-else class="empty-hint">暂无数据</div>
          </div>
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.sel-deal-man {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;

  .filter-label {
    font-size: var(--font-size-small);
    color: var(--text);
    flex: none;
  }
}

.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.oa-field-w-xs {
  width: 120px;
  max-width: 100%;
}

.oa-field-w-sm {
  width: 160px;
  max-width: 100%;
}

.stage-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.tree-pane,
.staff-pane {
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.pane-header {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  padding: 10px 14px;
  background: var(--table-header-bg);
  border-bottom: 1px solid var(--table-border);
}

.pane-body {
  height: 360px;
  overflow-y: auto;
  padding: 10px 12px;
}

.staff-radio-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.staff-radio-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--radius-button);
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: var(--table-hover-bg);
  }

  &.active {
    background: var(--pale);
    color: var(--blue);
  }

  input[type='radio'] {
    cursor: pointer;
  }

  .staff-name {
    font-size: var(--font-size-small);
    font-weight: 500;
  }

  .station-name {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.empty-hint {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}

@media (max-width: 680px) {
  .stage-grid {
    grid-template-columns: 1fr;
  }
}
</style>
