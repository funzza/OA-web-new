<script setup lang="ts">
/**
 * 通用信息发布「选择部门」多选弹窗（任务卡 T-0046 分片 A）
 * 对照旧 NewsContent.vue:234-236（选择机构 b-modal + v-tree 多选）
 * 旧页面选部门入口按钮整段被注释（:111-121）属死代码；任务卡 §2.2 要求提供
 * 发布范围部门/人员选择，新实现以 el-tree show-checkbox 补齐并登记核对表。
 * 勾选收集口径对齐旧 deepNodeChecked（:794-811）：仅收集 orgType != 1 的部门节点
 */
import { ref } from 'vue'
import { ElTree } from 'element-plus'
import type { OrgTreeNode } from '@/api/sys/org'
import type { PublishInfoOrgItem } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    treeData: OrgTreeNode[]
    checkedKeys: Array<string | number>
  }>(),
  {
    treeData: () => [],
    checkedKeys: () => []
  }
)
const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', orgs: PublishInfoOrgItem[]): void
}>()

const treeRef = ref<InstanceType<typeof ElTree>>()

/**
 * 确定：收集全部勾选节点（任意深度），过滤企业级 orgType == 1 并按 orgId 去重
 * 对齐旧 deepNodeChecked（:794-811）收集全部勾选节点的口径；
 * 注意：el-tree 勾选父节点会连带返回全部已勾选子节点，此处直接映射不再递归展平，
 * 避免父子节点重复计数（去重为防御性兜底）
 */
function onConfirm() {
  const checkedNodes = treeRef.value?.getCheckedNodes() ?? []
  const seen = new Set<string>()
  const orgs: PublishInfoOrgItem[] = []
  checkedNodes.forEach((node) => {
    if (String(node.orgType) === '1') return
    const orgIdKey = String(node.orgId ?? '')
    if (seen.has(orgIdKey)) return
    seen.add(orgIdKey)
    orgs.push({
      orgId: node.orgId,
      orgName: node.fullName || node.displayName || node.orgName || ''
    })
  })
  emit('confirm', orgs)
  emit('update:modelValue', false)
}

/** 取消：关闭弹窗，保持原发布范围不变 */
function onCancel() {
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="选择部门"
    width="600px"
    @update:model-value="(val) => emit('update:modelValue', val)"
  >
    <div class="org-tree-modal">
      <el-tree
        v-if="props.modelValue && props.treeData.length > 0"
        ref="treeRef"
        :data="props.treeData"
        show-checkbox
        node-key="orgId"
        default-expand-all
        :default-checked-keys="props.checkedKeys"
        :props="{ label: 'displayName', children: 'children' }"
      />
      <div v-else class="org-tree-empty">暂无机构数据</div>
    </div>
    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" @click="onConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.org-tree-modal {
  max-height: 420px;
  overflow-y: auto;
}

.org-tree-empty {
  padding: 24px 0;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
