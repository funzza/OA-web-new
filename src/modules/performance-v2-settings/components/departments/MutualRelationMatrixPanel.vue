<template>
  <div class="mutual-relation-matrix">
    <div
      v-if="loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载互评关系..."
    ></div>
    <el-alert
      v-else-if="loadError"
      :title="loadError"
      type="error"
      :closable="false"
      show-icon
      class="matrix-alert"
    >
      <el-button size="small" @click="emit('retry')">重试</el-button>
    </el-alert>
    <div v-else-if="permissionDenied" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看互评关系的权限"></el-result>
    </div>
    <template v-else>
      <div class="completeness-band">
        <div class="completeness-item">
          <span>参与部门</span><strong>{{ participants.length }}</strong>
        </div>
        <div class="completeness-item" :class="{ warning: !completenessSummary.complete }">
          <span>完整度</span><strong>{{ completenessSummary.complete ? '完整' : '待完善' }}</strong>
        </div>
        <div
          class="completeness-item"
          :class="{ warning: completenessSummary.missingIncomingCount > 0 }"
        >
          <span>缺少入向</span><strong>{{ completenessSummary.missingIncomingCount }}</strong>
        </div>
        <div
          class="completeness-item"
          :class="{ warning: completenessSummary.missingOutgoingCount > 0 }"
        >
          <span>缺少出向</span><strong>{{ completenessSummary.missingOutgoingCount }}</strong>
        </div>
        <div class="completeness-item">
          <span>关系版本</span><strong>{{ relationVersion }}</strong>
        </div>
        <el-button :icon="Refresh" size="small" @click="emit('retry')">刷新</el-button>
      </div>
      <el-alert
        v-if="!canWrite"
        :title="readOnlyMessage"
        type="info"
        :closable="false"
        show-icon
        class="matrix-alert"
      ></el-alert>
      <el-alert
        v-if="isFirstCreate"
        title="尚未创建互评关系，当前为首次创建状态（版本 0）"
        type="info"
        :closable="false"
        show-icon
        class="matrix-alert"
      ></el-alert>
      <el-alert
        v-for="(warning, wIdx) in validationWarnings"
        :key="'warn-' + wIdx"
        :title="warning"
        type="warning"
        :closable="false"
        show-icon
        class="matrix-alert"
      ></el-alert>
      <el-alert
        v-for="(err, eIdx) in validationErrors"
        :key="'err-' + eIdx"
        :title="err"
        type="error"
        :closable="false"
        show-icon
        class="matrix-alert"
      ></el-alert>
      <div v-if="participants.length === 0" class="state-block compact-state">
        <el-empty description="当前周期没有参与部门，无法配置互评关系"></el-empty>
      </div>
      <div v-else class="matrix-container">
        <table class="relation-table">
          <thead>
            <tr>
              <th class="corner-cell">评价方 ＼ 被评方</th>
              <th v-for="(target, tIdx) in participants" :key="'th-' + tIdx" class="header-cell">
                <span class="header-name" :title="String(target.orgName || '')">{{
                  truncateName(target.orgName)
                }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(source, sIdx) in participants" :key="'row-' + sIdx">
              <td class="row-header">
                <span class="header-name" :title="String(source.orgName || '')">{{
                  truncateName(source.orgName)
                }}</span>
              </td>
              <td
                v-for="(_, tIdx) in participants"
                :key="'cell-' + sIdx + '-' + tIdx"
                class="matrix-cell"
              >
                <span v-if="sIdx === tIdx" class="diagonal-cell">—</span>
                <el-checkbox
                  v-else
                  :model-value="cellChecked(sIdx, tIdx)"
                  :disabled="!canWrite || saving"
                  @change="(value) => toggleRelation(sIdx, tIdx, value)"
                ></el-checkbox>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="canWrite && participants.length > 0" class="action-bar">
        <el-button
          type="primary"
          :loading="saving"
          :disabled="saving || Boolean(unknownCommand)"
          @click="handleSave"
          >保存互评关系</el-button
        >
        <span class="action-hint">保存将提交完整的关系矩阵（{{ relationCount }} 条关系）</span>
      </div>
    </template>
    <RelationStaleDialogs
      v-model:stale-visible="staleDialog.visible"
      :stale-previous-version="staleDialog.previousVersion"
      :stale-current-version="staleDialog.currentVersion"
      :unknown-visible="unknownDialogVisible"
      :saving="saving"
      @stale-refresh="emit('retry')"
      @retry-unknown="emit('retry-unknown')"
      @refresh-unknown="emit('refresh-unknown')"
    ></RelationStaleDialogs>
  </div>
</template>

<script setup lang="ts">
/**
 * 互评关系矩阵面板（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/MutualRelationMatrix.vue`
 * （只读参照 76d3468 基准，134 行）整体拆出为独立组件，四态结构/完整度带/
 * 首建提示/实时校验告警/矩阵交互/保存条/stale 与 unknown 双弹窗零改动。
 *
 * 数据边界（旧 mutualRelationModel.js:1-10 文件头口径）：关系根是唯一的
 * 完整矩阵权威，本组件只在 participants/relations 权威数据变化时重建编辑
 * 矩阵（buildRelationMatrix 后逐行拷贝），保存 emit 完整编辑矩阵，绝不以
 * 可见页/筛选结果/客户端子集充当全量替换；对角线恒为 false 且禁选。
 *
 * stale 弹窗（旧 :103-104）：showStaleDialog 经 defineExpose 暴露给页面
 * （旧 this.$refs.relationMatrix.showStaleDialog，Departments.vue:736-740）；
 * "基于最新版本重新编辑"实际执行 retry（重载权威并重建矩阵），文案与行为
 * 保持旧样原样承接。
 */
import { computed, ref, watch } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import {
  buildRelationMatrix,
  computeCompletenessSummary,
  validateRelationMatrix,
  type ParsedMutualRelationEnvelope,
  type RelationParticipant
} from '../../models/mutual-relation-model'
import RelationStaleDialogs from './RelationStaleDialogs.vue'

const props = defineProps<{
  loading: boolean
  loadError: string | null
  permissionDenied: boolean
  /** 参与方（页面已按 departments 名册富化 orgName） */
  participants: RelationParticipant[]
  /** 权威关系项（sourceOrgId/targetOrgId 内部命名） */
  relations: Array<{ sourceOrgId: unknown; targetOrgId: unknown }>
  /** 权威完整性数据（后端返回，非客户端推导） */
  completeness: ParsedMutualRelationEnvelope['completeness'] | null
  relationVersion: number
  isFirstCreate: boolean
  /** canWriteSelectedPeriod && !relationUnknownCommand（旧 Departments.vue:147） */
  canWrite: boolean
  readOnlyMessage: string
  saving: boolean
  /** 未知结果悬挂命令（非 null 时展示 unknown 弹窗并禁存） */
  unknownCommand: object | null
}>()

const emit = defineEmits<{
  (e: 'retry'): void
  (e: 'save', payload: { participants: RelationParticipant[]; matrix: boolean[][] }): void
  (e: 'retry-unknown'): void
  (e: 'refresh-unknown'): void
}>()

const editMatrix = ref<boolean[][]>([])
const validationErrors = ref<string[]>([])
const validationWarnings = ref<string[]>([])
const staleDialog = ref({
  visible: false,
  previousVersion: null as unknown,
  currentVersion: null as unknown
})

const completenessSummary = computed(function (): ReturnType<typeof computeCompletenessSummary> {
  return computeCompletenessSummary(props.completeness, props.participants)
})

const relationCount = computed(function (): number {
  let count = 0
  const size = props.participants.length
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (i !== j && editMatrix.value[i] && editMatrix.value[i][j]) count++
    }
  }
  return count
})

