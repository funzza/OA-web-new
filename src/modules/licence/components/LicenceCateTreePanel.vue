<script setup lang="ts">
/**
 * 证照类别树面板（T-0028，证照查询/维护页左栏）
 * 对照旧前端：src/views/licenceManage/Search.vue:15-53、Maintain.vue:14-45
 * 旧版左栏使用 vue-tree-halower（v-tree，main.js:33 全局注册），
 * 新仓不引入该第三方树组件，统一改用 el-tree（D6 技术栈收敛）；
 * 旧左栏关键字输入框未绑定数据（死绑定，Search.vue:34-38），
 * 新实现按 TypeSetting.vue:281-283 searchNodes 语义改为客户端树过滤。
 */
import { computed } from 'vue'
import type { LicenceTreeNode } from '../composables/licencePure'
import { filterCateTreeByKeyword } from '../composables/licencePure'

const props = withDefaults(
  defineProps<{
    /** 类别树节点（已按 licenceType/公司视图加载） */
    nodes: LicenceTreeNode[]
    /** 过滤关键字（v-model） */
    keyword?: string
    /** 面板标题 */
    caption?: string
    /** 树高度（旧版固定 620px） */
    height?: string
    loading?: boolean
  }>(),
  {
    keyword: '',
    caption: '证照类型',
    height: '620px',
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'node-click', node: LicenceTreeNode): void
  (e: 'search'): void
}>()

/** 过滤后的树（命中节点保留其全部祖先） */
const filteredNodes = computed(() => filterCateTreeByKeyword(props.nodes, props.keyword))

function onNodeClick(node: LicenceTreeNode) {
  emit('node-click', node)
}
</script>

<template>
  <div class="licence-cate-tree-panel card">
    <div class="panel-header">
      <span class="panel-caption">{{ caption }}</span>
      <slot name="header-extra" />
    </div>
    <el-input
      :model-value="keyword"
      placeholder="证照类别"
      clearable
      class="panel-filter"
      @update:model-value="emit('update:keyword', String($event ?? ''))"
      @keyup.enter="emit('search')"
    />
    <div v-loading="loading" class="panel-tree" :style="{ height }">
      <el-tree
        :data="filteredNodes"
        node-key="cateId"
        :props="{ label: 'title', children: 'children' }"
        :expand-on-click-node="false"
        default-expand-all
        highlight-current
        @node-click="onNodeClick"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.licence-cate-tree-panel {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.panel-header {
  display: flex;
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

.panel-filter {
  margin-bottom: 12px;
}

.panel-tree {
  overflow-y: auto;
}
</style>
