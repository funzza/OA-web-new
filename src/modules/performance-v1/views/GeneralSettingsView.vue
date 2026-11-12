<script setup lang="ts">
/**
 * 考核总体设置（T-0037 settings 组，/performance/settings/general，别名 /performance/GeneralSettings）
 * 对照旧前端：src/views/performance/setting/GeneralSettings.vue:1-594（基准 76d3468），
 * 名义 V1 路由但实体数据层已走 Performance V2 API（src/api/performance-v1/v2-settings.ts）。
 * - 模板 :1-210：周期选择器 + 版本/来源提示 + 保存按钮 + 发现/读取四态 + 三卡片
 * - 状态与读写流程见 ../composables/useGeneralSettings.ts（旧 script :212-537）
 * - 解析/组装/校验纯函数见 ../composables/generalSettingsModel.ts（旧 generalSettingsModel.js）
 * 旧 el-switch 色值 #13ce66/#ff4949 经设计令牌 --green/--red 变量映射保留绿启用/红停用语义。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useGeneralSettings } from '../composables/useGeneralSettings'
import { formatPeriodLabel } from '../composables/generalSettingsModel'

const route = useRoute()

const {
  period,
  loading,
  saving,
  error,
  version,
  effectiveFromPeriod,
  finalEvaluatorQuery,
  form,
  finalEvaluatorPlaceholder,
  periodSelectorValue,
  showsSourceHint,
  initPeriodAndSettings,
  loadSettings,
  saveSettings,
  handlePeriodSelectorChange,
  fetchFinalEvaluatorCandidates,
  handleFinalEvaluatorSelect
} = useGeneralSettings(route)

const { periodDiscovery, hasValidPeriod, noPeriodsAvailable } = period

/** 发布后确认天数输入代理（表单类型兼容历史 '' 值，输入框只收发 number | null） */
const confirmWorkdaysModel = computed<number | null>({
  get: () => (typeof form.value.confirmWorkdays === 'number' ? form.value.confirmWorkdays : null),
  set: (value) => {
    form.value.confirmWorkdays = value
  }
})

/** 保存按钮（rejection 已在流程内 toast/confirm 处理，此处仅吞掉避免未捕获告警） */
function onSaveClick() {
  saveSettings().catch(() => {})
}

/** 读取失败重试（旧 :72 重试=loadSettings） */
function onRetryLoad() {
  loadSettings().catch(() => {})
}

function onPeriodSelectorChange(value: unknown) {
  void handlePeriodSelectorChange(value)
}

// 旧 created() :265-267
void initPeriodAndSettings()
</script>

