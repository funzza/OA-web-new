<script setup lang="ts">
/**
 * 部门/机构选择弹窗组件
 * 封装 OaDialog + OaOrgTree
 */
import { ref, computed, watch } from 'vue'
import OaDialog from '../dialog/OaDialog.vue'
import OaOrgTree from './OaOrgTree.vue'
import type { OrgTreeNode } from '@/api/sys/org'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    width?: string | number
    excludeVirtual?: boolean
    selectedOrgId?: number | string | null
  }>(),
  {
    title: '选择部门',
    width: '460px',
    excludeVirtual: false,
    selectedOrgId: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', node: OrgTreeNode): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const selectedNode = ref<OrgTreeNode | null>(null)

// 弹窗打开或关闭时均重置选中态，避免跨开关周期残留未确认的脏选择
watch(
  () => props.modelValue,
  () => {
    selectedNode.value = null
  }
)

function onNodeClick(node: OrgTreeNode) {
  selectedNode.value = node
}

function onConfirm() {
  if (selectedNode.value) {
    emit('confirm', selectedNode.value)
    visible.value = false
  }
}

function onCancel() {
  selectedNode.value = null
  emit('cancel')
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="props.title"
    :width="props.width"
    :append-to-body="false"
    :destroy-on-close="true"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div class="org-dialog-tree-container">
      <OaOrgTree
        :exclude-virtual="props.excludeVirtual"
        :selected-org-id="props.selectedOrgId"
        @node-click="onNodeClick"
      />
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.org-dialog-tree-container {
  height: 420px;
  overflow: hidden;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
}
</style>
