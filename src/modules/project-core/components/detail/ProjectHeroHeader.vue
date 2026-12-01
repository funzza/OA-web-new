<script setup lang="ts">
/**
 * 项目只读详情页顶部工程档案 Hero Header（T-0108 / D28）
 * 仅在纯查看态（isScan === '1'）下展示：
 * - 左侧：项目全称（20px/600，最多 2 行）+ 属地/工程类型/状态胶囊；
 * - 右侧：中标价（千分位+2位小数等宽数字，悬浮看全精度）/ 中标日期 / 合同工期 3 项关键指标 + 操作区。
 */
import { computed } from 'vue'
import { ArrowLeft, Clock } from '@element-plus/icons-vue'
import type { ProjectFormModel } from '../../types'
import { formatDateValue, getProjectStateName } from '../../composables/useProjectCorePure'
import {
  formatProjectMoney,
  formatRegionCapsule,
  normalizeArchiveText,
  resolveProjectStateTone
} from '../../composables/projectArchivePure'

const props = withDefaults(
  defineProps<{
    form: ProjectFormModel
    projectId?: string
    isOtherProject?: boolean
    otherProjectCate?: string
  }>(),
  {
    projectId: '',
    isOtherProject: false,
    otherProjectCate: ''
  }
)

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'open-record'): void
}>()

const projectTitle = computed(() => normalizeArchiveText(props.form.projectName) || '项目档案详情')
const regionCapsule = computed(() =>
  formatRegionCapsule(props.form.provinceName, props.form.cityName)
)
const categoryCapsule = computed(() => {
  if (props.isOtherProject && props.otherProjectCate.trim()) {
    return props.otherProjectCate.trim()
  }
  return normalizeArchiveText(props.form.projectCateName)
})
const stateLabel = computed(
  () =>
    normalizeArchiveText(props.form.projectStateName) ||
    getProjectStateName(props.form.projectState)
)
const stateTone = computed(() => resolveProjectStateTone(props.form.projectState))

const bidPriceFormatted = computed(() => formatProjectMoney(props.form.bidPrice))
const bidDateText = computed(() => formatDateValue(props.form.bidDate))
const periodText = computed(() => normalizeArchiveText(props.form.period))
</script>

<template>
  <section class="project-hero-header">
    <div class="hero-top-row">
      <div class="hero-identity">
        <span class="hero-eyebrow">工程档案卡 · 只读视图</span>
        <h1 class="hero-title" :title="projectTitle">{{ projectTitle }}</h1>
        <div class="hero-capsules">
          <span v-if="regionCapsule" class="hero-capsule is-region">{{ regionCapsule }}</span>
          <span v-if="categoryCapsule" class="hero-capsule is-category">{{ categoryCapsule }}</span>
          <span v-if="stateLabel" class="hero-capsule is-state" :class="`tone-${stateTone}`">
            <span class="state-dot" aria-hidden="true" />
            <span>{{ stateLabel }}</span>
          </span>
        </div>
      </div>

      <div class="detail-actions hero-actions">
        <el-button :icon="ArrowLeft" @click="emit('back')">返回</el-button>
        <el-button v-if="props.projectId" :icon="Clock" @click="emit('open-record')">
          修改记录
        </el-button>
      </div>
    </div>

    <div class="hero-metrics">
      <div class="hero-metric">
        <span class="metric-label">中标价</span>
        <div class="metric-value-wrap">
          <el-tooltip
            v-if="!bidPriceFormatted.isEmpty"
            :content="`全精度：${bidPriceFormatted.full} 万元`"
            placement="top"
          >
            <span class="metric-value is-accent oa-tnum">
              {{ bidPriceFormatted.display }}
              <span class="metric-unit">万元</span>
            </span>
          </el-tooltip>
          <span v-else class="metric-empty">未填写</span>
        </div>
      </div>

      <div class="hero-metric">
        <span class="metric-label">中标日期</span>
        <div class="metric-value-wrap">
          <span v-if="bidDateText" class="metric-value oa-tnum">{{ bidDateText }}</span>
          <span v-else class="metric-empty">未填写</span>
        </div>
      </div>

      <div class="hero-metric">
        <span class="metric-label">合同工期</span>
        <div class="metric-value-wrap">
          <span v-if="periodText" class="metric-value oa-tnum">{{ periodText }}</span>
          <span v-else class="metric-empty">未填写</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.project-hero-header {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 24px;
  margin-bottom: 12px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.hero-top-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hero-identity {
  flex: 1;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hero-eyebrow {
  font-size: var(--font-size-mini);
  color: var(--muted);
  letter-spacing: 0.04em;
}

.hero-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hero-capsules {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.hero-capsule {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: var(--font-size-mini);
  font-weight: 500;
  line-height: 1.5;
  border: 1px solid var(--line);
  background-color: var(--surface-2);
  color: var(--text-2);

  &.is-region {
    background-color: var(--blue-pale);
    border-color: var(--blue-light-8);
    color: var(--blue);
  }

  &.is-state.tone-building {
    background-color: var(--blue-pale);
    border-color: var(--blue-light-8);
    color: var(--blue);

    .state-dot {
      background-color: var(--blue);
    }
  }

  &.is-state.tone-completed {
    background-color: var(--warn-soft);
    border-color: var(--warn-line);
    color: var(--warn-dark-2);

    .state-dot {
      background-color: var(--warn);
    }
  }

  &.is-state.tone-finished {
    background-color: var(--green-soft);
    border-color: var(--green-light-8);
    color: var(--green-dark-2);

    .state-dot {
      background-color: var(--green);
    }
  }

  &.is-state.tone-neutral {
    .state-dot {
      background-color: var(--muted);
    }
  }
}

.state-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.hero-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--line-soft);
}

.hero-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  border-radius: var(--radius-tile);
  background-color: var(--surface-2);
  border: 1px solid var(--line-soft);
}

.metric-label {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.metric-value-wrap {
  display: flex;
  align-items: baseline;
  min-height: 26px;
}

.metric-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.3;

  &.is-accent {
    color: var(--blue);
  }
}

.metric-unit {
  margin-left: 4px;
  font-size: var(--font-size-mini);
  font-weight: 500;
  color: var(--muted);
}

.metric-empty {
  font-size: var(--font-size-small);
  color: var(--muted);
}

@media (max-width: 768px) {
  .hero-metrics {
    grid-template-columns: 1fr;
  }
}
</style>