<template>
  <div class="general-settings">
    <div class="settings-toolbar">
      <div class="toolbar-period">
        <span class="period-label">配置周期</span>
        <el-select
          :model-value="periodSelectorValue"
          :disabled="periodDiscovery.loading || saving"
          placeholder="请选择要配置的考核周期"
          class="period-select"
          @change="onPeriodSelectorChange"
        >
          <el-option
            v-for="item in periodDiscovery.items"
            :key="item.periodType + '|' + item.periodKey"
            :label="formatPeriodLabel(item)"
            :value="item.periodType + '|' + item.periodKey"
          />
        </el-select>
      </div>
      <div class="toolbar-hints">
        <span v-if="!loading && !error && hasValidPeriod && version === 0" class="period-hint">
          该周期尚未保存过配置，保存后将创建该周期的配置
        </span>
        <span v-if="showsSourceHint" class="period-hint source-hint">
          已读取到 {{ formatPeriodLabel(effectiveFromPeriod) }}
          的既有配置作为默认值；本次保存将应用到所选目标周期
        </span>
      </div>
      <el-button
        type="primary"
        class="save-btn"
        :disabled="loading || saving || !!error || !hasValidPeriod"
        @click="onSaveClick"
      >
        保存
      </el-button>
    </div>

    <div
      v-if="periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载可配置周期..."
    />

    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="initPeriodAndSettings">重试</el-button>
    </el-alert>

    <el-empty
      v-else-if="noPeriodsAvailable"
      description="服务器未提供可配置的考核周期，请联系管理员"
    />

    <el-empty v-else-if="!hasValidPeriod" description="请选择要配置的考核周期" />

    <div
      v-else-if="loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载总体配置..."
    />

    <el-alert
      v-else-if="error"
      :title="error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="onRetryLoad">重试</el-button>
    </el-alert>

    <template v-else>
      <section class="settings-card">
        <h5 class="card-title">考核范围与显示</h5>
        <el-row :gutter="20">
          <el-col :md="8">
            <div class="form-group">
              <label class="form-label">员工考核</label>
              <el-switch v-model="form.employeeEnabled" class="state-switch" />
            </div>
          </el-col>
          <el-col :md="8">
            <div class="form-group">
              <label class="form-label">部门考核</label>
              <el-switch v-model="form.departmentEnabled" class="state-switch" />
            </div>
          </el-col>
          <el-col :md="8">
            <div class="form-group">
              <label class="form-label">系数与综合参考值显示小数位</label>
              <el-select
                v-model="form.displayScale"
                clearable
                :value-on-clear="null"
                placeholder="请选择"
              >
                <el-option :key="2" label="2 位小数" :value="2" />
                <el-option :key="4" label="4 位小数" :value="4" />
              </el-select>
              <div class="cell-sub">
                仅用于展示：控制系数与综合参考值显示的小数位数；不改变得分计算、总分精度、等级与区间匹配，也不改变保存的原始值。
              </div>
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :md="8">
            <div class="form-group">
              <label class="form-label">站内通知</label>
              <el-switch v-model="form.inSiteRequired" disabled />
              <span class="switch-hint">站内通知不可关闭</span>
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :md="20">
            <div class="form-group">
              <label class="form-label">结果发布外部通知</label>
              <el-radio-group v-model="form.resultPublicationChannel">
                <el-radio value="OFF">关闭</el-radio>
                <el-radio value="WECHAT_TEMPLATE">微信公众号模板消息</el-radio>
                <el-radio value="WECOM_APP">企业微信自建应用消息</el-radio>
              </el-radio-group>
              <div class="cell-sub">
                绩效考核结果发布后，通过所选外部渠道向该员工发送其公布的加权总分与考核人姓名；站内通知始终发送，不受此选择影响。企业微信自建应用需先由管理员完成应用创建与配置，仅选择该选项不代表通知已可送达。
              </div>
            </div>
          </el-col>
        </el-row>
      </section>

      <section class="settings-card">
        <h5 class="card-title">考核截止日期</h5>
        <el-row :gutter="20">
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">员工工作内容及进度汇报截止</label>
              <span class="n-prefix">办理月第</span>
              <el-input-number
                v-model="form.selfReportN"
                :min="1"
                :controls="false"
                class="n-input"
              />
              <span class="n-suffix">个工作日</span>
            </div>
          </el-col>
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">报送截止</label>
              <span class="n-prefix">办理月第</span>
              <el-input-number
                v-model="form.evaluatorDeadlineN"
                :min="1"
                :controls="false"
                class="n-input"
              />
              <span class="n-suffix">个工作日</span>
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">部门互评截止</label>
              <span class="n-prefix">办理月第</span>
              <el-input-number
                v-model="form.mutualDeadlineN"
                :min="1"
                :controls="false"
                class="n-input"
              />
              <span class="n-suffix">个工作日</span>
            </div>
          </el-col>
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">部门最终评定截止</label>
              <span class="n-prefix">办理月第</span>
              <el-input-number
                v-model="form.finalDeadlineN"
                :min="1"
                :controls="false"
                class="n-input"
              />
              <span class="n-suffix">个工作日</span>
            </div>
          </el-col>
        </el-row>
      </section>

      <section class="settings-card">
        <h5 class="card-title">结果确认与部门考核人</h5>
        <el-row :gutter="20">
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">发布后确认天数</label>
              <el-input-number
                v-model="confirmWorkdaysModel"
                :min="1"
                :controls="false"
                class="n-input"
              />
              <span class="n-suffix">个工作日</span>
              <div class="cell-sub">
                延期确认功能预留：本期无需填写，留空即可；已配置的历史值会保留。
              </div>
            </div>
          </el-col>
          <el-col :md="12">
            <div class="form-group">
              <label class="form-label">部门考核人</label>
              <el-autocomplete
                v-model="finalEvaluatorQuery"
                class="evaluator-input"
                :fetch-suggestions="fetchFinalEvaluatorCandidates"
                :placeholder="finalEvaluatorPlaceholder"
                value-key="staffName"
                :disabled="saving"
                @select="handleFinalEvaluatorSelect"
              >
                <template #default="{ item }">
                  <span>{{ item.staffName }}</span>
                  <span class="cell-sub">（{{ item.staffId }}）</span>
                </template>
              </el-autocomplete>
            </div>
          </el-col>
        </el-row>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.settings-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.period-label {
  margin-right: 8px;
  font-size: var(--font-size-small);
  color: var(--perf-neutral-text);
}

.period-select {
  width: 220px;
}

.toolbar-hints {
  flex: 1;
  min-width: 0;
}

.period-hint {
  margin-right: 12px;
  font-size: var(--font-size-small);
  color: var(--perf-neutral-text);
}

.source-hint {
  color: var(--perf-warning-hint);
}

.save-btn {
  min-width: 150px;
}

.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.settings-card {
  margin-bottom: 20px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.card-title {
  margin: 0 0 16px;
  font-size: var(--font-size-base);
  color: var(--text);
}

.form-group {
  margin-bottom: 16px;
}

.form-label {
  display: block;
  margin-bottom: 8px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.state-switch {
  --el-switch-on-color: var(--green);
  --el-switch-off-color: var(--red);
}

.n-prefix {
  margin-right: 8px;
}

.n-suffix,
.switch-hint {
  margin-left: 8px;
}

.n-input {
  width: 140px;
}

.evaluator-input {
  width: 100%;
}

.cell-sub,
.switch-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.cell-sub {
  margin-top: 4px;
}
</style>
