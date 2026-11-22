<script setup lang="ts">
/**
 * 流程大厅分类线性图标（内联 SVG，stroke="currentColor"，零硬编码色值）
 * 依据：opus-design-system-spec.md §2.1 & §5.2
 */
import type { CategoryIconKey } from '../utils/flowHallPure'

defineProps<{
  icon: CategoryIconKey
}>()
</script>

<template>
  <!-- 公章 / 印章 / 证照 -->
  <svg
    v-if="icon === 'seal'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M5 19h14" />
    <path d="M6 16h12a1 1 0 0 1 1 1v2H5v-2a1 1 0 0 1 1-1Z" />
    <path d="M9.5 16c.2-2.2-.8-3.6-1.5-5a4 4 0 1 1 8 0c-.7 1.4-1.7 2.8-1.5 5" />
  </svg>

  <!-- 请假 / 考勤 / 出差 -->
  <svg
    v-else-if="icon === 'calendar'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="16" rx="2.5" />
    <line x1="8" y1="3" x2="8" y2="7" />
    <line x1="16" y1="3" x2="16" y2="7" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <path d="m9 15 2 2 4-4" />
  </svg>

  <!-- 人事 / 招聘 / 绩效 -->
  <svg
    v-else-if="icon === 'users'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 19a6 6 0 0 1 12 0" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M16.5 14.5a4.5 4.5 0 0 1 4.5 4.5" />
  </svg>

  <!-- 员工 / 入离职 -->
  <svg
    v-else-if="icon === 'user'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <circle cx="9.5" cy="10.5" r="2.3" />
    <path d="M6.2 16.5a3.5 3.5 0 0 1 6.6 0" />
    <line x1="15" y1="9.5" x2="18.5" y2="9.5" />
    <line x1="15" y1="13.5" x2="18.5" y2="13.5" />
  </svg>

  <!-- 财务 / 报销 / 资金 -->
  <svg
    v-else-if="icon === 'wallet'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 17.5Z"
    />
    <path d="M15 11.5h5v4h-5a2 2 0 0 1 0-4Z" />
    <circle cx="16.8" cy="13.5" r="0.7" fill="currentColor" stroke="none" />
  </svg>

  <!-- 投标 / 招标 / 经营 -->
  <svg
    v-else-if="icon === 'flag'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M5 21V4" />
    <path d="M5 5h12.5l-2.5 4.2 2.5 4.3H5" />
  </svg>

  <!-- 项目 / 工程 / 施工 -->
  <svg
    v-else-if="icon === 'briefcase'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="7" width="18" height="13" rx="2.5" />
    <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" />
    <path d="M3 12.5h18" />
    <path d="M10.5 12.5v2h3v-2" />
  </svg>

  <!-- 合同 / 协议 / 法务 -->
  <svg
    v-else-if="icon === 'contract'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <polyline points="14 3 14 8 19 8" />
    <path d="M9 12.5h6" />
    <path d="m9 16.5 1.8 1.5 3.7-3.5" />
  </svg>

  <!-- 检测 / 质量 / 安全 -->
  <svg
    v-else-if="icon === 'shield'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>

  <!-- 销售 / 营销 / 市场 -->
  <svg
    v-else-if="icon === 'trend'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <polyline points="3.5 17 9.5 11 13.5 15 20.5 7.5" />
    <polyline points="15.5 7.5 20.5 7.5 20.5 12.5" />
    <line x1="3.5" y1="20.5" x2="20.5" y2="20.5" />
  </svg>

  <!-- 行政 / 办公 / 车辆采购 -->
  <svg
    v-else-if="icon === 'building'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M4 20h16" />
    <path d="M6 20V5.5A1.5 1.5 0 0 1 7.5 4h9A1.5 1.5 0 0 1 18 5.5V20" />
    <path d="M10 20v-4h4v4" />
    <line x1="9.5" y1="8.5" x2="10.5" y2="8.5" />
    <line x1="13.5" y1="8.5" x2="14.5" y2="8.5" />
    <line x1="9.5" y1="12" x2="10.5" y2="12" />
    <line x1="13.5" y1="12" x2="14.5" y2="12" />
  </svg>

  <!-- 综合 / 公文 / 信息 -->
  <svg
    v-else-if="icon === 'file'"
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <polyline points="14 3 14 8 19 8" />
    <line x1="9" y1="13" x2="15" y2="13" />
    <line x1="9" y1="16.5" x2="13" y2="16.5" />
  </svg>

  <!-- 默认业务分组网格图标 -->
  <svg
    v-else
    class="hall-svg-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </svg>
</template>

<style scoped lang="scss">
.hall-svg-icon {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
