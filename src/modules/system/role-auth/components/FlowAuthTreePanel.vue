<script setup lang="ts">
/**
 * 流程权限树面板（T-0015）
 * 供 /system/roleauth（role 模式）、/system/userauth（user, wfAuthType=1）、
 * /system/usersearchauth（user, wfAuthType=2）复用
 * 对照旧前端：src/views/system/role_auth/AuthTree.vue:1-476、src/views/system/user_auth/AuthTree.vue:1-275、
 * src/views/system/user_search_auth/AuthTree.vue:1-277
 * LI-072：user 模式清空一律调 clearUserWfApi({ userId, wfAuthType })，严禁误调 clearRoleWf
 * LI-074：角色模式叶子流程勾选后打开机构范围弹窗（RoleWfOrgDialog，currPage 初值 1）
 * P0 越权修复：node-key 用 formatFlowTree 生成的 nodeKey（分类 'cate_' / 流程叶子 'wf_' 前缀），
 * 隔离 wfCateId 与 wfId 数值撞号导致的 el-tree nodesMap 键覆盖；default-checked-keys 仅收叶子
 * 节点键，父/分类态由 el-tree 依据子态自动计算，未授权子流程绝不被级联误勾；
 * checkedKeys/getCheckedKeys 返回的是 nodeKey，机构弹窗与保存提交仍传真实 id（wfId）
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  listRoleWfApi,
  listUserWfApi,
  saveRoleWfApi,
  saveUserWfApi,
  clearRoleWfApi,
  clearUserWfApi
} from '@/api/system/roleAuth'
import {
  formatFlowTree,
  collectFlowDefaultCheckedKeys,
  collectFlowLeafIds,
  isFlowLeafNode,
  joinIds,
  type AuthTreeInstance,
  type FlowTreeNodeView
} from '../composables/roleAuthPure'
import RoleWfOrgDialog from './RoleWfOrgDialog.vue'

const props = withDefaults(
  defineProps<{
    /** role：角色流程权限；user：用户流程权限 */
    mode?: 'role' | 'user'
    /** 主体 ID（角色 ID 或用户 ID） */
    subjectId?: number | string | ''
    /** 用户流程权限类型：1 发起权限 / 2 查询权限 */
    wfAuthType?: 1 | 2
    /** 主体名称 */
    subjectName?: string
  }>(),
  {
    mode: 'role',
    subjectId: '',
    wfAuthType: 1,
    subjectName: ''
  }
)

const emit = defineEmits<{
  (e: 'saved'): void
  (e: 'cleared'): void
}>()

const treeRef = ref<AuthTreeInstance<FlowTreeNodeView> | null>(null)
const treeData = ref<FlowTreeNodeView[]>([])
const defaultCheckedKeys = ref<Array<number | string>>([])
const loading = ref(false)
const keyword = ref('')

/** 机构范围弹窗状态（role 模式） */
const orgDialogVisible = ref(false)
const orgWfId = ref<number | string>('')

const emptyTitle = computed(() =>
  props.mode === 'role' ? '系统流程【未选择角色】' : '系统流程【未选择用户】'
)
const panelTitle = computed(() => (props.subjectId ? '系统流程' : emptyTitle.value))
const subjectLabel = computed(() => (props.mode === 'role' ? '角色' : '用户'))
const hasSubject = computed(
  () => props.subjectId !== '' && props.subjectId !== null && props.subjectId !== undefined
)

async function loadData() {
  if (!hasSubject.value) {
    treeData.value = []
    defaultCheckedKeys.value = []
    return
  }
  loading.value = true
  try {
    const list =
      props.mode === 'role'
        ? await listRoleWfApi(props.subjectId as number | string)
        : await listUserWfApi({
            userId: props.subjectId as number | string,
            wfAuthType: props.wfAuthType
          })
    treeData.value = formatFlowTree(list)
    defaultCheckedKeys.value = collectFlowDefaultCheckedKeys(treeData.value)
    keyword.value = ''
    treeRef.value?.filter('')
  } finally {
    loading.value = false
  }
}

watch(
  () => props.subjectId,
  () => {
    loadData()
  },
  { immediate: true }
)

function filterNode(value: string, data: { name?: string }) {
  if (!value) return true
  return String(data.name ?? '').includes(value)
}

function handleSearch() {
  treeRef.value?.filter(keyword.value.trim())
}

function renderLabelParts(label: string): Array<{ text: string; hit: boolean }> {
  const kw = keyword.value.trim()
  if (!kw) return [{ text: label, hit: false }]
  const parts: Array<{ text: string; hit: boolean }> = []
  const lowerLabel = label.toLowerCase()
  const lowerKw = kw.toLowerCase()
  let cursor = 0
  for (;;) {
    const pos = lowerLabel.indexOf(lowerKw, cursor)
    if (pos < 0) {
      parts.push({ text: label.slice(cursor), hit: false })
      break
    }
    if (pos > cursor) parts.push({ text: label.slice(cursor, pos), hit: false })
    parts.push({ text: label.slice(pos, pos + kw.length), hit: true })
    cursor = pos + kw.length
  }
  return parts.filter((part) => part.text)
}

/** 打开机构范围弹窗（role 模式、叶子流程节点） */
function openOrgDialog(wfId: number | string) {
  orgWfId.value = wfId
  orgDialogVisible.value = true
}

/**
 * 勾选事件：role 模式下叶子流程被勾选时打开机构弹窗
 * node-key 为 nodeKey（分类/流程命名空间隔离），checkedKeys 返回的即 nodeKey；
 * 机构弹窗仍传真实 wfId（data.id）
 */
