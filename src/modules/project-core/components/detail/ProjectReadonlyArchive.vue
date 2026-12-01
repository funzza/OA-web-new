<script setup lang="ts">
/**
 * 项目只读工程档案卡主体（T-0108 / D28）
 * 仅在 ProjectDetailView 纯查看态（isScan === '1'）下渲染：
 * - 3 列 <el-descriptions> 工程档案分组，彻底消除只读态的红星 *、白底输入框、禁用下拉与 textarea 拖拽角；
 * - 空值统一渲染柔和灰字「未填写」；
 * - 金额类字段统一千分位 + 固定 2 位小数 + oa-tnum（悬浮 tooltip 可看全精度）；
 * - 下方完整保留 4 张只读子表（含 SEC-036 PII 脱敏）与附件列表。
 */
import { computed } from 'vue'
import type {
  ProjectAttachmentRow,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow
} from '@/api/project/coreTypes'
import { useProjectFormContext } from '../../composables/useProjectForm'
import { buildProjectArchiveSections } from '../../composables/projectArchivePure'
import ProjectPersonTable from '../form/ProjectPersonTable.vue'
import ProjectPriceChangeTable from '../form/ProjectPriceChangeTable.vue'
import ProjectOutputTable from '../form/ProjectOutputTable.vue'
import ProjectMaterialCostTable from '../form/ProjectMaterialCostTable.vue'
import ProjectAttachmentPanel from '../form/ProjectAttachmentPanel.vue'

const props = withDefaults(
  defineProps<{
    projectId?: string
    isOtherProject?: boolean
    otherProjectCate?: string
    persons?: ProjectPersonRow[]
    priceChanges?: ProjectPriceChangeRow[]
    outputs?: ProjectOutputRow[]
    materials?: ProjectMaterialRow[]
    atts?: ProjectAttachmentRow[]
  }>(),
  {
    projectId: '',
    isOtherProject: false,
    otherProjectCate: '',
    persons: () => [],
    priceChanges: () => [],
    outputs: () => [],
    materials: () => [],
    atts: () => []
  }
)

const form = useProjectFormContext()

const archiveSections = computed(() =>
  buildProjectArchiveSections(form, {
    isOtherProject: props.isOtherProject,
    otherProjectCate: props.otherProjectCate
  })
)
</script>

<template>
  <div class="project-readonly-archive">
    <section v-for="section in archiveSections" :key="section.key" class="archive-section">
      <h3 class="archive-section-title">{{ section.title }}</h3>
      <el-descriptions :column="3" border class="archive-descriptions">
        <el-descriptions-item
          v-for="item in section.items"
          :key="item.label"
          :label="item.label"
          :span="item.span ?? 1"
          label-class-name="archive-desc-label"
          class-name="archive-desc-content"
        >
          <span v-if="item.value === ''" class="archive-empty">未填写</span>
          <el-tooltip
            v-else-if="item.isMoney && item.fullValue"
            :content="`全精度：${item.fullValue}`"
            placement="top"
          >
            <span class="archive-value is-money oa-tnum">{{ item.value }}</span>
          </el-tooltip>
          <span
            v-else
            class="archive-value"
            :class="{
              'is-multiline': item.isMultiline,
              'oa-tnum': item.isNum
            }"
          >
            {{ item.value }}
          </span>
        </el-descriptions-item>
      </el-descriptions>
    </section>

    <div class="archive-subtables">
      <ProjectPersonTable :model-value="props.persons" readonly />
      <ProjectPriceChangeTable :model-value="props.priceChanges" readonly />
      <ProjectOutputTable :model-value="props.outputs" readonly />
      <ProjectMaterialCostTable :model-value="props.materials" readonly />
      <ProjectAttachmentPanel :key="props.projectId" :model-value="props.atts" readonly />
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-readonly-archive {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.archive-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.archive-section-title {
  margin: 0;
  padding-left: 10px;
  border-left: 3px solid var(--blue);
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
}

.archive-descriptions {
  :deep(.el-descriptions__table) {
    table-layout: fixed;
  }

  :deep(.archive-desc-label) {
    width: 168px;
    background-color: var(--surface-2);
    color: var(--muted);
    font-size: var(--font-size-small);
    font-weight: 500;
    vertical-align: top;
  }

  :deep(.archive-desc-content) {
    background-color: var(--card);
    color: var(--text);
    font-size: var(--font-size-base);
    word-break: break-word;
    vertical-align: top;
  }
}

.archive-value {
  color: var(--text);
  line-height: 1.6;

  &.is-money {
    font-weight: 600;
    color: var(--text);
  }

  &.is-multiline {
    white-space: pre-wrap;
  }
}

.archive-empty {
  color: var(--muted);
  font-size: var(--font-size-small);
}

.archive-subtables {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
