<script setup lang="ts">
/**
 * 部门考核设置（T-0037 settings 组，/performance/DepartmentSetting）
 * 对照旧前端：src/views/performance/setting/DepartmentSetting.vue:1-417（基准 76d3468）
 * - 状态条幅（旧 :5-19）与启用守卫 3 秒倒计时（旧 :110-113/:224-231）
 * - 关系表：评审部门数量/评审部门列表两列的禁用判定与删除（旧 :25-46/:361-372）
 * - 三组启停（考核打分/自评/互评）：confirm + setDept*StateByOrg + toast + 重查（旧 :280-359）
 * - 添加评审部门弹窗：getOptionalList 多选 → setMutualEvaluationRelation 全量保存（旧 :374-403）
 * 旧可观察缺陷按原样保留：互评启用确认文案残缺（:336）、删除评审部门点击即删无确认无回滚
 * （:361-372）；添加评审部门弹窗已在取消/关闭/重开时全量清空选择态并做候选请求序号守卫。
 */
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import {
  getSettingsExtend,
  getOptionalList,
  relationPageList,
  removeRelation,
  setDeptMutualEvaluationStateByOrg,
  setDeptPerformanceStateByOrg,
  setDeptSelfEvaluationStateByOrg,
  setMutualEvaluationRelation,
  type DepartmentRelationItem,
  type EvaluatingOrgRelationTag
} from '@/api/performance-v1'
import { useCountdownGuard } from '../composables/useCountdownGuard'
import {
  DEPARTMENT_SETTING_PARAMS_DEFAULTS,
  deptStateConfirmText,
  deptStateToastText,
  deptStateValue,
  evaluatingCountDisplay,
  evaluatingOrgListState,
  removeEvaluatingOrgLocally,
  type DeptStateKind
} from '../composables/settingListPure'

const params = reactive<{ pageNo: number; pageSize: number }>({
  ...DEPARTMENT_SETTING_PARAMS_DEFAULTS
})

const relationList = ref<DepartmentRelationItem[]>([])
const loading = ref(false)

/** 分页信息（旧 :174 formPage，取自 relationPageList 响应） */
const formPage = reactive<{
  total: number
  pageSize: number
  pages: number
  pageNum: number | undefined
}>({
  total: 0,
  pageSize: DEPARTMENT_SETTING_PARAMS_DEFAULTS.pageSize,
  pages: 0,
  pageNum: undefined
})

/** 全局启用开关（旧 :191-193 data 默认 true，加载后覆盖） */
const enableDepartmentPerformance = ref(true)
const enableDepartmentSelfEvaluation = ref(true)
const enableDepartmentMutualEvaluation = ref(true)
const showDepartmentPerformanceSettings = ref(true)

const { countdown, startCountdown } = useCountdownGuard('请先到考核总体设置中启用部门绩效考核')

/** 添加评审部门弹窗状态（旧 :186-189） */
const isAddEvaluatingOrg = ref(false)
/** 候选视图模型（旧取值来源 evaluatedOrgId/evaluatedOrgName，:97-100） */
const evaluatingOrgOptionalList = ref<Array<{ id: string | number; name: string }>>([])
const evaluatingOrgSelectedList = ref<Array<string | number>>([])
const evaluatedOrgIdSelected = ref<string | number>('')
const relationSaving = ref(false)

/** 读取全局启用开关（旧 :234-239 getPerformanceSettings） */
async function getPerformanceSettings() {
  const data = await getSettingsExtend()
  enableDepartmentPerformance.value = Boolean(data?.enableDepartmentPerformance)
  enableDepartmentSelfEvaluation.value = Boolean(data?.enableDepartmentSelfEvaluation)
  enableDepartmentMutualEvaluation.value = Boolean(data?.enableDepartmentMutualEvaluation)
}

/** 关系列表查询（旧 :258-267 getRelationList） */
async function getRelationList() {
  loading.value = true
  try {
    const page = await relationPageList({ ...params })
    relationList.value = page?.list || []
    formPage.total = page?.total ?? 0
    formPage.pageSize = page?.pageSize ?? DEPARTMENT_SETTING_PARAMS_DEFAULTS.pageSize
    formPage.pages = page?.pages ?? 0
    formPage.pageNum = page?.pageNum
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    loading.value = false
  }
}

/** 翻页 / 跳页（旧 :269-278 getCurPage / goToCurPage） */
function handlePaginationChange(payload: { pageNo: number; pageSize: number }) {
  params.pageNo = payload.pageNo
  void getRelationList()
}

const DEPT_STATE_API = {
  performance: setDeptPerformanceStateByOrg,
  selfEvaluation: setDeptSelfEvaluationStateByOrg,
  mutualEvaluation: setDeptMutualEvaluationStateByOrg
} as const

/**
 * 三组启停（旧 :280-359 enable/disableXxx + setXxxState）：
 * confirm 二次确认 → POST setDept*StateByOrg {orgId, state} → toast → 重查。
 * 互评启用确认文案残缺「需要参与部门」为旧原文原样保留。
 */