const unknownDialogVisible = computed(function (): boolean {
  return Boolean(props.unknownCommand)
})

watch(
  () => props.relations,
  function () {
    initializeMatrix()
  },
  { immediate: true }
)

watch(
  () => props.participants,
  function () {
    initializeMatrix()
  }
)

function initializeMatrix(): void {
  const built = buildRelationMatrix(props.participants, props.relations)
  editMatrix.value = built.matrix.map(function (row) {
    return row.slice()
  })
  runValidation()
}

function cellChecked(sourceIdx: number, targetIdx: number): boolean {
  return Boolean(editMatrix.value[sourceIdx] && editMatrix.value[sourceIdx][targetIdx])
}

function toggleRelation(sourceIdx: number, targetIdx: number, value: unknown): void {
  if (sourceIdx === targetIdx) return
  if (!editMatrix.value[sourceIdx]) editMatrix.value[sourceIdx] = []
  editMatrix.value[sourceIdx][targetIdx] = value === true
  runValidation()
}

function runValidation(): void {
  const result = validateRelationMatrix(props.participants, editMatrix.value)
  validationErrors.value = result.errors
  validationWarnings.value = result.warnings
}

function truncateName(name: unknown): string {
  const text = String(name || '')
  return text.length > 8 ? text.substring(0, 8) + '...' : text
}

