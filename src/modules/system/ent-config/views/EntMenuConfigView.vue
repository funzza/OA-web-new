<script setup lang="ts">
/**
 * 企业菜单分配视图（T-0016，/system/entmenu）
 * 对照旧前端：src/views/system/open/EntMenuConfig.vue:1-373
 * LI-075：全部展开/全部折叠仅切换当前已加载的 listEntUserMenu 树节点展开状态，
 *         严禁调用旧代码废弃的 listEntRoleMenu（旧 EntMenuConfig.vue:302-329 onCollapsed）
 * 旧代码经 vuex(smEnt) 传递企业信息，新实现由 /system/open 跳转时以 query 携带 entId/entUserId
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { TreeInstance } from 'element-plus'
import { Back } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getSmEntInfoApi,
  listEntUserMenuApi,
  saveEntUserMenuApi,
  type SmEntItem
} from '@/api/system/entConfig'
import {
  buildEntMenuTreeData,
  collectEntMenuLeafCheckedKeys,
  type EntMenuTreeNodeView
} from '../composables/entConfigPure'

const route = useRoute()
const router = useRouter()

/**
 * 路由 query 携带的企业与管理员参数（旧代码由 /system/open 经 vuex 传入，统一归一为字符串）
 * P1-2a：改为 computed，使同路由下 ?entId=&entUserId= 切换时能响应式重查
 * （对齐旧 EntMenuConfig.vue:104-108 经 watch 'smEnt.roleId' 变化触发 loadData 的语义）
 */
const entId = computed(() => String(route.query.entId ?? ''))
const entUserId = computed(() => String(route.query.entUserId ?? ''))

/** 企业信息（用于标题展示，旧代码取 vuex smEnt） */
const entInfo = ref<SmEntItem | null>(null)
const treeRef = ref<TreeInstance | null>(null)
const treeData = ref<EntMenuTreeNodeView[]>([])
/**
 * 默认勾选键：el-tree 不读取节点数据上的 checked，只认 default-checked-keys / setCheckedKeys
 * （element-plus tree-store.mjs:90-97），故加载后必须显式下发，否则已授权菜单全部呈未勾选、
 * 直接保存会把原有授权清空。仅收 checked 为真的叶子节点，父节点全选/半选由 el-tree 自动计算
 */
const defaultCheckedKeys = ref<Array<number | string>>([])
const loading = ref(false)

/** 是否获取到企业管理员用户（旧 EntMenuConfig.vue:187-191 语义） */
const hasEntUser = computed(() => entUserId.value !== '')

/** 顶部标题（旧 EntMenuConfig.vue:8） */
const headTitle = computed(() => {
  const row = entInfo.value
  const name = row ? row.fullName || row.shortName || '未知企业' : '未知企业'
  const loginCode = row?.entLoginCode || '未知账号'
  return `${name}【系统管理员：${loginCode}】`
})

/** 树区域标题：无 entUserId 或加载结果为空时提示未获取到企业管理员用户 */
const treeTitle = computed(() => {
  if (!hasEntUser.value) return '系统菜单【未获取到企业管理员用户】'
  return treeData.value.length ? '系统菜单' : '系统菜单【未获取到企业管理员用户】'
})

/** 加载企业信息（标题展示） */
async function loadEntInfo() {
  if (!entId.value) return
  try {
    entInfo.value = (await getSmEntInfoApi(entId.value)) || null
  } catch {
    entInfo.value = null
  }
}

/** 加载企业管理员菜单树（旧 EntMenuConfig.vue:178-215 loadDataByUserId） */
async function loadMenuTree() {
  if (!hasEntUser.value) {
    treeData.value = []
    defaultCheckedKeys.value = []
    return
  }
  loading.value = true
  try {
    const list = await listEntUserMenuApi({ entId: entId.value, entUserId: entUserId.value })
    const nodes = buildEntMenuTreeData(list)
    defaultCheckedKeys.value = collectEntMenuLeafCheckedKeys(nodes)
    treeData.value = nodes
  } finally {
    loading.value = false
  }
}

/**
 * el-tree 内部 store 节点集合（Element Plus 2.x 稳定内部结构，见 tree-store.mjs:27-33）
 * TreeInstance 已暴露 store: Ref<TreeStore>（含 _getAllNodes 与 Node.expand/collapse），
 * 但未纳入公开文档 API，故以具名接口补充节点集合形状，替代原先的双重断言强转
 */
interface ElTreeAllNodesStore {
  _getAllNodes?: () => Array<{ expand: () => void; collapse: () => void }>
}

/** 带内部 store 的 el-tree 实例（全部展开/全部折叠用） */
type ElTreeWithStore = TreeInstance & { store?: ElTreeAllNodesStore }

