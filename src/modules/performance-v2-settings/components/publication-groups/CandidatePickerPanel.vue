<template>
  <div class="editor-area">
    <h5 class="area-title">{{ title }}</h5>
    <el-input
      :model-value="stream.keyword"
      size="small"
      class="candidate-search"
      placeholder="搜索姓名或工号"
      clearable
      :disabled="disabled"
      @input="onSearchInput"
    ></el-input>
    <!-- 面板上部警示位（编辑器字段错误/失效发布人警示，旧 :325-344/:395-402） -->
    <slot name="alerts"></slot>
    <div class="selected-chips">
      <span class="chips-label">已选 {{ selectedCount }} 人</span>
      <el-tag
        v-for="item in selectedRows"
        :key="String(item.staffId)"
        size="small"
        closable
        :type="chipType(item)"
        :disable-transitions="true"
        @close="emit('remove', item.staffId)"
        >{{ item.name }}</el-tag
      >
    </div>
    <el-table
      v-loading="stream.loading"
      :data="displayRows"
      size="small"
      border
      :max-height="maxHeight"
    >
      <el-table-column width="44" align="center">
        <template #default="scope">
          <el-checkbox
            :model-value="isSelected(scope.row.staffId)"
            :disabled="disabled"
            @change="emit('toggle', scope.row as CandidateRow)"
          ></el-checkbox>
        </template>
      </el-table-column>
      <el-table-column
        prop="name"
        label="姓名"
        min-width="90"
        show-overflow-tooltip
      ></el-table-column>
      <el-table-column prop="staffId" label="工号" width="90"></el-table-column>
      <el-table-column v-if="showGroups" label="当前发布组" min-width="110" show-overflow-tooltip>
        <template #default="scope">{{ formatGroupIdentities(scope.row.groups) }}</template>
      </el-table-column>
    </el-table>
    <div class="candidate-footer">
      <span class="candidate-count">
        {{
          stream.searching ? '筛选出 ' + displayRows.length + ' 人' : '共 ' + stream.total + ' 人'
        }}
      </span>
      <el-button
        v-if="stream.hasNext && !stream.loading && !stream.searching"
        size="small"
        link
        type="primary"
        :disabled="disabled"
        @click="emit('loadMore')"
        >加载更多</el-button
      >
    </div>
    <div v-if="stream.error" class="candidate-error">
      <span>{{ stream.error }}</span>
      <el-button
        v-if="retryable"
        link
        type="primary"
        size="small"
        :disabled="disabled"
        @click="emit('retry')"
        >重试</el-button
      >
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 通用候选选择面板（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）四处同构复制：普通编辑器发布人区 :313-381、
 * 普通编辑器成员区 :383-442、恢复发布人区 :591-648、恢复成员区 :650-709。
 * 差异点全部收口为 props：
 * - showGroups：成员面板多一列「当前发布组」（:427-429/:686-688）；
 * - permissionFlagged：发布人面板 chips 按 publicationPermissionValid
 *   失效标 danger（:352/:611），成员面板恒 success（:410/:669）；
 * - retryable：恢复面板错误行带「重试」按钮（:639-647/:700-708），普通
 *   编辑器面板按 D17 修复后同样具备显式重试（见核对表 G7 差异汇总 2）；
 * - maxHeight：编辑器 240（:357/:415）、恢复 220（:616/:674）。
 * 数据管道（items/loading/error/hasNext/total/keyword/searching）来自
 * useCandidateStream 门面；展示行与选择状态由调用方计算并传入。
 */
import { useCandidateStream } from '../../composables/useCandidateStream'
import { formatGroupIdentities, type CandidateRow } from '../../models/publication-group-core'

/** el-tag 合法 type 字面量（EP 2.x 组件 prop 类型） */
type TagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'

const props = defineProps<{
  /** 区块标题（发布人/员工成员/发布人（当前组）/员工成员（当前组）） */
  title: string
  /** 候选数据流（useCandidateStream reactive 门面） */
  stream: ReturnType<typeof useCandidateStream>
  /** 展示行（累计候选 + 缺席已选行，已按关键字过滤） */
  displayRows: CandidateRow[]
  /** 已选行（chips 数据源） */
  selectedRows: CandidateRow[]
  /** 已选人数 */
  selectedCount: number
  /** 选中判定（staffId => boolean） */
  isSelected: (staffId: unknown) => boolean
  /** 锁定（editorLocked / recoveryLocked）：搜索、勾选、加载更多、重试全禁用 */
  disabled: boolean
  /** 候选表最大高度（编辑器 240 / 恢复 220） */
  maxHeight?: number
  /** 成员面板：追加「当前发布组」列 */
  showGroups?: boolean
  /** 发布人面板：chips 按授权失效标 danger */
  permissionFlagged?: boolean
  /** 错误行渲染「重试」按钮（恢复面板；编辑器面板按 D17 修复后亦启用） */
  retryable?: boolean
}>()

const emit = defineEmits<{
  /** 搜索输入（携带新关键字；调用方回写 stream.keyword 并触发泵守卫） */
  (e: 'search', text: string): void
  /** 勾选/取消一个候选 */
  (e: 'toggle', row: CandidateRow): void
  /** 从已选 chips 移除 */
  (e: 'remove', staffId: unknown): void
  /** 加载更多 */
  (e: 'loadMore'): void
  /** 错误行显式重试 */
  (e: 'retry'): void
}>()

/** chips 类型：发布人授权失效标 danger，其余 success（旧 :352/:410/:611/:669） */
function chipType(item: CandidateRow): TagType {
  return props.permissionFlagged && item.publicationPermissionValid === false ? 'danger' : 'success'
}

function onSearchInput(text: string): void {
  emit('search', String(text ?? ''))
}
</script>

<style scoped>
.area-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}

.candidate-search {
  margin-bottom: 8px;
}

.selected-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.chips-label {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.candidate-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}

.candidate-count {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.candidate-error {
  margin-top: 6px;
  color: var(--red);
  font-size: var(--font-size-mini);
}
</style>
