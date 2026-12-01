<template>
  <div class="portal-home-page">
    <!-- 品牌欢迎横幅（离线双色调蓝条 + 施工节气问候 + 竖排企业口号） -->
    <HomeHeroBanner :wait-deal-count="waitDealTotal" />

    <!-- 核心 KPI 统计与我的常用入口行 -->
    <HomeQuickEntries
      :wait-deal-count="waitDealTotal"
      :unread-count="unreadCount"
      :notice-count="noticeTotalCount"
      :notice-big-cate="firstNoticeBigCate"
    />

    <!-- 宽屏流体 2/3 栏自适应工作台网格（≥1800 三栏 / 1081~1799 两栏 / ≤1080 单列） -->
    <div class="portal-dashboard-grid" :class="{ 'no-notice': noticeGroups.length === 0 }">
      <!-- 主栏：流程待办优先队列 + 常规信息栏目 -->
      <section class="portal-area-main">
        <HomeFlowCenterCard
          :active-type="flowTabType"
          :tasks="flowList"
          :loading="flowLoading"
          :wait-deal-total="waitDealTotal"
          @switch="fetchFlowList"
          @select="handleJumpFlowDetail"
        />

        <HomeInfoGrid :groups="normalInfoGroups" />
      </section>

      <!-- 公告红头文件区（宽屏独立第二栏，中屏位列右栏顶部） -->
      <section v-if="noticeGroups.length > 0" class="portal-area-notice">
        <HomeNoticeCard :groups="noticeGroups" />
      </section>

      <!-- 辅助栏：7 日日程时间轴 + 通讯录速查 + 共享文件资料 -->
      <aside class="portal-area-rail">
        <HomeScheduleCard
          :selected-day="selectedDay"
          :schedules="scheduleList"
          :loading="scheduleLoading"
          @update:selected-day="selectedDay = $event"
          @query="fetchScheduleList"
        />

        <HomeContactCard
          :active-tab="contactTab"
          :keyword="contactKeyword"
          :contacts="contactList"
          :loading="contactLoading"
          @update:keyword="contactKeyword = $event"
          @switch-tab="fetchContactList"
          @query="fetchContactList(contactTab)"
        />

        <HomeFileCard :files="fileList" />
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { usePortalHome } from '../composables/usePortalHome'
import HomeContactCard from '../components/HomeContactCard.vue'
import HomeFileCard from '../components/HomeFileCard.vue'
import HomeFlowCenterCard from '../components/HomeFlowCenterCard.vue'
import HomeHeroBanner from '../components/HomeHeroBanner.vue'
import HomeInfoGrid from '../components/HomeInfoGrid.vue'
import HomeNoticeCard from '../components/HomeNoticeCard.vue'
import HomeQuickEntries from '../components/HomeQuickEntries.vue'
import HomeScheduleCard from '../components/HomeScheduleCard.vue'

const {
  flowTabType,
  flowList,
  flowLoading,
  waitDealTotal,
  unreadCount,
  normalInfoGroups,
  noticeGroups,
  noticeTotalCount,
  firstNoticeBigCate,
  selectedDay,
  scheduleList,
  scheduleLoading,
  contactTab,
  contactKeyword,
  contactList,
  contactLoading,
  fileList,
  fetchFlowList,
  fetchScheduleList,
  fetchContactList,
  handleJumpFlowDetail,
  initAll
} = usePortalHome()

onMounted(() => {
  void initAll()
})
</script>

<style scoped lang="scss">
.portal-home-page {
  width: 100%;
}

/* 默认桌面 1081~1799px：流体两栏（左主栏 1.65fr + 右辅助栏 minmax(320px, 1fr)） */
.portal-dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(320px, 1fr);
  grid-template-rows: auto 1fr;
  grid-template-areas:
    'main notice'
    'main rail';
  gap: 16px;
  align-items: start;

  &.no-notice {
    grid-template-rows: auto;
    grid-template-areas: 'main rail';
  }
}

.portal-area-main {
  grid-area: main;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.portal-area-notice {
  grid-area: notice;
  min-width: 0;
}

.portal-area-rail {
  grid-area: rail;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 超宽屏 ≥1800px：流体三栏（主队列 + 公告红头 + 日程/通讯录/文件） */
@media (min-width: 1800px) {
  .portal-dashboard-grid:not(.no-notice) {
    grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr) minmax(310px, 0.85fr);
    grid-template-rows: auto;
    grid-template-areas: 'main notice rail';
  }
}

/* 小桌面 / 平板 / H5 ≤1080px：单列流畅排布 */
@media (max-width: 1080px) {
  .portal-dashboard-grid,
  .portal-dashboard-grid.no-notice {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    grid-template-areas:
      'main'
      'notice'
      'rail';
    gap: 16px;
  }

  .portal-dashboard-grid.no-notice {
    grid-template-areas:
      'main'
      'rail';
  }
}
</style>
