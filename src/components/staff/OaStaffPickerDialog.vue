<script setup lang="ts">
/**
 * 通用选员工弹窗组件
 * 对齐旧 StaffSelector.vue 与 SelectUser.vue:254-261
 * 支持单选/多选模式、当前页全选、已选标签管理以及左侧机构树联动 (orgType === 1 分支)
 * 默认调用 pageStaffApi（state: 1, deleteMark: 0），支持 validOnly 切换 pageValidStaffApi
 */
import { ref, computed, watch } from 'vue'
import OaDialog from '../dialog/OaDialog.vue'
import OaOrgTree from '../org/OaOrgTree.vue'
import OaSensitiveText from '../sensitive/OaSensitiveText.vue'
import { pageStaffApi, pageValidStaffApi, type StaffItem } from '@/api/staff'
import type { OrgTreeNode } from '@/api/sys/org'
import { Search } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    multiple?: boolean
    showOrgTree?: boolean
    hasUser?: string | number | boolean | null
    validOnly?: boolean
    width?: string | number
    selected?: StaffItem | StaffItem[] | null
  }>(),
  {
    title: '选择员工',
    multiple: false,
    showOrgTree: true,
    hasUser: null,
    validOnly: false,
    width: '920px',
    selected: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', selection: StaffItem | StaffItem[]): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const loading = ref(false)
const staffList = ref<StaffItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)

const staffNameFilter = ref('')
const stationNameFilter = ref('')
const currentOrgId = ref<number | string>('')
const currentEntId = ref<number | string>('')

// 选中状态
const singleSelected = ref<StaffItem | null>(null)
const multiSelectedList = ref<StaffItem[]>([])

/**
 * 归一化 hasUser：falsy 值转为 undefined，避免序列化为 "false" 触发 MyBatis hasUser != '' 误判
 */
function normalizeHasUser(val: unknown): boolean | string | number | undefined {
  if (val === true || val === 1 || val === '1') {
    return val
  }
  return undefined
}

