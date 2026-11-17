<script setup lang="ts">
/**
 * 部门正式结果（T-0039，/performance/department/official）
 * 对照旧 src/views/performance/v2/officialResult/OfficialResult.vue（只读参照
 * 76d3468 基准）模板 :1-171 的顶层互斥状态链：
 * !canRead → 周期发现 loading → 周期发现 error → 无可用周期 → 未选周期 → 主区；
 * 主区内再分 unknownCommand 冻结告警 / reviewRequired 告警 / 列表 loading /
 * 列表 error / 空列表 / 表格。抽屉与确认框为子组件。视图只做状态编排，
 * 业务状态全部来自 useOfficialResultPage。
 */
import { useRouter } from 'vue-router'
import { useOfficialResultPage } from '../composables/useOfficialResultPage'
import OfficialListTable from '../components/officialResult/OfficialListTable.vue'
import OfficialResultDrawer from '../components/officialResult/OfficialResultDrawer.vue'
import ExecuteConfirmDialog from '../components/officialResult/ExecuteConfirmDialog.vue'

const router = useRouter()
const page = useOfficialResultPage()

// 暴露编排对象供单元测试驱动（视图自身不消费）
defineExpose({ page })

function goBack() {
  router.go(-1)
}
</script>

<template>
  <div class="official-result-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门正式结果</h4>
        <span v-if="page.hasValidPeriod" class="page-subtitle">{{
          page.formatPeriodLabel(page.selectedPeriod)
        }}</span>
      </div>
      <div v-if="page.periodReady && page.periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          :model-value="page.selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="!!page.unknownCommand || page.officialsLoading || page.executing"
          @change="page.handlePeriodSelectChange"
        >
          <el-option
            v-for="period in page.periodDiscovery.items"
            :key="period.periodType + '|' + period.periodKey"
            :label="page.formatPeriodLabel(period)"
            :value="period.periodType + '|' + period.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <div v-if="!page.canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门正式结果的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="page.periodDiscovery.loading"
      v-loading="true"
      element-loading-text="加载周期信息..."
      class="state-block"
    ></div>

    <el-alert
      v-else-if="page.periodDiscovery.error"
      :title="page.periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="page.retryDiscovery()">重试</el-button>
    </el-alert>

    <div v-else-if="page.noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可查看的正式结果周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!page.hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <el-alert
        v-if="page.unknownCommand && !page.executeModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次更正结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次更正结果未确认，重试不会重复更正。在结果确认前，切换周期或修改内容不会另开一次更正。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="page.executing"
          @click="page.retryUnknownCommand()"
          >重试原命令</el-button
        >
      </el-alert>

      <el-alert
        v-if="page.reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          page.reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '正式结果已被更新，请重新预览后再更正'
        "
      >
        <p v-if="page.reviewRefreshInFlight" class="frozen-hint">
          正在重新读取正式结果，完成后才能继续核对。
        </p>
        <p v-else-if="page.reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          正式结果已重新读取。请重新预览并确认后再更正；这次会按新的操作处理。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :disabled="!page.reviewConfirmEnabled"
          @click="page.acknowledgeReview()"
          >我已重新核对</el-button
        >
      </el-alert>

      <div
        v-if="page.officialsLoading"
        v-loading="true"
        element-loading-text="加载正式部门结果..."
        class="state-block"
      ></div>

      <el-alert
        v-else-if="page.officialsError"
        :title="page.officialsError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="page.retryLoadOfficials()">重试</el-button>
      </el-alert>

      <div v-else-if="!page.officials || page.officials.length === 0" class="state-block">
        <el-empty description="当前周期没有已生效的正式部门结果">
          <p class="empty-hint">本页只列出当期已经生效的正式结果，不是未评定部门的工作队列。</p>
        </el-empty>
      </div>

      <OfficialListTable v-else :page="page" />
    </template>

    <OfficialResultDrawer :page="page" />
    <ExecuteConfirmDialog :page="page" />
  </div>
</template>

<style scoped lang="scss">
.official-result-page {
  padding: 20px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}
.page-subtitle {
  margin-left: 10px;
  font-size: var(--font-size-caption);
  color: var(--perf-neutral-text);
}
.period-selector {
  display: flex;
  align-items: center;
  font-size: var(--font-size-small);
  color: var(--muted);
}
.period-selector span {
  margin-right: 8px;
}
.period-select {
  width: 200px;
}
.state-block {
  padding: 40px 0;
  text-align: center;
}
.page-alert {
  margin-bottom: 15px;
}
.frozen-hint {
  margin: 5px 0 8px 0;
  font-size: var(--font-size-caption);
}
.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}
</style>
