<script setup lang="ts">
/**
 * 机构部门管理页（/system/org，T-0014，落实 LI-071）
 * 对照旧前端：src/views/system/org/Index.vue（左树右面板联动）
 * LI-071：企业节点（orgType=1）点击后同样渲染机构详情（旧 Index.vue:29-31 仅
 *         switchType==2||3 渲染导致企业节点右侧空白）；企业匹配判定增加判空；
 *         清理旧 Index.vue:89-94 残留的 4 行 console.log
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OrgTreePanel from '../components/OrgTreePanel.vue'
import OrgInfoTable from '../components/OrgInfoTable.vue'
import OrgSubGrid from '../components/OrgSubGrid.vue'
import OrgEditDialog from '../components/OrgEditDialog.vue'
import { deleteOrgApi, updateOrgApi, type OrgTreeNode } from '@/api/sys/org'
import { useAuthStore } from '@/stores/auth'
import { getSubOrgTypes, isSameEnterprise } from '../composables/orgPure'

/** 当前选中机构（树节点深拷贝，已剔除 children/subOrgs） */
const selectedOrg = ref<Record<string, unknown> | null>(null)
/** 是否展示当前机构详情（false 时展示下属机构列表） */
const showinfo = ref(false)
/** 右侧内容类型：2 分部 / 3 部门（旧 Index.vue:63 初值 2） */
const switchType = ref<number>(2)

const orgTreeRef = ref<InstanceType<typeof OrgTreePanel> | null>(null)
const infoTableRef = ref<InstanceType<typeof OrgInfoTable> | null>(null)
const subGridRef = ref<InstanceType<typeof OrgSubGrid> | null>(null)

/** 编辑弹窗状态（弹窗由视图统一持有，旧实现分散在树/表格/详情三处） */
const editorModalShow = ref(false)
const editorTitle = ref('机构编辑')
const editorAddType = ref<'top' | 'sub' | 'edit'>('sub')
const editorFixedOrgType = ref(-1)
const editorOrgRow = ref<Record<string, unknown> | null>(null)

const authStore = useAuthStore()

/** 选中机构是否与当前登录用户同企业（LI-071 修复旧代码未判空 userInfo） */
const entMatch = computed<boolean>(() =>
  isSameEnterprise(
    selectedOrg.value?.entId as number | string | null | undefined,
    authStore.userInfo?.entId
  )
)

/** 下属机构类型（旧 Index.vue:76-84） */
const subOrgTypes = computed<number[]>(() =>
  getSubOrgTypes(selectedOrg.value?.orgType as number | string | null | undefined)
)

/** 顶栏当前机构名称（旧 Index.vue:13） */
const currOrgName = computed<string>(() => {
  const org = selectedOrg.value
  if (!org) return '未选择'
  return (org.fullName as string) || (org.shortName as string) || '未选择'
})

/** 机构树节点点击：深拷贝并剔除树结构字段（旧 Index.vue:114-124） */
function handleNodeClick(node: OrgTreeNode) {
  const copy = JSON.parse(JSON.stringify(node)) as Record<string, unknown>
  delete copy.children
  delete copy.subOrgs
  selectedOrg.value = copy
  showinfo.value = true
  switchType.value = Number(node.orgType || 2)
}

/** 顶栏「当前机构」按钮：回到当前机构详情（旧 Index.vue:126-130） */
function handleCurrOrgClick() {
  showinfo.value = true
  switchType.value = Number(selectedOrg.value?.orgType || 2)
}

/** 顶栏「下属机构」按钮：切到下属机构列表（旧 Index.vue:126-130） */
function handleSwitchSub(type: 2 | 3) {
  showinfo.value = false
  switchType.value = type
}

function reloadTree() {
  orgTreeRef.value?.loadTree()
}

/** 打开编辑弹窗：edit 编辑行数据 / sub 下属列表添加 */
function openEditor(mode: 'edit' | 'sub', row?: Record<string, unknown>) {
  editorTitle.value = '机构编辑'
  if (mode === 'edit') {
    editorAddType.value = 'edit'
    editorOrgRow.value = row ?? null
    editorFixedOrgType.value = -1
  } else {
    editorAddType.value = 'sub'
    editorOrgRow.value = null
    editorFixedOrgType.value = switchType.value
  }
  editorModalShow.value = true
}