async function loadStaff() {
  loading.value = true
  try {
    const params = {
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      entId: currentEntId.value || undefined,
      orgId: currentOrgId.value || undefined,
      staffName: staffNameFilter.value.trim() || undefined,
      stationName: stationNameFilter.value.trim() || undefined,
      hasUser: normalizeHasUser(props.hasUser)
    }
    const res = props.validOnly
      ? await pageValidStaffApi(params)
      : await pageStaffApi({
          ...params,
          state: 1,
          deleteMark: 0
        })
    staffList.value = res.list || []
    total.value = res.total || 0
  } catch {
    staffList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/**
 * 组织机构节点点击联动（严格对齐 SelectUser.vue:254-261）
 */
function onOrgNodeClick(node: OrgTreeNode) {
  if (node.orgType === 1 || node.orgType === '1') {
    currentEntId.value = node.orgId
    currentOrgId.value = ''
  } else {
    currentEntId.value = ''
    currentOrgId.value = node.orgId
  }
  pageNo.value = 1
  loadStaff()
}

function onSearch() {
  pageNo.value = 1
  loadStaff()
}

function onReset() {
  staffNameFilter.value = ''
  stationNameFilter.value = ''
  currentOrgId.value = ''
  currentEntId.value = ''
  pageNo.value = 1
  loadStaff()
}

function onRowClick(row: StaffItem) {
  if (!props.multiple) {
    singleSelected.value = row
  }
}

function toggleMultiSelect(row: StaffItem) {
  const staff = row
  const index = multiSelectedList.value.findIndex((it) => it.staffId === staff.staffId)
  if (index >= 0) {
    multiSelectedList.value.splice(index, 1)
  } else {
    multiSelectedList.value.push(staff)
  }
}

function isStaffChecked(row: StaffItem): boolean {
  const staff = row
  if (props.multiple) {
    return multiSelectedList.value.some((it) => it.staffId === staff.staffId)
  }
  return singleSelected.value?.staffId === staff.staffId
}

function selectSingleStaff(row: StaffItem) {
  singleSelected.value = row
}

const isAllCurrentPageChecked = computed(() => {
  if (!staffList.value.length) return false
  return staffList.value.every((row) =>
    multiSelectedList.value.some((it) => it.staffId === row.staffId)
  )
})

function onToggleCheckAll(checked: boolean | string | number) {
  if (checked) {
    staffList.value.forEach((row) => {
      if (!multiSelectedList.value.some((it) => it.staffId === row.staffId)) {
        multiSelectedList.value.push(row)
      }
    })
  } else {
    const pageStaffIds = new Set(staffList.value.map((r) => r.staffId))
    multiSelectedList.value = multiSelectedList.value.filter((it) => !pageStaffIds.has(it.staffId))
  }
}

function removeTag(item: StaffItem) {
  multiSelectedList.value = multiSelectedList.value.filter((it) => it.staffId !== item.staffId)
}

function onConfirm() {
  if (props.multiple) {
    emit('confirm', multiSelectedList.value)
  } else if (singleSelected.value) {
    emit('confirm', singleSelected.value)
  }
  visible.value = false
}

function onCancel() {
  emit('cancel')
  visible.value = false
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      if (props.multiple && Array.isArray(props.selected)) {
        multiSelectedList.value = [...props.selected]
      } else if (!props.multiple && props.selected && !Array.isArray(props.selected)) {
        singleSelected.value = props.selected
      } else {
        singleSelected.value = null
        multiSelectedList.value = []
      }
      staffNameFilter.value = ''
      stationNameFilter.value = ''
      currentOrgId.value = ''
      currentEntId.value = ''
      pageNo.value = 1
      loadStaff()
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="props.title"
    :width="props.width"
    :destroy-on-close="true"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div class="staff-picker-layout">
      <!-- 左侧机构树 -->
      <div v-if="props.showOrgTree" class="staff-tree-side">
        <OaOrgTree :show-state-switch="false" @node-click="onOrgNodeClick" />
      </div>

      <!-- 右侧人员表格 -->
      <div class="staff-table-side">
        <!-- 搜索栏 -->
        <div class="picker-search-bar">
          <el-input
            v-model="staffNameFilter"
            placeholder="员工姓名"
            clearable
            class="filter-input"
            @keyup.enter="onSearch"
          />
          <el-input
            v-model="stationNameFilter"
            placeholder="岗位"
            clearable
            class="filter-input"
            @keyup.enter="onSearch"
          />
          <el-button type="primary" class="picker-btn" @click="onSearch">
            <el-icon><Search /></el-icon>
            <span>搜索</span>
          </el-button>
          <el-button class="picker-btn" @click="onReset">重置</el-button>
        </div>

        <!-- 已选标签区（多选模式） -->
        <div v-if="props.multiple" class="selected-tags-box">
          <span class="tags-label">已选 ({{ multiSelectedList.length }})：</span>
          <div class="tags-scroll">
            <el-tag
              v-for="item in multiSelectedList"
              :key="item.staffId"
              closable
              class="staff-tag"
              @close="removeTag(item)"
            >
              {{ item.staffName }}
            </el-tag>
            <span v-if="!multiSelectedList.length" class="empty-tag-tip">暂未勾选人员</span>
          </div>
          <el-checkbox
            :model-value="isAllCurrentPageChecked"
            class="check-all-box"
            @update:model-value="onToggleCheckAll"
          >
            本页全选
          </el-checkbox>
        </div>

        <!-- 表格 -->
        <div class="picker-table-wrapper">
          <el-table
            v-loading="loading"
            :data="staffList"
            row-key="staffId"
            border
            height="290"
            class="picker-table"
            @row-click="onRowClick"
          >
            <el-table-column width="55" align="center">
              <template #default="{ row }">
                <el-checkbox
                  v-if="props.multiple"
                  :model-value="isStaffChecked(row as StaffItem)"
                  @click.stop="toggleMultiSelect(row as StaffItem)"
                />
                <el-radio
                  v-else
                  :model-value="singleSelected?.staffId === row.staffId ? true : false"
                  :label="true"
                  @click.stop="selectSingleStaff(row as StaffItem)"
                >
                  <span />
                </el-radio>
              </template>
            </el-table-column>
            <el-table-column prop="staffName" label="姓名" min-width="90" />
            <el-table-column prop="stationName" label="岗位" min-width="100" />
            <el-table-column prop="mobile" label="移动电话" min-width="135">
              <template #default="{ row }">
                <OaSensitiveText type="phone" :value="row.mobile" />
              </template>
            </el-table-column>
            <el-table-column prop="orgName" label="所属机构" min-width="130" />
          </el-table>
        </div>

        <!-- 分页 -->
        <div class="picker-pagination">
          <el-pagination
            v-model:current-page="pageNo"
            v-model:page-size="pageSize"
            :total="total"
            :page-sizes="[10, 20, 50]"
            layout="total, prev, pager, next"
            size="small"
            @current-change="loadStaff"
          />
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-picker-layout {
  display: flex;
  height: 480px;
  gap: 14px;
}

.staff-tree-side {
  width: 240px;
  flex-shrink: 0;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}

.staff-table-side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.picker-search-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;

  .filter-input {
    width: 140px;
  }

  .picker-btn {
    border-radius: var(--radius-button);
  }
}

.selected-tags-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background-color: var(--blue-pale);
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  margin-bottom: 10px;
}

.tags-label {
  font-size: var(--font-size-mini);
  color: var(--text);
  font-weight: 500;
  flex-shrink: 0;
}

.tags-scroll {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  flex: 1;
  min-width: 0;
}

.staff-tag {
  background-color: var(--card);
  color: var(--blue);
  border-color: var(--blue-light-7);
}

.empty-tag-tip {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.check-all-box {
  margin-left: auto;
  flex-shrink: 0;

  :deep(.el-checkbox__label) {
    font-size: var(--font-size-mini);
  }
}

.picker-table-wrapper {
  flex: 1;
  min-height: 0;
}

.picker-pagination {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px solid var(--table-border);
}
</style>
