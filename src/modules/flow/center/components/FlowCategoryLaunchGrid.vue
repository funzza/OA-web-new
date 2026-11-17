<script setup lang="ts">
/**
 * 流程分类与发起卡片面板组件
 * 对照旧前端：
 * - src/views/flow/new/New.vue:1-28
 * - src/views/flow/new/NewMod.vue:1-28
 */

import type {
  FlowCateWfGroup,
  FlowModCateWfGroup,
  FlowWfInfoItem,
  FlowModWfInfoItem
} from '@/api/flow/center'

const props = withDefaults(
  defineProps<{
    activeType?: number
    categoryList?: (FlowCateWfGroup | FlowModCateWfGroup)[]
    loading?: boolean
    isMod?: boolean
  }>(),
  {
    activeType: 0,
    categoryList: () => [],
    loading: false,
    isMod: false
  }
)

const emit = defineEmits<{
  (e: 'select-type', typeNum: number): void
  (e: 'launch', item: FlowWfInfoItem | FlowModWfInfoItem): void
}>()

function onSelectType(typeNum: number) {
  emit('select-type', typeNum)
}

function onLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
  emit('launch', item)
}

function resolveCategoryKey(item: FlowCateWfGroup | FlowModCateWfGroup, index: number): string {
  const wfCateId = 'wfCateId' in item ? item.wfCateId : undefined
  const cateModId = 'cateModId' in item ? item.cateModId : undefined
  return String(wfCateId || cateModId || item.wfCate?.wfCateId || item.wfCate?.cateModId || index)
}

function resolveWorkflowKey(wf: FlowWfInfoItem | FlowModWfInfoItem, wfIndex: number): string {
  const wfId = 'wfId' in wf ? wf.wfId : undefined
  return String(wfId || wf.wfModId || wfIndex)
}
</script>

<template>
  <div class="flow-category-launch-grid">
    <!-- 顶部全部/常用流程切换 -->
    <div class="launch-toolbar card">
      <el-button-group>
        <el-button :type="props.activeType === 0 ? 'primary' : 'default'" @click="onSelectType(0)">
          全部流程
        </el-button>
        <el-button :type="props.activeType === 1 ? 'primary' : 'default'" @click="onSelectType(1)">
          常用流程
        </el-button>
      </el-button-group>
    </div>

    <!-- 分类卡片瀑布流/响应式网格 -->
    <div v-loading="props.loading" class="category-grid">
      <template v-if="props.categoryList && props.categoryList.length > 0">
        <el-card
          v-for="(item, index) in props.categoryList"
          :key="resolveCategoryKey(item, index)"
          class="category-card"
          shadow="never"
        >
          <template #header>
            <div class="card-header">
              <span class="category-title">
                {{ item.wfCate?.cateName || '未命名分类' }}
                <span class="category-count">({{ item.wfCount ?? 0 }})</span>
              </span>
            </div>
          </template>

          <div class="workflow-list">
            <div
              v-for="(wf, wfIndex) in item.wfInfos || []"
              :key="resolveWorkflowKey(wf, wfIndex)"
              class="workflow-item"
              @click="onLaunch(wf)"
            >
              <span class="workflow-name" :title="wf.wfName">{{ wf.wfName }}</span>
            </div>
          </div>
        </el-card>
      </template>

      <el-empty v-else-if="!props.loading" description="没有数据" class="empty-block" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.flow-category-launch-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.launch-toolbar {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 12px 16px;
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
  gap: 16px;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
}

.category-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.category-title {
  font-size: var(--font-size-base-fixed);
  font-weight: 600;
  color: var(--text);
}

.category-count {
  margin-left: 4px;
  font-size: var(--font-size-caption);
  color: var(--muted);
  font-weight: normal;
}

.workflow-list {
  display: flex;
  flex-direction: column;
}

.workflow-item {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed var(--line);
  cursor: pointer;
  transition: color 0.2s ease;

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  &:first-child {
    padding-top: 0;
  }

  &:hover {
    .workflow-name {
      color: var(--blue-hover);
    }
  }
}

.workflow-name {
  font-size: var(--font-size-caption);
  color: var(--blue);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-block {
  grid-column: 1 / -1;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 40px;
}
</style>