/** 停用/启用：经 updateOrgApi 修改 state（旧 OrgInfo.vue:326-335） */
async function handleToggleState(row: Record<string, unknown>, state: 0 | 1) {
  try {
    await updateOrgApi({ ...row, state })
    ElMessage.success('修改成功！')
    infoTableRef.value?.reload()
    reloadTree()
  } catch {
    ElMessage.error('修改失败！')
  }
}

/** 删除下属机构（旧 OrgGrid.vue:295-313） */
async function handleSubDelete(row: Record<string, unknown>) {
  const subName = switchType.value === 2 ? '分部' : '部门'
  const orgName = (row.fullName as string) || (row.shortName as string) || '未知'
  try {
    await ElMessageBox.confirm(`您确认删除${subName}【${orgName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteOrgApi(row.orgId as number | string)
    ElMessage.success('删除成功！')
    subGridRef.value?.reload()
    reloadTree()
  } catch {
    ElMessage.error('删除失败！')
  }
}

/** 弹窗保存成功：刷新机构树与右侧当前内容 */
function handleSaved() {
  reloadTree()
  if (showinfo.value) {
    infoTableRef.value?.reload()
  } else {
    subGridRef.value?.reload()
  }
}
</script>

<template>
  <div class="org-workspace">
    <div class="org-layout">
      <OrgTreePanel ref="orgTreeRef" class="org-tree-panel" @node-click="handleNodeClick" />
      <el-card class="org-main-card" shadow="never">
        <div class="org-switch-bar">
          <div class="switch-bar-group">
            <span class="bar-label">当前机构：</span>
            <el-button :type="showinfo ? 'primary' : 'default'" @click="handleCurrOrgClick">
              <strong>{{ currOrgName }}</strong>
            </el-button>
          </div>
          <div class="switch-bar-group">
            <span class="bar-label">下属机构：</span>
            <span v-if="!subOrgTypes.length" class="no-sub-org">无</span>
            <el-button
              v-if="subOrgTypes.includes(2)"
              :type="switchType === 2 ? 'primary' : 'default'"
              :disabled="!entMatch"
              @click="handleSwitchSub(2)"
            >
              分部
            </el-button>
            <el-button
              v-if="subOrgTypes.includes(3)"
              :type="switchType === 3 ? 'primary' : 'default'"
              :disabled="!entMatch"
              @click="handleSwitchSub(3)"
            >
              部门
            </el-button>
          </div>
        </div>

        <OrgInfoTable
          v-if="showinfo && Boolean(selectedOrg?.orgId)"
          :org="selectedOrg"
          :ent-match="entMatch"
          @edit="openEditor('edit', $event)"
          @toggle-state="handleToggleState"
        />
        <OrgSubGrid
          v-else-if="!showinfo && (switchType === 2 || switchType === 3)"
          :selected-org="selectedOrg"
          :sub-type="switchType === 3 ? 3 : 2"
          :ent-match="entMatch"
          @add="openEditor('sub')"
          @edit="openEditor('edit', $event)"
          @delete="handleSubDelete"
        />
        <div v-else class="org-empty-tip">请选择左侧机构查看详情</div>
      </el-card>
    </div>

    <OrgEditDialog
      v-model="editorModalShow"
      :title="editorTitle"
      :fixed-org-type="editorFixedOrgType"
      :org-row="editorOrgRow"
      :selected-org="selectedOrg"
      :add-type="editorAddType"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.org-workspace {
  height: 100%;
}

.org-layout {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) 2fr;
  gap: 16px;
  align-items: start;
}

.org-tree-panel {
  min-height: 480px;
}

.org-switch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.switch-bar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.bar-label {
  font-size: var(--font-size-small);
  color: var(--text);
}

.no-sub-org {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.org-empty-tip {
  padding: 40px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}

@media (max-width: 992px) {
  .org-layout {
    grid-template-columns: 1fr;
  }
}
</style>
