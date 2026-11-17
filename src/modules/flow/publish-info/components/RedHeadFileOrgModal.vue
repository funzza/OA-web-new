<script setup lang="ts">
/**
 * 红头文件「选择部门」多选弹窗
 * 对照旧 RedHeadFile.vue:207-209（选择机构 b-modal + v-tree，旧入口按钮注释属死代码）
 * 新实现以 el-tree show-checkbox 提供发布范围部门多选，任务卡 §4.2「发布范围部门/人员选择」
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

/** 确定：取全选节点，排除企业级 orgType == 1 并按 orgId 去重（对照旧 deepNodeChecked :835） */
function onConfirm() {
  const checkedNodes = treeRef.value?.getCheckedNodes() ?? []
  const seen = new Set<string>()
  const orgs: PublishInfoOrgItem[] = []
  for (const node of checkedNodes) {
    if (String(node.orgType) === '1') continue
    const key = String(node.orgId ?? '')
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    orgs.push({
      orgId: node.orgId,
      orgName: node.fullName || node.displayName || node.orgName || ''
    })
  }
  emit('confirm', orgs)
  emit('update:modelValue', false)
}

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
        default-expand-all
        node-key="orgId"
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