async function toggleDeptState(kind: DeptStateKind, enable: boolean, item: DepartmentRelationItem) {
  const orgName = item.evaluatedOrgName
  try {
    await ElMessageBox.confirm(deptStateConfirmText(kind, enable, orgName), '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  const request = { orgId: item.evaluatedOrgId ?? '', state: deptStateValue(enable) }
  try {
    await DEPT_STATE_API[kind](request)
    ElMessage.success(deptStateToastText(kind, enable, orgName))
    void getRelationList()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/**
 * 删除评审部门（旧 :361-372 removeEvaluatingOrgFromList）：
 * 先本地 splice + evaluatingCount--，再 POST removeRelation——无确认、无整表回查、
 * 无失败回滚，「点击即删」交互缺陷按旧可观察行为保留。
 */
function removeEvaluatingOrgFromList(
  evaluatingOrg: EvaluatingOrgRelationTag,
  item: DepartmentRelationItem,
  index: number
) {
  if (Array.isArray(item.evaluatingOrgList)) {
    const row = {
      evaluatingOrgList: item.evaluatingOrgList,
      evaluatingCount: item.evaluatingCount
    }
    if (removeEvaluatingOrgLocally(row, index)) {
      item.evaluatingCount = Number(row.evaluatingCount)
    }
  }
  // 旧无条件发起、不 await、不回查（:368-371）
  void removeRelation({ relationId: evaluatingOrg.relationId ?? '' })
}

let optionalFetchSeq = 0

/** 重置添加评审部门弹窗状态并作废未完成的候选请求 */
function resetAddEvaluatingDialogState() {
  optionalFetchSeq += 1
  evaluatingOrgSelectedList.value = []
  evaluatingOrgOptionalList.value = []
  evaluatedOrgIdSelected.value = ''
}

/**
 * 打开添加评审部门弹窗并拉候选（旧 :374-386 onAddEvaluatingOrg）：
 * 打开前全量重置已选与候选列表，并以单调序号守卫防切部门后迟到响应覆盖。
 */
function onAddEvaluatingOrg(evaluatedOrgId?: string | number) {
  const seq = ++optionalFetchSeq
  evaluatingOrgSelectedList.value = []
  evaluatingOrgOptionalList.value = []
  evaluatedOrgIdSelected.value = evaluatedOrgId ?? ''
  getOptionalList({ evaluatedOrgId: evaluatedOrgIdSelected.value })
    .then((list) => {
      if (seq !== optionalFetchSeq) return
      evaluatingOrgOptionalList.value = (list || []).map((org) => ({
        id: (org.evaluatedOrgId ?? '') as string | number,
        name: String(org.evaluatedOrgName ?? '')
      }))
    })
    .catch(() => {
      // 错误提示由 http 统一拦截器弹出
    })
  isAddEvaluatingOrg.value = true
}

/**
 * 弹窗确定：全量保存所选评审部门（旧 :388-403 onAddEvaluatingOk）。
 * 成功后全量重置弹窗状态、toast、重查列表；取消与弹窗关闭统一清空状态。
 */
async function onAddEvaluatingOk() {
  const request = {
    evaluatedOrgId: evaluatedOrgIdSelected.value,
    evaluatingOrgIdList: evaluatingOrgSelectedList.value
  }
  relationSaving.value = true
  try {
    await setMutualEvaluationRelation(request)
    resetAddEvaluatingDialogState()
    ElMessage.success('评审部门保存成功')
    isAddEvaluatingOrg.value = false
    void getRelationList()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    relationSaving.value = false
  }
}

const onAddDialogClose = resetAddEvaluatingDialogState

function onAddCancel() {
  isAddEvaluatingOrg.value = false
  resetAddEvaluatingDialogState()
}

/** 初始化（旧 :224-232 init） */
async function init() {
  try {
    await getPerformanceSettings()
  } catch {
    // 设置读取失败：错误由拦截器提示，页面保持初始态（旧 init 在此中断）
    return
  }
  if (!enableDepartmentPerformance.value) {
    showDepartmentPerformanceSettings.value = false
    startCountdown()
    return
  }
  void getRelationList()
}

void init()
</script>

<template>
  <div v-if="showDepartmentPerformanceSettings" class="department-setting-view">
    <div class="setting-card">
      <div class="status-line">
        <span>部门工作自评：</span>
        <span v-if="enableDepartmentSelfEvaluation" class="status-enabled">已启用</span>
        <span v-else class="status-disabled">已禁用</span>
      </div>
      <div class="status-line">
        <span>部门工作互评：</span>
        <span v-if="enableDepartmentMutualEvaluation" class="status-enabled">已启用</span>
        <span v-else class="status-disabled">已禁用</span>
      </div>
    </div>

    <OaTable
      :list="relationList"
      :total="formPage.total"
      :loading="loading"
      :page-no="formPage.pageNum ?? params.pageNo"
      :page-size="formPage.pageSize"
      :page-sizes="[formPage.pageSize]"
      empty-text="没有数据"
      row-key="evaluatedOrgId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="evaluatedOrgName" label="被考核部门" min-width="140" />
      <el-table-column prop="headName" label="部门负责人" min-width="110" />
      <el-table-column prop="employeeNumber" label="部门人数" min-width="90" align="center" />
      <el-table-column label="评审部门数量" min-width="110" align="center">
        <template #default="{ row }">
          <span>{{ evaluatingCountDisplay(row, enableDepartmentMutualEvaluation) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="评审部门列表" min-width="260">
        <template #default="{ row }">
          <span v-if="evaluatingOrgListState(row, enableDepartmentMutualEvaluation) === 'disabled'">
            已禁用
          </span>
          <template
            v-else-if="evaluatingOrgListState(row, enableDepartmentMutualEvaluation) === 'list'"
          >
            <span
              v-for="(orgItem, orgIndex) in row.evaluatingOrgList"
              :key="orgItem.orgId ?? orgIndex"
              class="evaluating-org-item"
            >
              {{ orgItem.orgName }}
              <el-button
                type="danger"
                size="small"
                class="remove-org-btn"
                @click.stop.prevent="removeEvaluatingOrgFromList(orgItem, row, orgIndex)"
              >
                x
              </el-button>
            </span>
          </template>
          <span v-else>/</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="300" fixed="right">
        <template #default="{ row }">
          <div class="op-groups">
            <div v-if="row.disablePerformance !== 1" class="op-group">
              <el-button
                v-if="row.disableSelfEvaluation == 1"
                type="success"
                size="small"
                :disabled="!enableDepartmentSelfEvaluation"
                @click="toggleDeptState('selfEvaluation', true, row)"
              >
                启用自评
              </el-button>
              <el-button
                v-else
                type="warning"
                size="small"
                :disabled="!enableDepartmentSelfEvaluation"
                @click="toggleDeptState('selfEvaluation', false, row)"
              >
                禁用自评
              </el-button>
            </div>
            <div v-if="row.disablePerformance !== 1" class="op-group">
              <el-button
                v-if="row.disableMutualEvaluation == 1"
                type="primary"
                size="small"
                :disabled="!enableDepartmentMutualEvaluation"
                @click="toggleDeptState('mutualEvaluation', true, row)"
              >
                启用互评
              </el-button>
              <el-button
                v-else
                type="info"
                size="small"
                :disabled="!enableDepartmentMutualEvaluation"
                @click="toggleDeptState('mutualEvaluation', false, row)"
              >
                禁用互评
              </el-button>
            </div>
            <div class="op-group">
              <el-button
                v-if="row.disablePerformance == 1"
                type="success"
                size="small"
                @click="toggleDeptState('performance', true, row)"
              >
                启用考核打分
              </el-button>
              <el-button
                v-else
                type="danger"
                size="small"
                @click="toggleDeptState('performance', false, row)"
              >
                禁用考核打分
              </el-button>
            </div>
            <div v-if="row.disablePerformance !== 1" class="op-group">
              <el-button
                type="primary"
                size="small"
                :disabled="row.disableMutualEvaluation == 1 || !enableDepartmentMutualEvaluation"
                @click="onAddEvaluatingOrg(row.evaluatedOrgId)"
              >
                添加评审部门
              </el-button>
            </div>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <el-dialog
      v-model="isAddEvaluatingOrg"
      title="添加评审部门"
      width="720px"
      append-to-body
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
      @close="onAddDialogClose"
    >
      <div class="optional-org-grid">
        <el-checkbox-group v-model="evaluatingOrgSelectedList">
          <el-checkbox
            v-for="org in evaluatingOrgOptionalList"
            :key="org.id"
            :value="org.id"
            class="optional-org-item"
          >
            {{ org.name }}
          </el-checkbox>
        </el-checkbox-group>
      </div>
      <template #footer>
        <el-button @click="onAddCancel">取消</el-button>
        <el-button type="primary" :loading="relationSaving" @click="onAddEvaluatingOk"
          >确定</el-button
        >
      </template>
    </el-dialog>
  </div>

  <div v-else class="guard-container">
    <p>{{ countdown }}</p>
  </div>
</template>

<style scoped lang="scss">
.setting-card {
  margin-bottom: 16px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.status-line {
  line-height: 1.9;
  font-size: var(--font-size-small);
  color: var(--text);
}

.status-enabled {
  color: var(--green);
}

.status-disabled {
  color: var(--red);
}

.op-groups {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.op-group .el-button + .el-button {
  margin-left: 0;
}

.evaluating-org-item {
  margin-right: 8px;
  white-space: nowrap;
}

.remove-org-btn {
  margin-left: 4px;
}

.optional-org-grid {
  max-height: 380px;
  overflow-y: auto;
}

.optional-org-item {
  width: 32%;
  margin: 4px 0;
}

.guard-container {
  padding: 20px;
  text-align: center;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}
</style>
