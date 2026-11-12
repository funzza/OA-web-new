<template>
  <div class="recovery-group-editor">
    <el-form label-width="90px" size="small">
      <el-form-item label="发布组名称">
        <el-input
          v-model="group.name"
          maxlength="100"
          placeholder="请输入发布组名称"
          class="recovery-name-input"
          :disabled="locked"
          @input="flow.recoveryDraftChanged()"
        ></el-input>
      </el-form-item>
    </el-form>

    <div class="editor-areas">
      <!-- 发布人（当前组）：发布人候选（旧 :592-648，错误行带显式重试） -->
      <candidate-picker-panel
        title="发布人（当前组）"
        :stream="flow.publisherStream"
        :display-rows="flow.displayPublisherRows"
        :selected-rows="flow.activeGroupPublisherRows"
        :selected-count="flow.activeGroupPublishers.length"
        :is-selected="flow.recoveryPublisherSelected"
        :disabled="locked"
        :max-height="220"
        permission-flagged
        retryable
        @search="onPublisherSearch"
        @toggle="flow.toggleRecoveryPublisher($event)"
        @remove="flow.removeRecoveryPublisher($event)"
        @load-more="flow.publisherStream.loadMore()"
        @retry="flow.publisherStream.retryProjection()"
      ></candidate-picker-panel>

      <!-- 员工成员（当前组）：目标期成员候选（旧 :650-709） -->
      <candidate-picker-panel
        title="员工成员（当前组）"
        :stream="flow.memberStream"
        :display-rows="flow.displayMemberRows"
        :selected-rows="flow.activeGroupMemberRows"
        :selected-count="flow.activeGroupMembers.length"
        :is-selected="flow.recoveryMemberSelected"
        :disabled="locked"
        :max-height="220"
        show-groups
        retryable
        @search="onMemberSearch"
        @toggle="flow.toggleRecoveryMember($event)"
        @remove="flow.removeRecoveryMember($event)"
        @load-more="flow.memberStream.loadMore()"
        @retry="flow.memberStream.retryProjection()"
      ></candidate-picker-panel>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 恢复草案当前组编辑区（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:577-711：组名输入（@input → recoveryDraftChanged
 * 使旧预览失效）与双候选区（发布人（当前组）/员工成员（当前组），max-height
 * 220，错误行带「重试」）。草案选择直接落在 flow.activeGroup 的
 * publisherIds/staffIds + rows 展示行上（旧 :2179-2240）。
 */
import { computed } from 'vue'
import type { RecoveryFlowController } from '../../composables/useRecoveryFlow'
import type { RecoveryDraftRow } from '../../models/recovery-draft'
import CandidatePickerPanel from './CandidatePickerPanel.vue'

const props = defineProps<{
  /** 恢复流程控制器（useRecoveryFlow reactive 门面） */
  flow: RecoveryFlowController
  /** 当前激活草案组 */
  group: RecoveryDraftRow
  /** recoveryLocked 冻结 */
  locked: boolean
}>()

/**
 * 经 computed 包装控制器与草案组：模板 v-model（组名）写入直接作用于父
 * 组件持有的响应式对象（规避 vue/no-mutating-props 对 prop 直接改写的
 * 报错，同 T-0033 惯例）
 */
const flow = computed(() => props.flow)
const group = computed(() => props.group)

/** 搜索输入：回写关键字后经泵守卫触发全量投影（旧 :2022-2037） */
function onPublisherSearch(text: string): void {
  props.flow.publisherStream.setKeyword(text)
  props.flow.publisherStream.onSearchInput()
}

function onMemberSearch(text: string): void {
  props.flow.memberStream.setKeyword(text)
  props.flow.memberStream.onSearchInput()
}
</script>

<style scoped>
.recovery-name-input {
  max-width: 320px;
}

.editor-areas {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.editor-areas > * {
  flex: 1;
  min-width: 0;
}
</style>
