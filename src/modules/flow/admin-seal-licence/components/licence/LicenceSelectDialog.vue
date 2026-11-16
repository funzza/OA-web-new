<template>
  <el-dialog
    :model-value="visible"
    title="选择证照"
    width="900px"
    class="licence-select-dialog"
    @update:model-value="onVisibleChange"
  >
    <!-- 三页签：证照信息库 / 流程信息 / 证照类型（旧 UseLicenceApply.vue:176-186） -->
    <el-tabs v-model="tabIndex" class="licence-tabs">
      <el-tab-pane label="证照信息库">
        <LicenceInfoGrid
          :del-id="delId"
          :wf-inst-id="wfInstId"
          :cate-id="cardType.cateId"
          :cate-name="cardType.cateName"
          @row-clicked="onModRowClick"
          @on-card-select="onCardInputSelect"
          @reset="onCardTypeReset"
        />
      </el-tab-pane>
      <el-tab-pane :label="wfTabTitle">
        <LicenceWfInfo :licence-id="wfLicenceId" />
      </el-tab-pane>
      <el-tab-pane :label="typeTabTitle">
        <LicenceTypeTree @tree-sel="treeSel" />
      </el-tab-pane>
    </el-tabs>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="selLicenceLists.length <= 0" @click="onConfirm">
        确定
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 证照添加弹窗（证照使用 / 证照转出共用，旧 UseLicenceApply.vue:175-187 与
 * LicenceTransferApply.vue:203-215 结构一致）
 * 对照旧交互：
 * - 553-572（onModRowClick：selLicenceLists 补 note/needOriginal；isLend==0 清 wfLicenceId，
 *   否则置 licenceId 并切「流程信息」页签）
 * - 573-580（onCardInputSelect 切「证照类型」；treeSel 回填 cardType 并切回信息库）
 * - 414-426（tabIndex 联动页签标题）
 */

import { computed, ref, watch } from 'vue'
import LicenceInfoGrid from './LicenceInfoGrid.vue'
import LicenceWfInfo from './LicenceWfInfo.vue'
import LicenceTypeTree from './LicenceTypeTree.vue'
import type { LicenceSelectRow } from '../../types'
import { normalizeLicenceSelectRows } from '../../composables/licence-pure'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 流程实例 ID，非 0 时证照信息库预勾选已选证照 */
    wfInstId?: number | string
    /** 主表删除行的 licenceId，联动证照信息库移除勾选 */
    delId?: number
  }>(),
  {
    wfInstId: 0,
    delId: 0
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', rows: LicenceSelectRow[]): void
  (e: 'cancel'): void
}>()

const tabIndex = ref(0)
const cardType = ref<{ cateId: number | string; cateName: string }>({ cateId: 0, cateName: '' })
const wfLicenceId = ref<string | number>('')
const selLicenceLists = ref<LicenceSelectRow[]>([])

// 页签标题动态切换（旧 watch tabIndex）
const wfTabTitle = computed(() => (tabIndex.value === 1 ? '流程信息' : ''))
const typeTabTitle = computed(() => (tabIndex.value === 2 ? '证照类型' : ''))

function onModRowClick(row: LicenceSelectRow, selectLists: LicenceSelectRow[]) {
  selLicenceLists.value = normalizeLicenceSelectRows(selectLists)
  if (Number(row.isLend) === 0) {
    wfLicenceId.value = ''
  } else {
    wfLicenceId.value = row.licenceId ?? ''
    tabIndex.value = 1
  }
}

function onCardInputSelect() {
  tabIndex.value = 2
}

function treeSel(node: { cateId?: number | string; cateName?: string }) {
  cardType.value = { cateId: node.cateId ?? 0, cateName: node.cateName || '' }
  tabIndex.value = 0
}

function onCardTypeReset() {
  cardType.value = { cateId: 0, cateName: '' }
}

function onConfirm() {
  emit('confirm', selLicenceLists.value)
}

function onCancel() {
  emit('cancel')
}

function onVisibleChange(val: boolean) {
  if (!val) {
    emit('cancel')
  }
}

// 打开时重置弹窗内部态（证照信息库组件常驻，勾选态跨次打开保留）
watch(
  () => props.visible,
  (val) => {
    if (val) {
      tabIndex.value = 0
      cardType.value = { cateId: 0, cateName: '' }
      wfLicenceId.value = ''
      selLicenceLists.value = []
    }
  }
)
</script>

<style scoped lang="scss">
.licence-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }
}
</style>
