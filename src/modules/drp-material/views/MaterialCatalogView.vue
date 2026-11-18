<script setup lang="ts">
/**
 * 材料字典（T-0027，/material/catalog）
 * 对照旧前端 src/views/material/MaterialCatalog.vue（778 行）
 *
 * - 模式切换：导入数据（标准材料目录）/ 待批改信息（旧 :3-14）
 * - 标准目录表格与分页：MaterialCatalogPanel mode=1
 * - 待批改表格、完成批改/标记非材料、批量提交：MaterialCatalogPanel mode=2
 * - 选择类别弹窗：MaterialCategoryTreePanel showCheckBox=true（旧 :294-303）
 *
 * 差异说明（LI-106②，D17 保真项）：旧 enableV1 恒为 false（:395），导致"待批改信息"
 * 按钮永不渲染、pageUnCheckedMaterials / saveCheckedMaterials 两个接口在旧系统中不可达。
 * 新仓按任务卡 §4.1.3 要求实现这两个接口，双模式均可达；该偏差已在
 * docs/checklists/drp-material.md 第七/十一节登记为显式偏差，未擅自改动旧源码语义。
 *
 * T-0066：选择类别弹窗移除内联挂载属性（appendToBody=false），改由默认 teleport 渲染。
 */
import { computed, ref } from 'vue'
import MaterialCatalogPanel from '../components/MaterialCatalogPanel.vue'
import MaterialCategoryTreePanel from '../components/MaterialCategoryTreePanel.vue'
import type { MaterialCatalogItem, MaterialCategoryNode } from '@/api/drp-material'
import type { MaterialCatalogMode } from '../types'

const switchType = ref<MaterialCatalogMode>(1)
const categoryId = ref<number | string | null>(null)
const categorySelectVisible = ref(false)
const selectedCategory = ref<MaterialCategoryNode | null>(null)
const editingRow = ref<MaterialCatalogItem | null>(null)
const catalogPanel = ref<InstanceType<typeof MaterialCatalogPanel> | null>(null)

const isStandard = computed(() => switchType.value === 1)

function switchToStandardCatalog() {
  switchType.value = 1
  void catalogPanel.value?.reload()
}

function switchToUncheckedCatalog() {
  switchType.value = 2
  void catalogPanel.value?.reload()
}

function onCategorySelected(node: MaterialCategoryNode | null) {
  selectedCategory.value = node
}

function onSelectCategory(row: MaterialCatalogItem) {
  editingRow.value = row
  selectedCategory.value = null
  categorySelectVisible.value = true
}

/** 选择类别确定：回写 categoryId 与 categoryName（旧 handleCategorySelectOk:531-538） */
function onCategorySelectOk() {
  const node = selectedCategory.value
  const row = editingRow.value
  if (node && row) {
    row.categoryId = node.categoryId
    row.categoryName = node.categoryName
  }
  categorySelectVisible.value = false
  editingRow.value = null
}
</script>

<template>
  <div class="material-catalog-view">
    <div class="page-card mode-bar">
      <el-button :type="isStandard ? 'primary' : 'default'" @click="switchToStandardCatalog">
        导入数据
      </el-button>
      <el-button :type="!isStandard ? 'primary' : 'default'" @click="switchToUncheckedCatalog">
        待批改信息
      </el-button>
    </div>

    <div class="page-card">
      <MaterialCatalogPanel
        ref="catalogPanel"
        :mode="switchType"
        :category-id="categoryId"
        :page-size="10"
        :show-checkbox-column="false"
        :show-operation-column="true"
        @select-category="onSelectCategory"
      />
    </div>

    <OaDialog
      v-model="categorySelectVisible"
      title="选择类别"
      width="720px"
      @confirm="onCategorySelectOk"
    >
      <MaterialCategoryTreePanel
        :show-add-button="false"
        :show-edit-button="false"
        :show-delete-button="false"
        :show-check-box="true"
        @category-selected="onCategorySelected"
      />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.material-catalog-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.mode-bar {
  display: flex;
  gap: 8px;
}
</style>