function handleCheck(data: FlowTreeNodeView, checkedInfo: { checkedKeys: Array<number | string> }) {
  if (props.mode !== 'role') return
  const isChecked = checkedInfo.checkedKeys.some((key) => String(key) === String(data.nodeKey))
  if (isChecked && isFlowLeafNode(data)) {
    openOrgDialog(data.id)
  }
}

/** 节点点击：点击已勾选的叶子流程也打开机构弹窗（getCheckedKeys 返回 nodeKey） */
function handleNodeClick(data: FlowTreeNodeView) {
  if (props.mode !== 'role') return
  if (!isFlowLeafNode(data)) return
  const checkedKeys = treeRef.value?.getCheckedKeys() ?? []
  const isChecked = checkedKeys.some((key) => String(key) === String(data.nodeKey))
  if (isChecked) {
    openOrgDialog(data.id)
  }
}

/** 保存：wfIds 仅传叶子流程 ID（修正旧实现把分类 ID 也当作 wfId 提交的问题） */
async function handleSave() {
  if (!hasSubject.value) {
    ElMessage.warning('您还没有选择用户！')
    return
  }
  const checkedNodes = treeRef.value?.getCheckedNodes() ?? []
  const wfIds = joinIds(collectFlowLeafIds(checkedNodes))

  if (!wfIds) {
    try {
      await ElMessageBox.confirm(
        '您没有为该账号分配流程权限，将导致该用户无法正常使用系统，确认继续提交吗？',
        '提示',
        { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    if (props.mode === 'role') {
      await clearRoleWfApi(props.subjectId as number | string)
    } else {
      await clearUserWfApi({
        userId: props.subjectId as number | string,
        wfAuthType: props.wfAuthType
      })
    }
    ElMessage.success('操作成功！')
    emit('cleared')
    loadData()
    return
  }

  if (props.mode === 'role') {
    await saveRoleWfApi({ roleId: props.subjectId as number | string, wfIds })
  } else {
    await saveUserWfApi({
      userId: props.subjectId as number | string,
      wfIds,
      wfAuthType: props.wfAuthType
    })
  }
  ElMessage.success('配置成功！')
  emit('saved')
  loadData()
}

/** 清除权限（LI-072：user 模式必须调 clearUserWf） */
async function handleClear() {
  if (!hasSubject.value) {
    ElMessage.warning('您还没有选择用户！')
    return
  }
  try {
    await ElMessageBox.confirm(`您确认清除该${subjectLabel.value}的流程权限吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (props.mode === 'role') {
    await clearRoleWfApi(props.subjectId as number | string)
  } else {
    await clearUserWfApi({
      userId: props.subjectId as number | string,
      wfAuthType: props.wfAuthType
    })
  }
  ElMessage.success('操作成功！')
  emit('cleared')
  loadData()
}

/**
 * 全部展开/全部折叠
 * el-tree 未提供 expandAll/collapseAll 公开方法，此处经其内部 store 节点集合实现
 * （Element Plus 2.x 稳定内部结构，store 与 Node.expand/collapse 长期存在）
 */
function setAllNodesExpanded(expanded: boolean) {
  const nodes = treeRef.value?.store?._getAllNodes?.() ?? []
  nodes.forEach((node) => (expanded ? node.expand() : node.collapse()))
}

function handleExpandAll() {
  setAllNodesExpanded(true)
}

function handleCollapseAll() {
  setAllNodesExpanded(false)
}

/** 机构范围保存后刷新流程树 */
function handleOrgSaved() {
  loadData()
}
</script>

<template>
  <div v-loading="loading" class="flow-auth-tree-panel">
    <div class="panel-heading">
      <span class="panel-caption">{{ panelTitle }}</span>
      <span v-if="subjectName" class="panel-subject"
        >当前{{ subjectLabel }}：【{{ subjectName }}】</span
      >
    </div>

    <div class="panel-toolbar">
      <el-button type="primary" :disabled="!hasSubject" @click="handleSave">保存</el-button>
      <el-button type="danger" :disabled="!hasSubject" @click="handleClear">清除权限</el-button>
      <el-button @click="handleExpandAll">全部展开</el-button>
      <el-button @click="handleCollapseAll">全部折叠</el-button>
      <el-button @click="loadData">刷新</el-button>
      <el-input
        v-model="keyword"
        class="tree-search-input"
        placeholder="搜索流程"
        clearable
        @input="handleSearch"
        @clear="handleSearch"
      />
    </div>

    <el-tree
      v-if="treeData.length"
      ref="treeRef"
      :data="treeData"
      show-checkbox
      node-key="nodeKey"
      :default-checked-keys="defaultCheckedKeys"
      :filter-node-method="filterNode"
      default-expand-all
      @check="handleCheck"
      @node-click="handleNodeClick"
    >
      <template #default="{ data }">
        <span class="tree-node-label">
          <template v-for="(part, index) in renderLabelParts(String(data.name ?? ''))" :key="index">
            <em v-if="part.hit" class="tree-node-highlight">{{ part.text }}</em>
            <span v-else>{{ part.text }}</span>
          </template>
        </span>
      </template>
    </el-tree>
    <div v-else class="tree-empty">暂无流程数据</div>

    <!-- 角色流程权限适用机构范围配置弹窗（LI-072 / LI-074） -->
    <RoleWfOrgDialog
      v-model="orgDialogVisible"
      :role-id="subjectId"
      :wf-id="orgWfId"
      @saved="handleOrgSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.flow-auth-tree-panel {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.panel-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.panel-caption {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.panel-subject {
  font-size: var(--font-size-small);
  color: var(--red);
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.tree-search-input {
  width: 160px;
  margin-left: auto;
}

.tree-node-highlight {
  color: var(--blue);
  font-style: normal;
}

.tree-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
