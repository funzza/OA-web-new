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

    <!-- 黄金双栏工作台（≥1081px 双栏 / ≤1080px 单列） -->
    <div class="portal-dashboard-grid">
      <!-- 左主栏：首屏流程中心 + 2×2 对称资讯四宫格（公告与红头文件 + 常规核心资讯） -->
      <section class="portal-area-main">
        <HomeFlowCenterCard
          :active-type="flowTabType"
          :tasks="flowList"
          :loading="flowLoading"
          :wait-deal-total="waitDealTotal"
          @switch="fetchFlowList"
          @select="handleJumpFlowDetail"
        />

        <HomeInfoGrid :groups="normalInfoGroups" :has-lead="noticeGroups.length > 0">
          <template v-if="noticeGroups.length > 0" #lead>
            <HomeNoticeCard :groups="noticeGroups" />
          </template>
        </HomeInfoGrid>
      </section>

      <!-- 右工具栏：7 日日程时间轴 + 通讯录速查 -->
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
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { usePortalHome } from '../composables/usePortalHome'
import HomeContactCard from '../components/HomeContactCard.vue'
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

/* 全桌面统一黄金双栏（≥1081px：左主栏 1.7fr + 右工具栏 minmax(340px, 0.95fr)） */
.portal-dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(340px, 0.95fr);
  gap: 16px;
  align-items: start;
}

.portal-area-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.portal-area-rail {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 小桌面 / 平板 / H5 ≤1080px：单列流畅排布 */
@media (max-width: 1080px) {
  .portal-dashboard-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
</style>
