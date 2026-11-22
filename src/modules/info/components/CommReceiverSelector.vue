<script setup lang="ts">
/**
 * 寻呼接收人选择面板（任务卡 T-0020，LI-088）
 * 对照旧前端：src/views/info/comm/publish/index.vue:15-67（接收人选择区结构）、
 * :114-124（人员查询参数）、:200-211（初始化）、:248-250（删除接收人）、
 * :274-285（机构节点点击）、:286-310（全选/取消全选）
 * LI-088 落实：
 * - 全选/取消全选改为显式方法维护 receives（旧代码对无 setter 的 computed all 赋值直接报错，
 *   且取消全选时边遍历边 splice 会漏删）
 * - 机构节点点击后重新查询人员，entId / orgId 按 orgType 分流（旧 :276-284）
 */
import { computed, reactive, ref } from 'vue'
import { Close, Refresh, Search } from '@element-plus/icons-vue'
import OaOrgTree from '@/components/org/OaOrgTree.vue'
import { pageStaffApi, type StaffItem } from '@/api/staff'
import type { MsgReceiveItem } from '@/api/info'
import { DEFAULT_MSG_STAFF_QUERY } from '../types'
import {
  buildStaffQuery,
  isAllReceiversSelected,
  mergeReceivers
} from '../composables/infoCommPure'

const props = withDefaults(
  defineProps<{
    /** 已选接收人数组（旧 msgParam.receives，元素为人员对象） */
    modelValue?: MsgReceiveItem[]
  }>(),
  { modelValue: () => [] }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: MsgReceiveItem[]): void
}>()

const panelVisible = ref(false)
const staffLoading = ref(false)
const staffList = ref<StaffItem[]>([])

/** 旧 paramPerson：全量拉取（pageSize 200000），state/deleteMark/valid 固定值 */
const staffQuery = reactive({ ...DEFAULT_MSG_STAFF_QUERY })

/** 全选复选框状态（旧 :169-187 的 all computed 语义，改为只读判定） */
const allSelected = computed(() => isAllReceiversSelected(props.modelValue, staffList.value))

async function loadStaff() {
  staffLoading.value = true
  try {
    const res = await pageStaffApi(buildStaffQuery(staffQuery))
    staffList.value = Array.isArray(res?.list) ? res.list : []
  } catch {
    staffList.value = []
  } finally {
    staffLoading.value = false
  }
}

/** 机构节点点击：orgType == 1 为企业（entId），否则为部门（orgId） */
function handleNodeClick(node: { orgId?: number | string; orgType?: number | string }) {
  if (Number(node.orgType) === 1) {
    staffQuery.entId = node.orgId ?? ''
    staffQuery.orgId = ''
  } else {
    staffQuery.entId = ''
    staffQuery.orgId = node.orgId ?? ''
  }
  void loadStaff()
}

/** 全选 / 取消全选（显式方法，LI-088） */
function handleCheckAllChange(val: boolean | string | number) {
  const selectAll = Boolean(val)
  emit('update:modelValue', mergeReceivers(props.modelValue, staffList.value, selectAll))
}

/** 人员勾选键集合（Element Plus 的 checkbox-group 仅支持字符串/数字值，故以 staffId 为键） */
const staffSelectedKeys = computed(() =>
  (props.modelValue ?? []).map((item) => String(item?.staffId ?? '')).filter((key) => key !== '')
)

/** 勾选组整体变化（值为 staffId 字符串数组） */
function handleGroupKeysChange(keys: Array<string | number>) {
  const nextKeys = new Set((keys ?? []).map((key) => String(key)))
  const next: MsgReceiveItem[] = []
  // 保持当前人员列表顺序，未勾选的移除，勾选的补入
  staffList.value.forEach((item) => {
    if (nextKeys.has(String(item.staffId))) {
      next.push(item)
    }
  })
  // 保留不在当前列表中的历史勾选（跨机构切换不清空，对齐旧实现语义）
  ;(props.modelValue ?? []).forEach((receiver) => {
    const key = String(receiver?.staffId ?? '')
    const inPage = staffList.value.some((item) => String(item.staffId) === key)
    if (!inPage && !next.some((item) => String(item?.staffId ?? '') === key)) {
      next.push(receiver)
    }
  })
  emit('update:modelValue', next)
}

