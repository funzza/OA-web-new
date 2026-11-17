<template>
  <el-dialog
    :model-value="open"
    :title="dialogTitle"
    width="640px"
    :close-on-click-modal="false"
    @close="onDialogClose"
  >
    <template v-if="row">
      <el-descriptions :column="2" border size="small" class="dialog-brief">
        <el-descriptions-item label="员工">{{ employeeIdentityLabel(row) }}</el-descriptions-item>
        <el-descriptions-item label="处理项">{{
          itemStatusLabel(row.status)
        }}</el-descriptions-item>
        <el-descriptions-item label="异议主状态">{{
          masterStatusLabel(row.objectionStatus)
        }}</el-descriptions-item>
      </el-descriptions>
      <p class="dialog-hint">
        处理项只显示异议记录里已有的内容。异议原因和目标结果的原文不在这里，请对照线下记录核对。
      </p>
      <el-form label-width="110px" size="small">
        <el-form-item label="处理动作">
          <el-radio-group v-model="form.action" :disabled="writeSubmitting">
            <el-radio value="MAINTAIN">维持原评分</el-radio>
            <el-radio value="CORRECT">更正本人评分</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="处理说明" required>
          <el-input
            v-model="form.resolutionNote"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="必填。维持/更正的结论说明，处理完成后不可修改"
            :disabled="writeSubmitting"
          ></el-input>
        </el-form-item>
        <template v-if="form.action === 'CORRECT'">
          <el-form-item label="本人 KPI 评分">
            <div v-for="(kpiRow, index) in form.kpiRows" :key="index" class="kpi-row">
              <el-input
                v-model="kpiRow.key"
                size="small"
                class="kpi-key"
                placeholder="KPI 键（需覆盖考核表冻结的全部 KPI 键）"
                :disabled="writeSubmitting"
              ></el-input>
              <el-input-number
                v-model="kpiRow.score"
                :min="0"
                :step="1"
                step-strictly
                size="small"
                class="kpi-score"
                :disabled="writeSubmitting"
              ></el-input-number>
              <el-button
                size="small"
                :disabled="writeSubmitting || form.kpiRows.length <= 1"
                @click="removeKpiRow(index)"
                >删除</el-button
              >
            </div>
            <el-button size="small" :disabled="writeSubmitting" @click="addKpiRow"
              >添加 KPI</el-button
            >
            <p class="dialog-hint">
              更正必须填全该评分表里的全部考核项，每项只填一次。系统会按原考核表校验并重新计算总分。
            </p>
          </el-form-item>
          <el-form-item label="加分 (0~20)">
            <el-input-number
              v-model="form.bonus"
              :min="0"
              :max="20"
              :step="1"
              step-strictly
              size="small"
              :disabled="writeSubmitting"
            ></el-input-number>
          </el-form-item>
          <el-form-item label="减分 (≥0)">
            <el-input-number
              v-model="form.deduction"
              :min="0"
              :step="1"
              step-strictly
              size="small"
              :disabled="writeSubmitting"
            ></el-input-number>
          </el-form-item>
          <el-form-item label="备注">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="200"
              :disabled="writeSubmitting"
            ></el-input>
          </el-form-item>
          <el-form-item label="更正范围">
            <span class="dialog-hint"
              >只能更正本人的考核项、加分、减分和备注。权重、其他考核人的评分、员工填报、方案和部门结果不能改。总分、等级、系数由系统重算。</span
            >
          </el-form-item>
        </template>
      </el-form>
    </template>
    <template #footer>
      <div class="dialog-footer">
        <el-button size="small" :disabled="writeSubmitting" @click="onCancelClick">取消</el-button>
        <el-button size="small" type="primary" :loading="writeSubmitting" @click="submitFromDialog">
          {{ form.action === 'MAINTAIN' ? '提交维持' : '提交更正' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 处理对话框（T-0039，承接旧 ObjectionHandle.vue:200-262）。表单默认值与
 * 每次打开重置（action=MAINTAIN、空说明、单行 KPI、加减分 0、空备注）等价
 * 旧 openHandleDialog（VUE:553-562）；KPI 行至少保留 1 行（VUE:545-548）。
 * 提交只上抛表单载荷，命令构造/校验/确认归页面编排层。
 */
import { computed, reactive, watch } from 'vue'
import {
  employeeIdentityLabel,
  itemStatusLabel,
  masterStatusLabel,
  type ParsedHandlingItemRow
} from '../../composables/objectionHandleModel'
import type { HandleDialogPayload } from '../../composables/useObjectionHandle'

const props = defineProps<{
  open: boolean
  row: ParsedHandlingItemRow | null
  writeSubmitting: boolean
}>()

const emit = defineEmits<{
  cancel: []
  submit: [payload: HandleDialogPayload]
}>()

const form = reactive({
  action: 'MAINTAIN' as 'MAINTAIN' | 'CORRECT',
  resolutionNote: '',
  // KPI 得分初值 0：旧 element-ui 的 input-number 对 null 初值在 immediate
  // watcher 中 Number(null)=0 并回写（input-number.vue:114-138），旧页切到
  // 更正后得分即为 0 可直接提交；新 element-plus 对 null 保持为空。初值取
  // 0 等价承接旧的最终状态（用户清空仍会被 normalizeCorrectionInput 拦截）。
  kpiRows: [{ key: '', score: 0 }] as Array<{ key: string; score: number | null }>,
  bonus: 0,
  deduction: 0,
  remark: ''
})

const dialogTitle = computed(() => (form.action === 'MAINTAIN' ? '维持原评分' : '更正本人评分'))

let draftRowKey: string | null = null
let preserveDraftOnNextOpen = false

function rowIdentityKey(row: ParsedHandlingItemRow | null): string | null {
  if (!row) return null
  return `${row.itemId}:${row.itemVersion}`
}

function resetForm(): void {
  form.action = 'MAINTAIN'
  form.resolutionNote = ''
  form.kpiRows = [{ key: '', score: 0 }]
  form.bonus = 0
  form.deduction = 0
  form.remark = ''
}

/**
 * 打开不同处理项或显式取消后重置为默认值（旧 VUE:553-562）；若同一处理项
 * （同 itemId + itemVersion）在提交后因后端校验报错需重新打开修正，保留用户已填草稿。
 */
watch(
  () => props.open,
  (open) => {
    if (!open) return
    const currentKey = rowIdentityKey(props.row)
    if (preserveDraftOnNextOpen && currentKey && currentKey === draftRowKey) {
      preserveDraftOnNextOpen = false
      return
    }
    preserveDraftOnNextOpen = false
    draftRowKey = currentKey
    resetForm()
  }
)

function onCancelClick(): void {
  preserveDraftOnNextOpen = false
  draftRowKey = null
  resetForm()
  emit('cancel')
}

function onDialogClose(): void {
  if (props.open) {
    preserveDraftOnNextOpen = false
    draftRowKey = null
  }
  emit('cancel')
}

function addKpiRow(): void {
  form.kpiRows.push({ key: '', score: 0 })
}

function removeKpiRow(index: number): void {
  if (form.kpiRows.length <= 1) return
  form.kpiRows.splice(index, 1)
}

function submitFromDialog(): void {
  draftRowKey = rowIdentityKey(props.row)
  preserveDraftOnNextOpen = true
  emit('submit', {
    action: form.action,
    resolutionNote: form.resolutionNote,
    kpiItems: form.kpiRows.map((kpiRow) => ({ key: kpiRow.key, score: kpiRow.score })),
    bonus: form.bonus,
    deduction: form.deduction,
    remark: form.remark
  })
}
</script>

<style scoped>
.dialog-brief {
  margin-bottom: 8px;
}
.dialog-hint {
  color: var(--muted);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin: 4px 0 8px;
}
.kpi-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.kpi-key {
  flex: 1;
}
.kpi-score {
  width: 140px;
}
.dialog-footer {
  text-align: right;
}
</style>
