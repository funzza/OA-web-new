<template>
  <section class="flow-center-card" aria-label="流程中心">
    <header class="card-header-row">
      <div class="card-title-group">
        <HomeCardTitle :icon="Connection">流程中心</HomeCardTitle>
      </div>

      <div
        ref="tabsRef"
        class="sliding-seg"
        :class="{ 'ind-ready': isReady }"
        role="tablist"
        aria-label="流程状态切换"
      >
        <span class="seg-ind" :style="indicatorStyle" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          class="seg-btn"
          :class="{ 'is-active': activeType === 1 }"
          :aria-selected="activeType === 1"
          @click="handleSwitch(1)"
        >
          <span>待办事宜</span>
          <span v-if="waitDealTotal > 0" class="seg-cnt oa-num">{{ waitDealTotal }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="seg-btn"
          :class="{ 'is-active': activeType === 2 }"
          :aria-selected="activeType === 2"
          @click="handleSwitch(2)"
        >
          <span>已办事宜</span>
        </button>
      </div>

      <button type="button" class="card-more-link" @click="handleMore">
        <span>查看全部</span>
        <svg class="link-arrow" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
        </svg>
      </button>
    </header>

    <div v-loading="loading" class="flow-list-container">
      <div v-if="tasks.length === 0" class="flow-empty-state">
        <span class="empty-icon-wrap">
          <el-icon><Check /></el-icon>
        </span>
        <div class="empty-copy">
          <strong>{{ activeType === 1 ? '当前暂无待办事宜' : '当前暂无已办事宜' }}</strong>
          <span>{{ activeType === 1 ? '所有待办均已处理完毕' : '近期暂无已流转办结记录' }}</span>
        </div>
        <button type="button" class="empty-link" @click="handleCreate">
          <span>新建流程</span>
          <el-icon><Right /></el-icon>
        </button>
      </div>

      <ul v-else :key="activeType" class="flow-task-list">
        <li
          v-for="(task, idx) in tasks"
          :key="String(task.taskId || task.wfInstId || idx)"
          class="flow-task-item"
          @click="emit('select', task)"
        >
          <span
            class="queue-pri"
            :class="`pri-${resolvePriorityLevel(task.importance)}`"
            aria-hidden="true"
          />

          <div class="queue-main">
            <div class="queue-top">
              <span
                class="queue-tag"
                :class="`cat-tone-${resolveTaskCategoryTone(task.wfCateName || task.wfName)}`"
              >
                {{ task.wfCateName || task.wfName || '流程审批' }}
              </span>
              <span class="task-title" :title="task.wfTitle || '无标题流程'">
                {{ task.wfTitle || '无标题流程' }}
              </span>
            </div>

            <div class="queue-meta">
              <span v-if="task.createMan" class="meta-chip">{{ task.createMan }}</span>
              <span v-if="task.actName" class="meta-chip">{{ task.actName }}</span>
              <time v-if="task.createTime" class="meta-chip oa-tnum">
                {{ formatMonthDay(task.createTime) }}
              </time>
            </div>
          </div>

          <div class="queue-side">
            <template v-if="activeType === 1">
              <span
                v-if="waitInfo(task.createTime)"
                class="wait-chip oa-tnum"
                :class="[
                  `wait-${waitInfo(task.createTime)?.tone ?? 'muted'}`,
                  { 'is-overdue': waitInfo(task.createTime)?.isOverdue }
                ]"
              >
                <i
                  v-if="waitInfo(task.createTime)?.tone === 'danger'"
                  class="wait-dot"
                  aria-hidden="true"
                />
                <span>{{ waitInfo(task.createTime)?.label }}</span>
              </span>
              <button type="button" class="queue-action-btn" @click.stop="emit('select', task)">
                办理
              </button>
            </template>
            <template v-else>
              <span class="done-chip">
                {{ task.processStateName || '已处理' }}
              </span>
              <button
                type="button"
                class="queue-action-btn is-subtle"
                @click.stop="emit('select', task)"
              >
                查看
              </button>
            </template>
          </div>
        </li>
      </ul>
    </div>

    <footer class="queue-footer">
      <div v-if="activeType === 1" class="priority-legend">
        <span class="legend-item"><i class="legend-dot pri-urgent" />紧急</span>
        <span class="legend-item"><i class="legend-dot pri-high" />较急</span>
        <span class="legend-item"><i class="legend-dot pri-normal" />一般</span>
      </div>
      <span v-else class="footer-note">展示最近已办流程记录</span>

      <button type="button" class="footer-link" @click="handleMyRequests">我的请求 &gt;</button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Check, Connection, Right } from '@element-plus/icons-vue'
import type { FlowTaskItem } from '@/api'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import { formatMonthDay } from '../composables/formatDate'
import {
  formatWaitDuration,
  resolvePriorityLevel,
  resolveTaskCategoryTone,
  type WaitDurationInfo
} from '../composables/homePresentation'
import HomeCardTitle from './HomeCardTitle.vue'

const props = withDefaults(
  defineProps<{
    activeType?: number
    tasks?: FlowTaskItem[]
    loading?: boolean
    waitDealTotal?: number
  }>(),
  {
    activeType: 1,
    tasks: () => [],
    loading: false,
    waitDealTotal: 0
  }
)

const emit = defineEmits<{
  (e: 'switch', type: number): void
  (e: 'select', item: FlowTaskItem): void
}>()

const router = useRouter()
const tabsRef = ref<HTMLElement | null>(null)
const { indicatorStyle, isReady } = useSlidingIndicator(tabsRef, () => props.activeType)

function waitInfo(createTime?: string): WaitDurationInfo | null {
  return formatWaitDuration(createTime)
}

function handleSwitch(type: number): void {
  if (type !== props.activeType) {
    emit('switch', type)
  }
}

function handleCreate(): void {
  void router.push('/flow/new')
}

function handleMore(): void {
  const target = props.activeType === 1 ? '/flow/waitdeal' : '/flow/dealed'
  void router.push(target)
}

function handleMyRequests(): void {
  void router.push('/flow/index')
}
</script>

<style scoped lang="scss" src="./home-flow-center-card.scss"></style>
