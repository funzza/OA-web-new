<template>
  <div v-if="loading" v-loading="true" element-loading-text="加载就绪结果..." class="state-block" />

  <el-alert
    v-else-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="page-alert"
  >
    <el-button size="small" @click="emit('retry')">重试</el-button>
  </el-alert>

  <div v-else-if="readySet" class="ready-set-section">
    <div class="section-card">
      <div class="section-card-title">就绪结果</div>
      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="发布组">{{ groupName }}</el-descriptions-item>
        <el-descriptions-item label="就绪人数">{{ readySet.items.length }}</el-descriptions-item>
      </el-descriptions>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        class="page-alert republish-hint"
        title="本页只列出尚未发布的结果；更新结果会回到这里等待重新发布"
        description="部门联动或结果更正生成新结果版本后，更新结果会回到原发布组的待发布集合，需在本页重新发布；原先已发布的结果在重新发布前，员工端仍显示原已发布版本，待重新发布不会显示为已发布。"
      />
    </div>

    <el-alert
      v-if="!available"
      type="warning"
      title="发布功能暂不可用，请稍后再试"
      :description="unavailableHint"
      :closable="false"
      show-icon
      class="page-alert"
    />

    <template v-else>
      <div v-if="readySet.items.length === 0" class="state-block">
        <el-empty description="当前发布组没有就绪结果">
          <p class="empty-hint">结果由员工的评分流程完成后进入就绪状态；可稍后点击刷新重试。</p>
        </el-empty>
      </div>

      <div v-else class="section-card">
        <div class="section-card-title">选择发布范围</div>
        <el-radio-group
          :model-value="mode"
          size="small"
          :disabled="modeDisabled"
          @update:model-value="emit('update:mode', $event as PublicationModeValue)"
          @change="emit('mode-change')"
        >
          <el-radio-button value="SELECTED">选中发布</el-radio-button>
          <el-radio-button value="ALL_READY">全部就绪发布</el-radio-button>
        </el-radio-group>
        <el-table
          class="mt-15"
          :data="readySet.items"
          size="small"
          border
          :row-key="readyRowKey"
          @selection-change="emit('selection-change', $event as PublicationReadyItem[])"
        >
          <el-table-column
            v-if="mode === 'SELECTED'"
            type="selection"
            width="50"
            :selectable="selectable"
          />
          <el-table-column prop="staffId" label="员工编号" width="110" />
          <el-table-column label="发布方式" min-width="140">
            <template #default="scope">
              <el-tag
                :type="scope.row.publicationMode === 'ABNORMAL' ? 'warning' : 'success'"
                size="small"
              >
                {{
                  scope.row.publicationMode === 'ABNORMAL' ? '异常发布（需填写原因）' : '正常发布'
                }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
        <div class="drawer-footer mt-15">
          <span class="selection-hint">
            已选 {{ selectedCount }} 人<template v-if="hasAbnormalSelected"
              >，含异常发布 {{ abnormalCount }} 人（需填写原因）</template
            >
          </span>
          <el-button
            size="small"
            type="primary"
            :loading="previewing"
            :disabled="executing || frozen || reviewRequired || !canPreview"
            @click="emit('preview')"
            >发布预览</el-button
          >
        </div>
      </div>
    </template>
  </div>

  <div v-else class="state-block">
    <el-empty description="请选择您的发布组并加载就绪结果">
      <p class="empty-hint">发布组按所选周期自动列出；只能查看本人当期发布组的就绪结果。</p>
    </el-empty>
  </div>
</template>

<script setup lang="ts">
/**
 * 结果待发布·就绪结果呈现面板（T-0040，移植旧 Publication.vue:153-247，行为零改动）
 *
 * 四态：加载中 / 错误重试 / 已加载（就绪摘要 + 重新发布提示 + 能力停用告警 /
 * 空就绪 / 模式选择 + 就绪表格 + 已选汇总 + 发布预览按钮）/ 未加载空态。
 * 模式与选择经 update:mode / mode-change / selection-change 上抛页面状态机，
 * 冻结与在途禁用条件由页面收敛为 modeDisabled / selectable 注入。
 */
import type { PublicationModeValue } from '@/api/performance-v2-hr/publication'
import type { PublicationReadyItem, PublicationReadySet } from '../composables/publicationModel'

defineProps<{
  /** 就绪结果加载中（旧 readySetLoading） */
  loading: boolean
  /** 就绪结果错误文案（旧 readySetError） */
  error: string | null
  /** 已解析 ready-set（null 表示未加载） */
  readySet: PublicationReadySet | null
  /** 选中发布组名 */
  groupName: string
  /** 发布能力可用（旧 publicationAvailable） */
  available: boolean
  /** 能力停用三态文案（旧 publicationUnavailableHint） */
  unavailableHint: string
  /** 发布模式（SELECTED | ALL_READY） */
  mode: PublicationModeValue
  /** 模式组禁用（previewing/executing/unknownCommand/reviewRequired） */
  modeDisabled: boolean
  /** 已选人数（旧 selectedResultIds.length） */
  selectedCount: number
  /** 所选含异常发布项 */
  hasAbnormalSelected: boolean
  /** 异常发布人数 */
  abnormalCount: number
  /** 发布预览按钮可用（canPreviewButton） */
  canPreview: boolean
  /** 预览在途 */
  previewing: boolean
  /** 执行在途 */
  executing: boolean
  /** 未知命令冻结（!!unknownCommand） */
  frozen: boolean
  /** 重核对冻结（reviewRequired） */
  reviewRequired: boolean
  /** 复选框可选谓词（旧 tableItemSelectable） */
  selectable: () => boolean
}>()

const emit = defineEmits<{
  (e: 'update:mode', value: PublicationModeValue): void
  (e: 'mode-change'): void
  (e: 'selection-change', rows: PublicationReadyItem[]): void
  (e: 'preview'): void
  (e: 'retry'): void
}>()

/** 行键 = resultId（旧 tableRowKey Publication.vue:612-614；EP 行键取字符串，对象键强转等价） */
function readyRowKey(row: PublicationReadyItem): string {
  return String(row.resultId)
}
</script>

<style scoped lang="scss">
.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.republish-hint {
  margin-top: 12px;
  margin-bottom: 0;
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}

.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
  margin-bottom: 15px;
  background: var(--card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.selection-hint {
  margin-right: auto;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}

.mt-15 {
  margin-top: 15px;
}
</style>
