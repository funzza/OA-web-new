<script setup lang="ts">
/**
 * 员工考核配置（T-0037 settings 组，/performance/EmployeeConfigDetail）
 * 对照旧前端：src/views/performance/setting/EmployeeConfigDetail.vue:1-518（基准 76d3468）
 * - query staffId + curPage；返回写回 performance_employee_setting_filter（旧 :410-414）
 * - 行缓存回退：sessionStorage performance_employee_config_row_<staffId>（旧 :295-301）
 * - 状态 tag / isCycleDisabled（旧 :233-251）；contentType 联动与保存规则（旧 :265-408）
 * - 启停考核 / 周期切换 / 考核表查看编辑 / 修改考核人（旧 :427-509）
 * 状态与操作抽在 ../composables/useEmployeeConfigDetail.ts（旧 script :142-511）；
 * 等级方案保持只读展示（后端 gradeScale/options 未就绪，旧 :186/:344-345 原样）。
 */
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { useEmployeeConfigDetail } from '../composables/useEmployeeConfigDetail'

const {
  staffInfo,
  ruleForm,
  ruleSaving,
  loading,
  partialAuthority,
  showEvaluatorModal,
  contentTypeOptions,
  evaluationTypeOptions,
  carryForwardOptions,
  hasForm,
  cycleDisabled,
  statusTextValue,
  statusTagTypeValue,
  ruleChanged,
  scoreTableRule,
  gradeScaleCodeText,
  goBack,
  refreshAll,
  enableAssessment,
  disableAssessment,
  switchCycle,
  viewForm,
  editForm,
  openEvaluatorModal,
  onEvaluatorConfirm,
  saveAssessmentRule,
  onContentTypeChange
} = useEmployeeConfigDetail()
</script>