function handleSave(): void {
  const validation = validateRelationMatrix(props.participants, editMatrix.value)
  if (!validation.valid) {
    validationErrors.value = validation.errors
    return
  }
  emit('save', { participants: props.participants, matrix: editMatrix.value })
}

/** stale 弹窗（旧 :103 showStaleDialog，页面经模板 ref 调用） */
function showStaleDialog(previousVersion: unknown, currentVersion: unknown): void {
  staleDialog.value = {
    visible: true,
    previousVersion: previousVersion,
    currentVersion: currentVersion
  }
}

defineExpose({ showStaleDialog })
</script>

<style scoped>
.mutual-relation-matrix {
  padding: 8px 0;
}
.state-block {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 280px;
}
.compact-state {
  min-height: 200px;
}
.matrix-alert {
  margin-bottom: 10px;
}
.completeness-band {
  display: grid;
  grid-template-columns: repeat(5, minmax(90px, 130px)) 1fr;
  align-items: center;
  min-height: 52px;
  margin-bottom: 12px;
  padding: 0 12px;
  border: 1px solid var(--line);
  background: var(--bg);
}
.completeness-band > .el-button {
  justify-self: end;
}
.completeness-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
}
.completeness-item strong {
  color: var(--text);
  font-size: 18px;
  font-weight: 600;
}
.completeness-item.warning strong {
  color: var(--perf-warning-hint);
}
.matrix-container {
  overflow-x: auto;
  margin-bottom: 16px;
}
.relation-table {
  border-collapse: collapse;
  min-width: 100%;
}
.relation-table th,
.relation-table td {
  border: 1px solid var(--form-table-border);
  padding: 6px 8px;
  text-align: center;
  font-size: var(--font-size-mini);
}
.corner-cell {
  background: var(--bg);
  font-weight: 500;
  min-width: 120px;
  position: sticky;
  left: 0;
  z-index: 2;
}
.header-cell {
  background: var(--bg);
  min-width: 72px;
}
.row-header {
  background: var(--bg);
  text-align: left;
  font-weight: 500;
  min-width: 120px;
  position: sticky;
  left: 0;
  z-index: 1;
}
.header-name {
  display: inline-block;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.matrix-cell {
  min-width: 56px;
}
.diagonal-cell {
  color: var(--perf-empty-icon);
}
.action-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 8px;
}
.action-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.stale-details {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  row-gap: 10px;
  margin: 18px 0 0;
}
.stale-details dt {
  color: var(--perf-neutral-text);
  font-weight: 400;
}
.stale-details dd {
  margin: 0;
}
@media (max-width: 760px) {
  .completeness-band {
    grid-template-columns: repeat(2, minmax(90px, 1fr));
    gap: 8px;
    padding: 10px;
  }
  .completeness-band > .el-button {
    justify-self: start;
  }
}
</style>
