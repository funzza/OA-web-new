<script setup lang="ts">
/**
 * 新建流程大厅左侧分类毛玻璃悬浮快选面板（T-0115）
 * 职责：
 * - 通过 <Teleport to="body"> + position: fixed 紧贴左侧分类导航右缘弹出，零触碰 .route-stage 祖先链
 * - 消费 --glass-float-* 毛玻璃令牌与实色回退，自适应单列（≤5）/ 紧凑双列（≥6）
 * - 支持一键直接发起流程（含暂缓历史流程「旧版办理 ↗」标识）与面板内就地标星收藏（@click.stop 不关窗）
 */
import { ref, watch } from 'vue'
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import FlowStarButton from './FlowStarButton.vue'
import type { PopoverPosition } from '../composables/useCategoryHoverPopover'
import type { HallCategoryGroup, HallWorkflowRaw } from '../utils/flowHallPure'

const props = defineProps<{
  visible: boolean
  group: HallCategoryGroup | null
  isDoubleCol: boolean
  panelWidth: number
  position: PopoverPosition
  isFavorite: (flowId: string) => boolean
}>()

const emit = defineEmits<{
  (e: 'launch', item: HallWorkflowRaw): void
  (e: 'toggle-favorite', flowId: string): void
  (e: 'popover-enter'): void
  (e: 'popover-leave'): void
  (e: 'panel-el-change', el: HTMLElement | null): void
}>()

const panelRef = ref<HTMLElement | null>(null)

watch(
  panelRef,
  (el) => {
    emit('panel-el-change', el)
  },
  { flush: 'post' }
)
</script>

<template>
  <Teleport to="body">
    <Transition name="flow-flyout">
      <section
        v-if="props.visible && props.group"
        ref="panelRef"
        class="flow-category-hover-popover"
        :class="[
          props.group.visual.toneClass,
          props.isDoubleCol ? 'is-double-col' : 'is-single-col'
        ]"
        :style="{
          top: `${props.position.top}px`,
          left: `${props.position.left}px`,
          width: `${props.panelWidth}px`
        }"
        :data-category-key="props.group.key"
        role="region"
        :aria-label="`${props.group.cateName} 悬浮快选面板`"
        @mouseenter="emit('popover-enter')"
        @mouseleave="emit('popover-leave')"
      >
        <header class="flyout-header">
          <span class="flyout-cat-icon" aria-hidden="true">
            <FlowCategoryIcon :icon="props.group.visual.icon" />
          </span>
          <h3 class="flyout-title">{{ props.group.cateName }}</h3>
          <span class="flyout-count oa-num">{{ props.group.items.length }}</span>
          <span class="flyout-hint">点击发起</span>
        </header>

        <div class="flyout-body">
          <div class="flyout-grid">
            <div
              v-for="entry in props.group.items"
              :key="`flyout-${entry.key}`"
              role="button"
              tabindex="0"
              class="flyout-item"
              @click="emit('launch', entry.wf)"
              @keydown.enter.self.prevent="emit('launch', entry.wf)"
              @keydown.space.self.prevent="emit('launch', entry.wf)"
            >
              <span class="flyout-item-main">
                <span class="flyout-item-name">{{ entry.wfName }}</span>
                <span v-if="entry.isDeferredLegacy" class="flyout-legacy-badge">旧版办理 ↗</span>
              </span>
              <FlowStarButton
                :starred="props.isFavorite(entry.flowId)"
                size="chip"
                @toggle="emit('toggle-favorite', entry.flowId)"
              />
            </div>
          </div>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss" src="./flow-category-hover-popover.scss"></style>
