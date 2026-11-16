<script setup lang="ts">
/**
 * 抽屉主体内容（T-0039）
 * 对照旧 OfficialResult.vue:186-236：详情头卡（orgName + 状态 tag + 版本行）、
 * 「当前正式结果」五行摘要卡、「互评依据参考」卡（纯展示参考：missingSources
 * 走 warning alert 逐条渲染，submittedCards 表格列=评价部门/评价人/等级/意见；
 * 不计算平均分或推荐等级），以及版本化更正面板子组件。
 */
import type { OfficialResultPage } from '../../composables/useOfficialResultPage'
import OfficialCorrectionPanel from './OfficialCorrectionPanel.vue'

defineProps<{ page: OfficialResultPage }>()
</script>

<template>
  <div v-if="page.openItem" class="drawer-content">
    <div class="detail-header-card">
      <div class="header-main-row">
        <h5 class="target-name">{{ page.openItem.orgName }}</h5>
        <el-tag size="small" type="success">{{ page.openItem.status || 'EFFECTIVE' }}</el-tag>
      </div>
      <div class="header-meta-row">
        <span class="meta-item">deptResultVersion: {{ page.openItem.deptResultVersion }}</span>
        <span v-if="page.openItem.versionNo != null" class="meta-item ml-15"
          >versionNo: {{ page.openItem.versionNo }}</span
        >
      </div>
    </div>

    <div class="section-card">
      <div class="section-card-title">当前正式结果</div>
      <div class="summary-row">
        <span class="label">等级：</span
        ><span class="val">{{ page.openItem.levelName || page.openItem.levelCode || '-' }}</span>
      </div>
      <div class="summary-row">
        <span class="label">系数：</span
        ><span class="val">{{ page.openItem.rawCoefficient || '-' }}</span>
      </div>
      <div class="summary-row">
        <span class="label">类别：</span
        ><span class="val">{{ page.openItem.category || '-' }}</span>
      </div>
      <div class="summary-row">
        <span class="label">连续月：</span
        ><span class="val">{{
          page.openItem.streakCount != null ? page.openItem.streakCount : '-'
        }}</span>
      </div>
      <div class="summary-row">
        <span class="label">评语：</span><span class="val">{{ page.openItem.comment || '-' }}</span>
      </div>
    </div>

    <div class="section-card mt-15">
      <div class="section-card-title">
        <span>互评依据参考</span>
        <span class="text-muted sub-hint"
          >（具名互评卡片仅作为更正参考，系统不计算平均分或推荐等级）</span
        >
      </div>
      <div
        v-if="
          !page.openItem.mutualEvidence ||
          (!page.openItem.mutualEvidence.submittedCards.length &&
            !page.openItem.mutualEvidence.missingSources.length)
        "
        class="text-muted p-10"
      >
        暂无互评依据记录
      </div>
      <template v-else>
        <div
          v-if="
            page.openItem.mutualEvidence.missingSources &&
            page.openItem.mutualEvidence.missingSources.length
          "
          class="mb-10"
        >
          <el-alert type="warning" :closable="false" show-icon title="存在未提交互评的部门来源">
            <div
              v-for="(ms, idx) in page.openItem.mutualEvidence.missingSources"
              :key="idx"
              class="missing-source-item"
            >
              {{ ms.evaluatingOrgName || '部门 ' + ms.evaluatingOrgId }}
              {{ ms.evaluatorName ? '(' + ms.evaluatorName + ')' : '' }} -
              {{ ms.reason || '未报送' }}
            </div>
          </el-alert>
        </div>
        <el-table
          v-if="
            page.openItem.mutualEvidence.submittedCards &&
            page.openItem.mutualEvidence.submittedCards.length
          "
          :data="page.openItem.mutualEvidence.submittedCards"
          size="small"
          border
          style="width: 100%"
        >
          <el-table-column prop="evaluatingOrgName" label="评价部门" width="140"></el-table-column>
          <el-table-column prop="evaluatorName" label="评价人" width="110"></el-table-column>
          <el-table-column prop="levelCode" label="等级" width="90"></el-table-column>
          <el-table-column prop="comment" label="意见" min-width="160"></el-table-column>
        </el-table>
      </template>
    </div>

    <div class="mt-15">
      <OfficialCorrectionPanel :page="page" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.drawer-content {
  padding: 20px;
}
.detail-header-card {
  background: var(--bg);
  padding: 15px;
  border-radius: var(--radius-card);
  margin-bottom: 15px;
}
.header-main-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.target-name {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}
.header-meta-row {
  margin-top: 8px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
}
.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}
.sub-hint {
  font-size: var(--font-size-mini);
  font-weight: normal;
}
.text-muted {
  color: var(--perf-neutral-text);
}
.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}
.summary-row .label {
  color: var(--muted);
  width: 150px;
  display: inline-block;
}
.summary-row .val {
  color: var(--text);
}
.missing-source-item {
  font-size: var(--font-size-mini);
  margin-top: 3px;
}
.ml-15 {
  margin-left: 15px;
}
.mt-15 {
  margin-top: 15px;
}
.mb-10 {
  margin-bottom: 10px;
}
.p-10 {
  padding: 10px;
}
</style>