<template>
  <div class="employee-config-detail">
    <div class="detail-card toolbar-card">
      <el-button @click="goBack">返回</el-button>
      <span class="toolbar-title">员工考核配置</span>
      <el-button type="success" class="toolbar-refresh" :disabled="loading" @click="refreshAll">
        刷新
      </el-button>
    </div>

    <div v-if="staffInfo.staffName || staffInfo.orgName" class="detail-card summary-card">
      <div class="summary-main">
        <span class="summary-name">{{ staffInfo.staffName }}</span>
        <span class="summary-muted">{{ staffInfo.orgName }}</span>
        <span class="summary-muted">{{ staffInfo.stationName }}</span>
        <span class="summary-muted">{{ staffInfo.jobLevel == 1 ? '管理层' : '基层' }}</span>
      </div>
      <el-tag :type="statusTagTypeValue" size="large">{{ statusTextValue }}</el-tag>
    </div>

    <el-row :gutter="16">
      <el-col :lg="14">
        <div class="detail-card">
          <h5 class="card-title">考核状态与周期</h5>
          <div class="state-row">
            <div class="state-buttons">
              <el-button
                type="success"
                :disabled="staffInfo.disableAssessment != 1 || cycleDisabled || partialAuthority"
                @click="enableAssessment"
              >
                启用考核
              </el-button>
              <el-button
                type="warning"
                :disabled="staffInfo.disableAssessment == 1 || cycleDisabled || partialAuthority"
                @click="disableAssessment"
              >
                停用考核
              </el-button>
            </div>
            <div class="cycle-buttons">
              <span class="cycle-label">考核周期：</span>
              <el-button
                type="primary"
                :plain="staffInfo.performanceCycle != 0"
                size="small"
                :disabled="cycleDisabled || partialAuthority"
                @click="switchCycle(0)"
              >
                月度
              </el-button>
              <el-button
                type="primary"
                :plain="staffInfo.performanceCycle != 1"
                size="small"
                :disabled="cycleDisabled || partialAuthority"
                @click="switchCycle(1)"
              >
                季度
              </el-button>
            </div>
          </div>
          <div class="cell-sub">停用后该员工无需参与绩效考核；切换周期需二次确认</div>
        </div>

        <div class="detail-card">
          <h5 class="card-title">考核规则</h5>
          <template v-if="hasForm">
            <el-row :gutter="16" class="rule-row">
              <el-col :span="8">
                <label class="form-label">内容结构</label>
                <el-select
                  v-model="ruleForm.contentType"
                  :disabled="partialAuthority"
                  @change="onContentTypeChange"
                >
                  <el-option
                    v-for="item in contentTypeOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-col>
              <el-col :span="8">
                <label class="form-label">评价方式</label>
                <el-select
                  v-model="ruleForm.evaluationType"
                  :disabled="partialAuthority || scoreTableRule"
                >
                  <el-option
                    v-for="item in evaluationTypeOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-col>
              <el-col :span="8">
                <label class="form-label">上期计划续入</label>
                <el-select
                  v-model="ruleForm.carryForwardEnabled"
                  :disabled="partialAuthority || scoreTableRule"
                >
                  <el-option
                    v-for="item in carryForwardOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-col>
            </el-row>
            <div class="grade-line">
              <span>等级方案：</span>
              <span>{{ gradeScaleCodeText }}</span>
            </div>
            <div class="cell-sub">
              工作计划表可独立设置评价方式和续入策略；指标评分表固定为分数制且不续入
            </div>
            <el-button
              type="primary"
              class="rule-save-btn"
              :disabled="!ruleChanged || ruleSaving || partialAuthority"
              @click="saveAssessmentRule"
            >
              保存规则
            </el-button>
          </template>
          <div v-else class="cell-sub">未配置考核表，请先配置考核表后再设置规则</div>
        </div>
      </el-col>

      <el-col :lg="10">
        <div class="detail-card">
          <h5 class="card-title">考核表编辑</h5>
          <template v-if="hasForm">
            <div class="form-line">
              <span>状态：</span>
              <el-tag type="success" size="small">已配置</el-tag>
            </div>
            <el-button size="small" @click="viewForm">查看</el-button>
            <el-button
              type="primary"
              size="small"
              :disabled="staffInfo.disableAssessment == 1 || cycleDisabled"
              @click="editForm"
            >
              编辑
            </el-button>
          </template>
          <el-alert
            v-else
            title="未配置考核表模板，请先配置考核表后再设置考核规则"
            type="warning"
            :closable="false"
            show-icon
          />
        </div>

        <div class="detail-card">
          <h5 class="card-title">考核人配置</h5>
          <div class="form-line">
            <span>当前考核人：</span>
            <span v-if="staffInfo.evaluatorStaff">{{ staffInfo.evaluatorStaff }}</span>
            <span v-else class="cell-sub">未配置</span>
          </div>
          <el-button
            type="primary"
            size="small"
            :disabled="staffInfo.disableAssessment == 1 || cycleDisabled || partialAuthority"
            @click="openEvaluatorModal"
          >
            修改考核人
          </el-button>
        </div>
      </el-col>
    </el-row>

    <OaStaffPickerDialog
      v-model="showEvaluatorModal"
      title="选择考核人"
      @confirm="onEvaluatorConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.detail-card {
  margin-bottom: 16px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.toolbar-card {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-title {
  font-size: var(--font-size-base);
  color: var(--text);
}

.toolbar-refresh {
  margin-left: auto;
}

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.summary-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.summary-name {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.summary-muted {
  color: var(--muted);
}

.card-title {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.state-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.state-buttons,
.cycle-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cycle-label {
  font-size: var(--font-size-small);
  color: var(--text);
}

.rule-row {
  margin-bottom: 8px;
}

.form-label {
  display: block;
  margin-bottom: 4px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.grade-line {
  margin: 8px 0;
  font-size: var(--font-size-small);
  color: var(--text);
}

.form-line {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.rule-save-btn {
  margin-top: 12px;
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--muted);
}
</style>
