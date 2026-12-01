<script setup lang="ts">
/**
 * 菜单权限树面板（T-0015）
 * 供 /system/rolemenu（role 模式）与 /system/authmanage（user 模式）复用
 * 对照旧前端：src/views/system/role_menu/AuthTree.vue:1-259、src/views/system/auth_manage/AuthTree.vue:1-268
 * LI-073：父子勾选联动改用 el-tree 标准机制；保存 menuIds 含全选与半选（祖先）节点；
 * 未选择用户时根标题统一为「系统菜单【未选择用户】」（修正旧 auth_manage/AuthTree.vue:209 笔误）
 * P0 越权修复：default-checked-keys 仅收叶子节点 menuId（collectMenuDefaultCheckedKeys）——
 * 后端 checkChose 会把半选/祖先节点一并标为 checked（SysRoleController.java:277-294、
 * SysUserController.java:588-605），若把父节点键放进 default-checked-keys，el-tree 会经
 * setChecked(true, deep) 级联强制全选其下未授权子菜单（element-plus tree-store.mjs:90-97、
 * node.mjs:264-298）；只收叶子键后父节点的全选/半选态由 el-tree 依据子态自动计算，
 * 保存仍按 LI-073 收「全选 + 半选（祖先）」节点，未勾子节点绝不进入保存载荷
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  listRoleMenuApi,
  listUserMenuApi,
  saveRoleMenuApi,
  saveUserMenuApi,
  clearRelaMenuApi,
  clearUserMenuApi
} from '@/api/system/roleAuth'
import {
  formatMenuTree,
  collectMenuDefaultCheckedKeys,
  collectMenuAuthIds,
  joinIds,
  type AuthTreeInstance,
  type MenuTreeNodeView
} from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    /** role：角色菜单；user：用户菜单 */
    mode?: 'role' | 'user'
    /** 主体 ID（角色 ID 或用户 ID），为空表示未选择 */
    subjectId?: number | string | ''
    /** 主体名称（展示「当前用户/角色：【name】」） */
    subjectName?: string
  }>(),
  {
    mode: 'role',
    subjectId: '',
    subjectName: ''
  }
)

const emit = defineEmits<{
  (e: 'saved'): void
  (e: 'cleared'): void
}>()

const treeRef = ref<AuthTreeInstance<MenuTreeNodeView> | null>(null)
const treeData = ref<MenuTreeNodeView[]>([])
const defaultCheckedKeys = ref<Array<number | string>>([])
const loading = ref(false)
const keyword = ref('')

/** 空状态标题：LI-073 文案按模式区分 */
const emptyTitle = computed(() =>
  props.mode === 'role' ? '系统菜单【未选择角色】' : '系统菜单【未选择用户】'
)
const panelTitle = computed(() => (props.subjectId ? '系统菜单' : emptyTitle.value))
const subjectLabel = computed(() => (props.mode === 'role' ? '角色' : '用户'))

/** 是否有主体（保存按钮禁用条件） */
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
        ? await listRoleMenuApi(props.subjectId as number | string)
        : await listUserMenuApi(props.subjectId as number | string)
    treeData.value = formatMenuTree(list)
    defaultCheckedKeys.value = collectMenuDefaultCheckedKeys(treeData.value)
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