/** el-tree 勾选/半选节点数据（TreeNodeData 宽类型按菜单节点必要字段收敛） */
interface CheckedMenuNodeLike {
  menuId?: number | string
}

/**
 * 全部展开/全部折叠
 * el-tree 未提供 expandAll/collapseAll 公开方法，此处经其内部 store 节点集合实现
 * （Element Plus 2.x 稳定内部结构：TreeStore._getAllNodes 与 Node.expand/collapse 长期存在；
 * 与 role-auth/components/MenuAuthTreePanel.vue:107-115 同一实现路径，但此处以具名接口收敛类型）
 */
function setAllNodesExpanded(expanded: boolean) {
  const store = (treeRef.value as ElTreeWithStore | null)?.store
  const nodes = store?._getAllNodes?.() ?? []
  nodes.forEach((node) => (expanded ? node.expand() : node.collapse()))
}

/** 收集勾选与半选节点 menuId 去重后逗号拼接（旧 EntMenuConfig.vue:227-247） */
function collectMenuIds(): string {
  const checkedNodes = (treeRef.value?.getCheckedNodes() ?? []) as CheckedMenuNodeLike[]
  const halfCheckedNodes = (treeRef.value?.getHalfCheckedNodes() ?? []) as CheckedMenuNodeLike[]
  const idSet = new Set<string>()
  checkedNodes.concat(halfCheckedNodes).forEach((node) => {
    const menuId = node?.menuId
    if (menuId !== undefined && menuId !== null && menuId !== '') idSet.add(String(menuId))
  })
  return Array.from(idSet).join(',')
}

/** 保存菜单分配（旧 EntMenuConfig.vue:217-255 onSave） */
async function handleSave() {
  if (!hasEntUser.value) {
    ElMessage.warning('您还没有选择企业用户！')
    return
  }
  const menuIds = collectMenuIds()
  if (!menuIds) {
    ElMessage.warning('抱歉，您还没有为该企业账号分配菜单。')
    return
  }
  try {
    await saveEntUserMenuApi({ entId: entId.value, entUserId: entUserId.value, menuIds })
    ElMessage.success('配置成功！')
    loadMenuTree()
  } catch {
    // 请求失败由 HTTP 拦截器统一提示
  }
}

/** 返回企业开通页（旧 EntMenuConfig.vue:332-335 goBack） */
function goBack() {
  router.replace('/system/open')
}

/**
 * P1-2a：entId/entUserId 变化时先重置状态再重载，immediate 接管首次加载
 * 铁律五：参数变化必须清空 entInfo/treeData/defaultCheckedKeys，避免残留上一企业的菜单树
 * （对齐旧 EntMenuConfig.vue:104-113 的 watch + created 双加载语义）
 */
watch(
  [entId, entUserId],
  () => {
    entInfo.value = null
    treeData.value = []
    defaultCheckedKeys.value = []
    void loadEntInfo()
    void loadMenuTree()
  },
  { immediate: true }
)
</script>

<template>
  <div class="ent-menu-config-view">
    <div class="page-card">
      <div class="page-heading">
        <el-button :icon="Back" @click="goBack">返回</el-button>
        <span class="page-title">{{ headTitle }}</span>
      </div>
    </div>

    <div v-loading="loading" class="tree-card">
      <div class="panel-heading">
        <span class="panel-caption">{{ treeTitle }}</span>
      </div>

      <div class="panel-toolbar">
        <el-button type="primary" :disabled="!hasEntUser" @click="handleSave">保存</el-button>
        <el-button :disabled="!hasEntUser" @click="setAllNodesExpanded(true)">全部展开</el-button>
        <el-button :disabled="!hasEntUser" @click="setAllNodesExpanded(false)">全部折叠</el-button>
        <el-button @click="loadMenuTree">刷新</el-button>
      </div>

      <el-tree
        v-if="treeData.length"
        ref="treeRef"
        :data="treeData"
        :default-checked-keys="defaultCheckedKeys"
        show-checkbox
        node-key="menuId"
        default-expand-all
      >
        <template #default="{ data }">
          <span class="tree-node-label">
            <i
              class="node-dot"
              :class="Number(data.state) === 1 ? 'node-dot-valid' : 'node-dot-invalid'"
            />
            <span class="tree-node-text">{{ data.menuName }}</span>
          </span>
        </template>
      </el-tree>
      <div v-else class="tree-empty">暂无菜单数据</div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.page-card {
  margin-bottom: 16px;
  padding: 12px 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.page-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.tree-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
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

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.tree-node-label {
  display: flex;
  align-items: center;
  gap: 6px;
}

.node-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.node-dot-valid {
  background-color: var(--green);
}

.node-dot-invalid {
  background-color: var(--red);
}

.tree-node-text {
  font-size: var(--font-size-small);
  color: var(--text);
}

.tree-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
