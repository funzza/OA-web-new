<template>
  <div class="portal-home-page">
    <!-- 公路品牌大横幅 -->
    <HomeHeroBanner />

    <!-- 四个高频流程快捷入口 -->
    <HomeQuickEntries :wait-deal-count="waitDealTotal" />

    <!-- 门户工作台主体网格 (左主栏 + 右侧栏) -->
    <div class="portal-dashboard-grid">
      <!-- 左侧主栏: 流程中心 + 行业与企业信息双列网格 -->
      <section class="portal-main-col">
        <HomeFlowCenterCard
          :active-type="flowTabType"
          :tasks="flowList"
          :loading="flowLoading"
          @switch="fetchFlowList"
          @select="handleJumpFlowDetail"
        />

        <HomeInfoGrid :groups="normalInfoGroups" />
      </section>

      <!-- 右侧侧栏: 日程 + 通知公告 + 通讯录 + 共享文件 -->
      <aside class="portal-rail-col">
        <HomeScheduleCard
          :selected-day="selectedDay"
          :schedules="scheduleList"
          :loading="scheduleLoading"
          @update:selected-day="selectedDay = $event"
          @query="fetchScheduleList"
        />

        <HomeNoticeCard :groups="noticeGroups" />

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
  normalInfoGroups,
  noticeGroups,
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

.portal-dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 20px;
  align-items: start;
}

.portal-main-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.portal-rail-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 1180px) {
  .portal-dashboard-grid {
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: 16px;
  }
}

@media (max-width: 760px) {
  .portal-dashboard-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}
</style>
