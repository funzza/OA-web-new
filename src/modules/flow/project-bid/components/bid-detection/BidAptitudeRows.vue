<script setup lang="ts">
/**
 * 投标立项资质信息条件编辑器（四级联动）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BidProject.vue:241-281（条件行：资质大类/专业/等级/二级等级 + 删除条件 + 增加条件）
 * - BidProject.vue:979-996（addFilter 上限 4 条、delFilter 首行不可删）
 * - BidProject.vue:263-268（第四列显示条件 aptitudeLevel1Name != '' && qualLevel2 != ''）
 * 四级联动数据（/sys/aptitude/listByUp）由父级 composable 加载，本组件只负责展示与事件上报。
 */
import type { QualInfoItem } from '@/api/car-qual'
import type { BidAptitudeRow } from '../../utils/bidDetectionPure'

/** 资质行可编辑字段（前三级变更触发上级联动，第四级为叶子节点） */
export type BidAptitudeField =
  'aptitudeCate' | 'aptitudeProfession' | 'aptitudeLevel' | 'aptitudeLevel1'

defineProps<{
  /** 资质条件行（含各级下拉选项数组） */
  rows: BidAptitudeRow[]
  /** 资质大类下拉（旧 qualBigCate，getInfoList(0)） */
  bigCates: QualInfoItem[]
  /** 是否可编辑（旧 isFormEdit） */
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'row-change', payload: { index: number; field: BidAptitudeField; value: string }): void
  (e: 'add'): void
  (e: 'remove', index: number): void
}>()

/** 旧 BidProject.vue:263 第四列显示条件（宽松 != 语义：undefined 视为非空） */
function isLevel1Visible(row: BidAptitudeRow): boolean {
  return row.aptitudeLevel1Name !== '' && row.qualLevel2 !== ''
}

function onSelectChange(index: number, field: BidAptitudeField, value: string | number | null) {
  emit('row-change', { index, field, value: value === null ? '' : String(value) })
}
</script>

<template>
  <div class="bid-aptitude-rows">
    <div v-for="(row, index) in rows" :key="index" class="aptitude-row">
      <span class="aptitude-row-label">条件{{ index + 1 }}：</span>

      <!-- 可编辑态：四级联动下拉 -->
      <template v-if="isFormEdit">
        <el-select
          :model-value="row.aptitudeCate"
          placeholder="请选择..."
          class="aptitude-select"
          @change="(val) => onSelectChange(index, 'aptitudeCate', val)"
        >
          <el-option
            v-for="item in bigCates"
            :key="String(item.aptitudeId)"
            :label="item.aptitudeName"
            :value="String(item.aptitudeId)"
          />
        </el-select>
        <el-select
          :model-value="row.aptitudeProfession"
          placeholder="请选择..."
          class="aptitude-select"
          @change="(val) => onSelectChange(index, 'aptitudeProfession', val)"
        >
          <el-option
            v-for="item in row.qualType"
            :key="String(item.aptitudeId)"
            :label="item.aptitudeName"
            :value="String(item.aptitudeId)"
          />
        </el-select>
        <el-select
          :model-value="row.aptitudeLevel"
          placeholder="请选择..."
          class="aptitude-select"
          @change="(val) => onSelectChange(index, 'aptitudeLevel', val)"
        >
          <el-option
            v-for="item in row.qualLevel"
            :key="String(item.aptitudeId)"
            :label="item.aptitudeName"
            :value="String(item.aptitudeId)"
          />
        </el-select>
        <el-select
          v-if="isLevel1Visible(row)"
          :model-value="row.aptitudeLevel1"
          placeholder="请选择..."
          class="aptitude-select"
          @change="(val) => onSelectChange(index, 'aptitudeLevel1', val)"
        >
          <el-option
            v-for="item in row.qualLevel1"
            :key="String(item.aptitudeId)"
            :label="item.aptitudeName"
            :value="String(item.aptitudeId)"
          />
        </el-select>
        <el-button v-if="index > 0" type="danger" size="small" @click="emit('remove', index)">
          删除条件
        </el-button>
      </template>

      <!-- 只读态：名称文本（旧 b-form-input :readonly 展示 *Name） -->
      <template v-else>
        <el-input :model-value="row.aptitudeCateName" readonly class="aptitude-select" />
        <el-input :model-value="row.aptitudeProfessionName" readonly class="aptitude-select" />
        <el-input :model-value="row.aptitudeLevelName" readonly class="aptitude-select" />
        <el-input
          v-if="isLevel1Visible(row)"
          :model-value="row.aptitudeLevel1Name"
          readonly
          class="aptitude-select"
        />
      </template>
    </div>

    <div v-if="isFormEdit" class="aptitude-row-add">
      <el-button type="primary" plain size="small" @click="emit('add')">增加条件</el-button>
      <span class="aptitude-add-tip">最多可添加 4 条资质条件</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.bid-aptitude-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.aptitude-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;

  .aptitude-row-label {
    font-size: var(--font-size-small);
    color: var(--muted);
    flex-shrink: 0;
  }

  .aptitude-select {
    width: 180px;
    flex-shrink: 0;
  }
}

.aptitude-row-add {
  display: flex;
  align-items: center;
  gap: 10px;

  .aptitude-add-tip {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

@media (max-width: 760px) {
  .aptitude-row .aptitude-select {
    width: 100%;
  }
}
</style>