/** 搜索过滤：按菜单名称包含匹配 */
function filterNode(value: string, data: { menuName?: string }) {
  if (!value) return true
  return String(data.menuName ?? '').includes(value)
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

function handleSearch() {
  treeRef.value?.filter(keyword.value.trim())
}

/** 节点标签分段渲染（命中关键字高亮，不走富文本直绑） */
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

/** 保存：menuIds 含全选与半选（祖先）节点（LI-073） */
async function handleSave() {
  if (!hasSubject.value) {
    ElMessage.warning('您还没有选择用户！')
    return
  }
  const checkedNodes = treeRef.value?.getCheckedNodes() ?? []
  const halfCheckedNodes = treeRef.value?.getHalfCheckedNodes() ?? []
  const menuIds = joinIds(collectMenuAuthIds(checkedNodes, halfCheckedNodes))

  if (!menuIds) {
    try {
      await ElMessageBox.confirm(
        '您没有为该账号分配菜单，将导致该用户无法正常使用系统，确认继续提交吗？',
        '提示',
        { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    if (props.mode === 'role') {
      await clearRelaMenuApi(props.subjectId as number | string)
    } else {
      await clearUserMenuApi(props.subjectId as number | string)
    }
    ElMessage.success('操作成功！')
    emit('cleared')
    loadData()
    return
  }

  if (props.mode === 'role') {
    await saveRoleMenuApi({ roleId: props.subjectId as number | string, menuIds })
  } else {
    await saveUserMenuApi({ userId: props.subjectId as number | string, menuIds })
  }
  ElMessage.success('配置成功！')
  emit('saved')
  loadData()
}

/** 清除权限 */
async function handleClear() {
  if (!hasSubject.value) {
    ElMessage.warning('您还没有选择用户！')
    return
  }
  try {
    await ElMessageBox.confirm(`您确认清除该${subjectLabel.value}的菜单权限吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (props.mode === 'role') {
    await clearRelaMenuApi(props.subjectId as number | string)
  } else {
    await clearUserMenuApi(props.subjectId as number | string)
  }
  ElMessage.success('操作成功！')
  emit('cleared')
  loadData()
}
</script>

<template>
  <div v-loading="loading" class="menu-auth-tree-panel">
    <div class="panel-heading">
      <span class="panel-caption">{{ panelTitle }}</span>
      <span v-if="subjectName" class="panel-subject"
        >当前{{ subjectLabel }}：【{{ subjectName }}】</span
      >
    </div>

    <div class="panel-toolbar">
      <div class="toolbar-primary-group">
        <el-button type="primary" :disabled="!hasSubject" @click="handleSave">保存</el-button>
        <el-button @click="handleExpandAll">全部展开</el-button>
        <el-button @click="handleCollapseAll">全部折叠</el-button>
        <el-button @click="loadData">刷新</el-button>
      </div>
      <div class="toolbar-right-group">
        <el-input
          v-model="keyword"
          class="tree-search-input"
          placeholder="搜索菜单"
          clearable
          @input="handleSearch"
          @clear="handleSearch"
        />
        <el-button
          type="danger"
          plain
          class="clear-auth-btn"
          :disabled="!hasSubject"
          @click="handleClear"
        >
          清除权限
        </el-button>
      </div>
    </div>

    <el-tree
      v-if="treeData.length"
      ref="treeRef"
      :data="treeData"
      show-checkbox
      node-key="menuId"
      :default-checked-keys="defaultCheckedKeys"
      :filter-node-method="filterNode"
      default-expand-all
    >
      <template #default="{ data }">
        <span class="tree-node-label">
          <template
            v-for="(part, index) in renderLabelParts(String(data.menuName ?? ''))"
            :key="index"
          >
            <em v-if="part.hit" class="tree-node-highlight">{{ part.text }}</em>
            <span v-else>{{ part.text }}</span>
          </template>
        </span>
      </template>
    </el-tree>
    <div v-else class="tree-empty">暂无菜单数据</div>
  </div>
</template>

<style scoped lang="scss">
.menu-auth-tree-panel {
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
  display: inline-flex;
  align-items: center;
  padding: 3px 12px;
  border-radius: 999px;
  background-color: var(--blue-pale);
  border: 1px solid var(--blue-light-8);
  color: var(--blue);
  font-size: var(--font-size-caption);
  font-weight: 500;
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 12px;
}

.toolbar-primary-group,
.toolbar-right-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.toolbar-right-group {
  margin-left: auto;
}

.tree-search-input {
  width: 160px;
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
