<template>
  <el-dialog
    :model-value="visible"
    :title="modalTitle"
    :width="dialogWidth"
    append-to-body
    :close-on-click-modal="false"
    :destroy-on-close="true"
    @update:model-value="handleVisibleChange"
    @close="handleClose"
  >
    <div v-loading="loading">
      <!-- 编辑已停用方案 → 生成本期之后的另一份草稿（旧 :11-20） -->
      <el-alert
        v-if="editingDisabledScheme"
        title="编辑新版本"
        type="info"
        :closable="false"
        show-icon
        class="disabled-scheme-alert"
      >
        <p>该方案当前已停用。保存后将生成新的草稿版本，保存后可在列表中对该草稿执行「启用」。</p>
      </el-alert>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="160px" size="small">
        <!-- 方案名称（旧 :22-25；blur 即时必填提示，旧 rules :167-169） -->
        <el-form-item label="方案名称" prop="name">
          <el-input
            v-model="form.name"
            placeholder="请输入方案名称"
            maxlength="100"
            show-word-limit
            class="name-input"
          ></el-input>
        </el-form-item>

        <!-- 生效周期（只读展示，旧 :27-30） -->
        <el-form-item label="生效周期">
          <el-input :model-value="formatPeriodLabel(period)" disabled class="name-input"></el-input>
        </el-form-item>

        <!-- 分数区间配置（旧 :32-100；列序/列宽/使用说明为 scheme-editor-layout 冻结值） -->
        <el-form-item label="分数区间配置">
          <div class="interval-editor">
            <div class="editor-usage-notes">
              <div class="editor-usage-notes-title">使用说明</div>
              <ul>
                <li v-for="(note, idx) in usageNotes" :key="'personal-note-' + idx">{{ note }}</li>
              </ul>
            </div>
            <el-table :data="form.items" border size="small">
              <el-table-column :label="columnLabels.grade" :width="columnWidths.grade">
                <template #default="{ row }">
                  <el-input
                    v-model="row.grade"
                    placeholder="等级标签"
                    size="small"
                    @input="validateIntervals"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column
                :label="columnLabels.minInclusive"
                :width="columnWidths.minInclusive"
              >
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.minInclusive"
                    class="interval-bound-input"
                    :min="0"
                    :max="120"
                    :precision="0"
                    :step="1"
                    size="small"
                    controls-position="right"
                    @change="validateIntervals"
                  ></el-input-number>
                </template>
              </el-table-column>
              <el-table-column
                :label="columnLabels.maxInclusive"
                :width="columnWidths.maxInclusive"
              >
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.maxInclusive"
                    class="interval-bound-input"
                    :min="0"
                    :max="120"
                    :precision="0"
                    :step="1"
                    size="small"
                    controls-position="right"
                    @change="validateIntervals"
                  ></el-input-number>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.coefficient" :width="columnWidths.coefficient">
                <template #default="{ row }">
                  <el-input
                    v-model="row.coefficient"
                    placeholder="0~9.9999"
                    size="small"
                    @input="validateIntervals"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.description" :width="columnWidths.description">
                <template #default="{ row }">
                  <el-input
                    v-model="row.description"
                    placeholder="说明（可选）"
                    size="small"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.sort" :width="columnWidths.sort">
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.sort"
                    :min="1"
                    size="small"
                    controls-position="right"
                    class="interval-bound-input"
                  ></el-input-number>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.delete" :width="columnWidths.delete">
                <template #default="{ $index }">
                  <el-button
                    type="danger"
                    link
                    :disabled="form.items.length <= 1"
                    @click="removeItem($index)"
                  >
                    <el-icon><Delete /></el-icon>
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
            <el-button class="add-item-button" size="small" @click="addItem">
              <el-icon><Plus /></el-icon>
              添加区间
            </el-button>
          </div>
        </el-form-item>

        <!-- 校验错误（旧 :102-114） -->
        <el-alert
          v-if="validationErrors.length > 0"
          type="error"
          :closable="false"
          show-icon
          class="error-alert"
        >
          <template #title>请修正以下错误</template>
          <ul class="error-list">
            <li v-for="(err, idx) in validationErrors" :key="idx">{{ err.message }}</li>
          </ul>
        </el-alert>

        <!-- 覆盖可视化（旧 :116-122） -->
        <div v-if="form.items.length > 0" class="coverage-bar">
          <span>覆盖情况：</span>
          <span :class="coverageValid ? 'coverage-ok' : 'coverage-error'">
            {{ coverageValid ? '0~120 完整覆盖' : '存在断档或重叠' }}
          </span>
        </div>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="handleVisibleChange(false)">取消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="invalidSource"
        @click="handleSubmit"
      >
        {{ isEdit ? '保存' : '创建' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 个人考核系数方案编辑器弹窗（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemeEditor.vue`（只读
 * 参照基准 commit 76d3468，332 行）的弹窗外壳与等级表模板（:1-131）拆出，
 * 表单态与提交管道在 composables/usePersonalSchemeEditor.ts。等级表列序/
 * 列宽/使用说明复用共享 models/scheme-editor-layout.ts（G-V2-FE-SCHEME-
 * EDITOR-UX 冻结值）；校验复用 performance-shared 的
 * validatePersonalSchemeItems / validateSchemeName（系数校验经
 * validateCoefficient 聚合在区间校验内）。
 *
 * 交互（旧 watch :200-202）：弹窗打开即 initForm（编辑/复制先读源方案预填，
 * 复制名追加「 (副本)」；会话幂等键在此生成一次）。旧 :79 系数输入框
 * el-input 原样承接（字符串口径，严禁二进制浮点，见 api 层头注释）。
 */
import { ref, watch } from 'vue'
import { Delete, Plus } from '@element-plus/icons-vue'
import type { PeriodRef } from '@/api/performance-v2-settings'
import { formatPeriodLabel } from '../../composables/usePersonalSchemes'
import { usePersonalSchemeEditor } from '../../composables/usePersonalSchemeEditor'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 编辑目标根 id（null=新建） */
  schemeId: string | number | null
  /** 复制来源根 id（null=非复制） */
  copyFromId: string | number | null
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  /** 保存成功（旧 :296 $emit('saved')：父层关弹窗并重载列表） */
  (e: 'saved'): void
}>()

/** el-form 模板 ref（旧 :21 ref="form"；校验走纯函数，此处仅承载实例） */
const formRef = ref()

/** 名称字段 blur 即时必填提示（旧 data rules :167-169，提交期校验归 composable） */
const formRules = {
  name: [{ required: true, message: '请输入方案名称', trigger: 'blur' }]
}

const editor = usePersonalSchemeEditor({
  period: () => props.period,
  schemeId: () => props.schemeId,
  copyFromId: () => props.copyFromId,
  onSaved: () => emit('saved'),
  onClose: () => emit('update:visible', false)
})

// 顶层解构：模板自动解包 ref；函数直接绑定（旧模板用法一一对应）
const {
  loading,
  submitting,
  form,
  validationErrors,
  dialogWidth,
  columnWidths,
  columnLabels,
  usageNotes,
  isEdit,
  invalidSource,
  editingDisabledScheme,
  modalTitle,
  coverageValid,
  addItem,
  removeItem,
  validateIntervals,
  handleSubmit,
  handleClose,
  initForm
} = editor

/** 打开即重置并预填（旧 watch visible :200-202） */
watch(
  () => props.visible,
  function (visible) {
    if (visible) initForm()
  }
)

function handleVisibleChange(value: boolean): void {
  if (!value) handleClose()
}
</script>

<style scoped>
.disabled-scheme-alert {
  margin-bottom: 16px;
}

.name-input {
  width: 400px;
}

.interval-editor {
  border: 1px solid var(--line);
  padding: 12px;
  border-radius: var(--radius-input);
}

.editor-usage-notes {
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin-bottom: 10px;
}

.editor-usage-notes-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.editor-usage-notes ul {
  margin: 0;
  padding-left: 18px;
}

.interval-bound-input {
  width: 100%;
}

.add-item-button {
  margin-top: 8px;
  width: 100%;
}

.error-alert {
  margin-bottom: 16px;
}

.error-list {
  margin: 8px 0;
  padding-left: 20px;
}

.coverage-bar {
  margin-top: 8px;
}

.coverage-ok {
  color: var(--green);
}

.coverage-error {
  color: var(--red);
}
</style>