/** 删除单个接收人（旧 :248-250） */
function handleRemoveReceives(index: number) {
  const next = [...(props.modelValue ?? [])]
  next.splice(index, 1)
  emit('update:modelValue', next)
}

function handleSearch() {
  void loadStaff()
}

function handleReset() {
  Object.assign(staffQuery, { ...DEFAULT_MSG_STAFF_QUERY })
  void loadStaff()
}

function togglePanel() {
  panelVisible.value = !panelVisible.value
  if (panelVisible.value && staffList.value.length === 0) {
    void loadStaff()
  }
}
</script>

<template>
  <div class="comm-receiver-selector">
    <div
      class="receiver-display"
      :class="{ 'is-empty': !props.modelValue || props.modelValue.length === 0 }"
    >
      <template v-if="props.modelValue && props.modelValue.length > 0">
        <span v-for="(item, index) in props.modelValue" :key="index" class="receiver-tag">
          {{ item.staffName }}
          <el-icon class="receiver-remove" @click="handleRemoveReceives(index)"><Close /></el-icon>
        </span>
      </template>
      <span v-else class="receiver-empty">暂未选择接收用户</span>
    </div>

    <el-button type="primary" class="toggle-btn" @click="togglePanel">
      {{ panelVisible ? '完成选择' : '选择用户' }}
    </el-button>

    <div v-show="panelVisible" v-loading="staffLoading" class="receiver-panel">
      <div class="panel-filters">
        <el-select v-model="staffQuery.isOnLine" placeholder="筛选条件" class="filter-item">
          <el-option label="全部" value="" />
          <el-option label="上线" :value="1" />
        </el-select>
        <el-input
          v-model="staffQuery.loginName"
          placeholder="请输入.."
          class="filter-item"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <div class="panel-body">
        <div class="panel-org-tree">
          <OaOrgTree :default-expand-all="false" @node-click="handleNodeClick" />
        </div>

        <div class="panel-staff-list">
          <div class="staff-list-header">
            <el-checkbox
              v-if="staffList.length > 0"
              :model-value="allSelected"
              @change="handleCheckAllChange"
            >
              全选
            </el-checkbox>
            <span v-else class="staff-empty-tip">暂无数据</span>
          </div>
          <el-checkbox-group
            :model-value="staffSelectedKeys"
            class="staff-checkbox-group"
            @update:model-value="handleGroupKeysChange"
          >
            <el-checkbox
              v-for="item in staffList"
              :key="String(item.staffId)"
              :value="String(item.staffId)"
            >
              {{ item.staffName }}
              <span v-if="item.stationName" class="staff-station">（{{ item.stationName }}）</span>
            </el-checkbox>
          </el-checkbox-group>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.comm-receiver-selector {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.receiver-display {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  min-width: 240px;
  min-height: 36px;
  padding: 4px 12px;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  background-color: var(--card);
  font-size: var(--font-size-small);
  box-sizing: border-box;

  &.is-empty {
    border-style: dashed;
    border-color: var(--line-strong);
    background-color: var(--surface-2);
  }
}

.receiver-empty {
  color: var(--muted);
}

.receiver-tag {
  display: inline-flex;
  align-items: center;
  margin: 2px 8px 2px 0;
  padding: 1px 6px;
  background-color: var(--blue-pale);
  border-radius: var(--radius-button);
  color: var(--text);
}

.receiver-remove {
  margin-left: 4px;
  cursor: pointer;
  color: var(--muted);

  &:hover {
    color: var(--red);
  }
}

.toggle-btn {
  flex-shrink: 0;
}

.receiver-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 20;
  width: 100%;
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-2);
  box-sizing: border-box;
}

.panel-filters {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-item {
  width: 180px;
}

.panel-body {
  display: flex;
  gap: 16px;
}

.panel-org-tree {
  width: 40%;
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-input);
  padding: 8px;
}

.panel-staff-list {
  flex: 1 1 auto;
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-input);
  padding: 8px;
}

.staff-list-header {
  margin-bottom: 8px;
}

.staff-empty-tip {
  color: var(--muted);
  font-size: var(--font-size-small);
}

.staff-checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.staff-station {
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
