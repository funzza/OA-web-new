<script setup lang="ts">
/**
 * 流程应用主视图（/flow/apply）
 * 对照旧前端：src/views/flow/manage/apply/Index.vue:1-159
 * - 左侧流程列表（旧 FlowGrid.vue：流程名称查询 + 流程分类筛选 + 点击选中流程）
 * - 右侧三页签：流程模板配置 / 调度规则配置 / 规则组配置
 *   （tabIndex 0/1/2 ↔ configType 1/2/3，对齐旧 Index.vue:94-108 watch 联动）
 * - 右上“配置说明”按钮（旧 ConfigHelp.vue 三段说明文字）
 * - 选中流程模板应用后“查看流程图”按钮（弹窗内 WfDiagramPreview 只读查看）
 */
import { reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import ProcAppPanel from '../components/ProcAppPanel.vue'
import ProcScheduPanel from '../components/ProcScheduPanel.vue'
import RuleGroupWorkspace from '../components/RuleGroupWorkspace.vue'
import WfDiagramPreview from '../components/WfDiagramPreview.vue'
import {
  listFlowCateApi,
  listWfInfoApi,
  type WfCateItem,
  type WfInfoItem
} from '@/api/flow/engineManage'
import type { ProcAppItem } from '@/api/flow/engineManage'

// ===================== 左侧流程列表（旧 FlowGrid.vue） =====================

/** 流程列表查询条件（旧 FlowGrid.vue:124-132 paramData：wfName/wfCateId/entId/state/deleteMark） */
const flowQuery = reactive({
  wfName: '',
  // LI-080 修复③：空选项绑定 null，严禁字符串 'null'
  wfCateId: null as number | string | null
})
const cateOptions = ref<WfCateItem[]>([])
const flowList = ref<WfInfoItem[]>([])
const flowLoading = ref(false)
const selectedFlow = ref<WfInfoItem | null>(null)

/**
 * 加载流程列表（旧 FlowGrid.vue:228-247 loadData）
 * 旧版走 /wf/page 分页；共享基座仅提供 /wf/list（后端支持 wfName/wfCateId/state/deleteMark
 * 同款过滤、全量返回），与已合入的 flow-center 一致。
 */
async function loadFlowData() {
  flowLoading.value = true
  try {
    const res = await listWfInfoApi({
      wfName: flowQuery.wfName,
      wfCateId: flowQuery.wfCateId ?? undefined,
      entId: '',
      state: 1,
      deleteMark: 0
    })
    flowList.value = Array.isArray(res) ? res : []
  } finally {
    flowLoading.value = false
  }
}

/** 加载流程分类下拉（旧 FlowGrid.vue:214-216 getCateLists） */
async function loadCateOptions() {
  try {
    const res = await listFlowCateApi()
    cateOptions.value = Array.isArray(res) ? res : []
  } catch {
    cateOptions.value = []
  }
}

// 旧 FlowGrid.vue:209-216 created：进入页面即加载流程列表与流程分类
loadFlowData()
loadCateOptions()

/** 查询（旧 FlowGrid.vue:252-256 searchData） */
function handleFlowSearch() {
  loadFlowData()
}

/** 重置（旧 FlowGrid.vue:257-261 reloadData） */
function handleFlowReset() {
  flowQuery.wfName = ''
  flowQuery.wfCateId = null
  loadFlowData()
}

// ===================== 页签与选中态（旧 Index.vue） =====================

type ApplyTabName = '0' | '1' | '2'

/** 页签索引（旧 Index.vue:89 tabIndex；统一字符串与 el-tab-pane name 严格对齐） */
const tabIndex = ref<ApplyTabName>('0')
/** 配置类型：1 模板关联 / 2 调度规则 / 3 规则组（旧 Index.vue:87 configType） */
const configType = ref(1)
/** 当前选中的流程模板应用（调度规则与规则组页签数据源，旧 Index.vue:91 selectedProcApp） */
const selectedProcApp = ref<ProcAppItem | null>(null)

// 旧 Index.vue:94-108 watch tabIndex：页签切换时同步配置类型
watch(tabIndex, (val) => {
  const normalized = String(val)
  if (normalized === '0' || normalized === '1' || normalized === '2') {
    if (val !== normalized) {
      tabIndex.value = normalized
    }
    configType.value = Number(normalized) + 1
  }
})

/** 选中流程（旧 Index.vue:135-139 doConfigMod：SAVEV_SELECTED_FLOW，并清空已选应用） */
function handleFlowRowClick(row: unknown) {
  selectedFlow.value = row as WfInfoItem
  selectedProcApp.value = null
}

/** 调度规则配置（旧 Index.vue:142-148 doConfigSchedu：切页签并记录选中应用） */
function handleConfigSchedu(row: ProcAppItem) {
  selectedProcApp.value = row
  tabIndex.value = '1'
  configType.value = 2
}

/** 规则组配置（旧 Index.vue:150-156 doConfigRuleGroup） */
function handleConfigRuleGroup(row: ProcAppItem) {
  selectedProcApp.value = row
  tabIndex.value = '2'
  configType.value = 3
}

/** 配置说明弹窗（旧 ConfigHelp.vue） */
const helpVisible = ref(false)
/** 查看流程图弹窗（选中流程模板应用后展示） */
const diagramVisible = ref(false)
</script>

<template>
  <div class="flow-apply-view">
    <!-- 左侧：流程列表（旧 FlowGrid.vue） -->
    <div class="flow-list-panel">
      <OaSearchBar
        search-text="查询"
        reset-text="重置"
        @search="handleFlowSearch"
        @reset="handleFlowReset"
      >
        <el-form-item label="流程名称：">
          <el-input
            v-model="flowQuery.wfName"
            placeholder="请输入.."
            clearable
            class="query-input"
            @keyup.enter="handleFlowSearch"
          />
        </el-form-item>
        <el-form-item label="流程分类：">
          <!-- LI-080 修复③：空选项为空串，严禁字符串 'null'（旧 FlowGrid.vue:22 污染查询参数） -->
          <el-select
            v-model="flowQuery.wfCateId"
            placeholder="请选择..."
            clearable
            class="query-select"
          >
            <el-option value="" label="请选择..." />
            <el-option
              v-for="item in cateOptions"
              :key="String(item.wfCateId)"
              :label="item.cateName"
              :value="item.wfCateId ?? ''"
            />
          </el-select>
        </el-form-item>
      </OaSearchBar>

      <OaTable
        :list="flowList"
        :loading="flowLoading"
        :show-pagination="false"
        :max-height="640"
        row-key="wfId"
        @row-click="handleFlowRowClick"
      >
        <el-table-column label="选择" width="56" align="center">
          <template #default="{ row }">
            <el-radio
              :model-value="Boolean(selectedFlow && selectedFlow.wfId === row.wfId)"
              :value="true"
            />
          </template>
        </el-table-column>
        <el-table-column prop="wfName" label="流程名称" min-width="110" />
        <el-table-column prop="wfCateName" label="流程类型" min-width="105" />
        <el-table-column label="状态" min-width="76">
          <template #default="{ row }">
            <span v-if="row.state !== '' && row.state != null && Number(row.state) === 1">
              已启用
            </span>
            <span v-else-if="row.state !== '' && row.state != null && Number(row.state) === 0">
              未启用
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </OaTable>
    </div>

    <!-- 右侧：流程应用配置（旧 Index.vue b-card + b-tabs） -->
    <div class="flow-config-panel">
      <div class="config-header">
        <h3 class="config-title">流程应用配置</h3>
        <div class="config-actions">
          <el-button v-if="selectedProcApp" type="primary" @click="diagramVisible = true">
            查看流程图
          </el-button>
          <el-button @click="helpVisible = true">配置说明</el-button>
        </div>
      </div>

      <el-tabs v-model="tabIndex" class="config-tabs">
        <el-tab-pane label="流程模板配置" name="0">
          <ProcAppPanel
            :selected-flow="selectedFlow"
            @config-schedu="handleConfigSchedu"
            @config-rulegroup="handleConfigRuleGroup"
          />
        </el-tab-pane>

        <el-tab-pane label="调度规则配置" name="1">
          <div v-if="configType === 2 && !selectedProcApp" class="pane-empty-tip">
            请先在“流程模板配置”页签中点击“调度规则”选择流程模板应用
          </div>
          <ProcScheduPanel :selected-flow="selectedFlow" :selected-proc-app="selectedProcApp" />
        </el-tab-pane>

        <el-tab-pane label="规则组配置" name="2">
          <RuleGroupWorkspace
            embedded
            :wf-id="selectedFlow ? selectedFlow.wfId : null"
            :flow-group-id="selectedProcApp ? selectedProcApp.flowGroupId : null"
            :flow-group-name="selectedProcApp ? selectedProcApp.flowGroupName : ''"
            :target-org-id="selectedProcApp ? selectedProcApp.orgId : null"
          />
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 配置说明（旧 ConfigHelp.vue 三段说明文字） -->
    <!-- DEFECT-04（T-0058）：纯展示弹窗需自行处理 @confirm 关闭。公共层 OaDialog
         的 onConfirm 只派发 confirm 事件（91 处表单弹窗依赖该校验/保存成功后手动关窗），
         严禁改为自动关窗；此处补绑 @confirm 让「我知道了」关闭弹窗。 -->
    <OaDialog
      v-model="helpVisible"
      title="配置说明"
      width="640px"
      :show-cancel="false"
      confirm-text="我知道了"
      @confirm="helpVisible = false"
    >
      <div class="help-section">
        <h4 class="help-title">关联模板</h4>
        <p class="help-line">
          <span class="help-badge">目的:</span>
          为流程提供模板关联，并根据该模板产生业务流程实例。
        </p>
        <p class="help-line">
          <span class="help-badge">要求:</span>
          一个流程理论上无限制关联模板，但同时只能启用一个有效的模板。
        </p>
      </div>
      <div class="help-section">
        <h4 class="help-title">路由方式</h4>
        <p class="help-line">
          <span class="help-badge">默认</span>
          不指定处理机构，流程按系统默认逻辑流转。
        </p>
        <p class="help-line">
          <span class="help-badge">机构</span>
          指定一个真实部门作为处理机构，流程分发到该部门。
        </p>
        <p class="help-line">
          <span class="help-badge">规则组</span>
          通过规则组配置处理人员，系统自动绑定虚拟部门。选择规则组后不可再选机构，二者互斥。
        </p>
      </div>
      <div class="help-section">
        <h4 class="help-title">调度规则</h4>
        <p class="help-line">
          <span class="help-badge">目的:</span>
          为流程流转提供规则配置，流程实例根据该规则分发任务，调度处理。
        </p>
        <p class="help-line">
          <span class="help-badge">要求:</span>
          选择流程环节配置，根据需求配置调度规则，流程所有环节必须配置完整。
        </p>
      </div>
    </OaDialog>

    <!-- 查看流程图（任务卡要求的新入口：选中流程模板应用后查看） -->
    <!-- DEFECT-04（T-0058）：同上，纯展示弹窗补绑 @confirm 关闭（「关闭」按钮） -->
    <OaDialog
      v-model="diagramVisible"
      title="查看流程图"
      width="860px"
      :show-cancel="false"
      confirm-text="关闭"
      @confirm="diagramVisible = false"
    >
      <WfDiagramPreview
        :wf-id="selectedProcApp ? selectedProcApp.wfId : null"
        :wf-name="selectedProcApp ? selectedProcApp.wfName : ''"
      />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.flow-apply-view {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.flow-list-panel {
  width: 430px;
  flex-shrink: 0;
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.flow-config-panel {
  flex: 1;
  min-width: 0;
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.config-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.config-title {
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.config-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pane-empty-tip {
  margin-bottom: 10px;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.query-input {
  width: 160px;
}

.query-select {
  width: 150px;
}

.help-section {
  margin-bottom: 16px;

  &:last-child {
    margin-bottom: 0;
  }
}

.help-title {
  margin: 0 0 8px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  text-align: center;
}

.help-line {
  margin: 0 0 6px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.help-badge {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  font-size: var(--font-size-mini);
  color: var(--blue);
  background-color: var(--blue-pale);
  border-radius: var(--radius-button);
}
</style>
