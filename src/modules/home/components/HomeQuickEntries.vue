<template>
  <div class="quick-access-grid">
    <div class="quick-card" role="button" tabindex="0" @click="navigate('/flow/waitdeal')">
      <div class="quick-icon icon-blue">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          class="svg-icon"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </div>
      <div class="quick-meta">
        <div class="title-with-badge">
          <strong>待办事宜</strong>
          <span v-if="waitDealCount > 0" class="wait-badge">{{ waitDealCount }}</span>
        </div>
        <small>审批流程与个人待办</small>
      </div>
    </div>

    <div class="quick-card" role="button" tabindex="0" @click="navigate('/flow/dealed')">
      <div class="quick-icon icon-green">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          class="svg-icon"
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      </div>
      <div class="quick-meta">
        <strong>已办事宜</strong>
        <small>已流转办结的事项</small>
      </div>
    </div>

    <div class="quick-card" role="button" tabindex="0" @click="navigate('/flow/index')">
      <div class="quick-icon icon-indigo">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          class="svg-icon"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      </div>
      <div class="quick-meta">
        <strong>我的请求</strong>
        <small>发起与跟踪业务流程</small>
      </div>
    </div>

    <div class="quick-card" role="button" tabindex="0" @click="navigate('/flow/new')">
      <div class="quick-icon icon-amber">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          class="svg-icon"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </div>
      <div class="quick-meta">
        <strong>新建流程</strong>
        <small>快速发起审批表单</small>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

withDefaults(
  defineProps<{
    waitDealCount?: number
  }>(),
  {
    waitDealCount: 0
  }
)

const router = useRouter()

function navigate(path: string): void {
  void router.push(path)
}
</script>

<style scoped lang="scss">
.quick-access-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.quick-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition:
    border-color 0.16s,
    transform 0.16s;

  &:hover {
    border-color: var(--blue-light-5);
    transform: translateY(-1px);
  }
}

.quick-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-button);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.svg-icon {
  width: 20px;
  height: 20px;
}

.icon-blue {
  background-color: var(--icon-blue-bg);
  color: var(--blue);
}

.icon-green {
  background-color: var(--icon-green-bg);
  color: var(--icon-green-text);
}

.icon-indigo {
  background-color: var(--icon-indigo-bg);
  color: var(--icon-indigo-text);
}

.icon-amber {
  background-color: var(--icon-amber-bg);
  color: var(--icon-amber-text);
}

.quick-meta {
  min-width: 0;

  strong {
    font-size: var(--font-size-small);
    color: var(--text);
    display: block;
  }

  small {
    font-size: var(--font-size-mini);
    color: var(--muted);
    display: block;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.title-with-badge {
  display: flex;
  align-items: center;
  gap: 6px;
}

.wait-badge {
  background-color: var(--badge-hot-bg);
  color: var(--card);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 10px;
  font-weight: 600;
}

/* 四列并排的卡片在 1180px 以下装不下副标题，会被截成“审批流程与个...”，隐藏后只保留主标题 */
@media (max-width: 1180px) {
  .quick-meta small {
    display: none;
  }
}

@media (max-width: 760px) {
  .quick-access-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}
</style>
