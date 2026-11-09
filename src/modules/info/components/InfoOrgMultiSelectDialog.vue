<script setup lang="ts">
/**
 * 查看范围部门多选弹窗（任务卡 T-0020，/info/update 使用）
 * 对照旧前端：src/views/info/update/Index.vue:97-99（b-modal + v-tree multiple）、
 * :113-144（formtTreeData/updateSubTreeData）、:344-370（deepNodeChecked/onOk）
 * 行为对齐：
 * - 机构树取自 GET /sm/org/tree（旧 listSmOrg）
 * - 多选且父子联动，orgType == 1（企业/根）节点不可勾选（旧 deepNodeChecked 只收 orgType != 1）
 * - 展示名取 fullName || shortName（旧 formtTreeData 的 title 规则）
 * - 确认后回填 orgs: [{ orgId, orgName }]（旧 selectedOrg 结构）
 */
import { computed, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { getOrgTreeApi, type OrgTreeNode } from '@/api/sys/org'

interface OrgTreeNodeView extends OrgTreeNode {
  label: string
  disabled: boolean
}

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 已选部门（编辑回填） */
    selectedOrgs?: Array<{ orgId?: number | string; orgName?: string }>
  }>(),
  { selectedOrgs: () => [] }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', orgs: Array<{ orgId: number | string; orgName: string }>): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const loading = ref(false)
const treeData = ref<OrgTreeNodeView[]>([])
const checkedKeys = ref<Array<number | string>>([])

const treeProps = { children: 'children', label: 'label' }

/** 节点展示名与禁用态映射（旧 formtTreeData 的 title 规则 + orgType != 1 过滤） */
function mapTreeNodes(nodes: OrgTreeNode[] | null | undefined): OrgTreeNodeView[] {
  if (!Array.isArray(nodes)) return []
  return nodes.map((node) => ({
    ...node,
    label: node.fullName || node.shortName || node.orgName || node.displayName || '',
    disabled: Number(node.orgType) === 1,
    children: mapTreeNodes(node.children)
  }))
}

async function loadTree() {
  loading.value = true
  try {
    const tree = await getOrgTreeApi()
    treeData.value = mapTreeNodes(tree)
  } catch {
    treeData.value = []
  } finally {
    loading.value = false
  }
}

/** 勾选节点收集入参（OrgTreeNode 与 OrgTreeNodeView 均满足） */
interface OrgCollectNode {
  orgId?: number | string
  orgType?: number | string
  fullName?: string
  label?: string
  children?: OrgCollectNode[]
}

/** 递归收集勾选节点（orgType != 1，旧 deepNodeChecked 语义） */
function collectCheckedOrgs(
  nodes: OrgCollectNode[] | null | undefined,
  keys: Set<string>,
  result: Array<{ orgId: number | string; orgName: string }>
): void {
  if (!Array.isArray(nodes)) return
  nodes.forEach((node) => {
    const orgId = node.orgId ?? ''
    if (orgId !== '' && keys.has(String(orgId)) && Number(node.orgType) !== 1) {
      result.push({
        orgId,
        orgName: node.fullName || node.label || ''
      })
    }
    collectCheckedOrgs(node.children, keys, result)
  })
}

watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    checkedKeys.value = (props.selectedOrgs ?? [])
      .map((item) => item?.orgId)
      .filter(
        (orgId): orgId is number | string => orgId !== undefined && orgId !== null && orgId !== ''
      )
    if (treeData.value.length === 0) void loadTree()
  }
)

function handleCheck(_checkedNode: unknown, payload: { checkedKeys: Array<number | string> }) {
  checkedKeys.value = payload.checkedKeys
}

function handleConfirm() {
  const keys = new Set(checkedKeys.value.map((key) => String(key)))
  const orgs: Array<{ orgId: number | string; orgName: string }> = []
  collectCheckedOrgs(treeData.value, keys, orgs)
  emit('confirm', orgs)
  visible.value = false
}

function handleCancel() {
  emit('cancel')
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="选择机构"
    width="640px"
    :destroy-on-close="true"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div v-loading="loading" class="org-multi-select">
      <el-tree
        :data="treeData"
        :props="treeProps"
        show-checkbox
        node-key="orgId"
        :default-checked-keys="checkedKeys"
        :default-expand-all="true"
        @check="handleCheck"
      />
      <p v-if="!loading && treeData.length === 0" class="org-multi-select-empty">暂无机构数据</p>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.org-multi-select {
  max-height: 420px;
  overflow-y: auto;
}

.org-multi-select-empty {
  padding: 24px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
