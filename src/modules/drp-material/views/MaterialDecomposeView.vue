<script setup lang="ts">
/**
 * 材料分解表（T-0027，/material/decompose）
 * 对照旧前端 src/views/material/MaterialDecompose.vue（297 行）
 *
 * - 左：材料分类树（showCheckBox=true，旧 :9-17）
 * - 中：材料目录（MaterialCatalogPanel，pageSize=5、复选、隐藏多列，旧 :25-36）
 * - 下：材料配比表 + 编辑/完成/添加/删除（旧 :38-85）
 * - 选子材料弹窗（旧 :90-101）
 * - 接口：POST /materialDecompose/getDecompose（裸 parentMaterialId）与 editSave
 *
 * 校验与组装全部下沉至 drpMaterialPure 纯函数（旧 :154-204）：
 * 至少 2 个材料、子材料必选且不得重复、数量必填；ratioQuantity parseFloat 后提交。
 *
 * T-0066：选子材料弹窗移除内联挂载属性（appendToBody=false），改由默认 teleport 渲染。
 */
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  fetchMaterialDecomposeApi,
  saveMaterialDecomposeApi,
  type MaterialCategoryNode,
  type MaterialDecomposeChild
} from '@/api/drp-material'
import { buildDecomposePayload, validateDecomposeTable } from '../composables/drpMaterialPure'
import MaterialCategoryTreePanel from '../components/MaterialCategoryTreePanel.vue'
import MaterialCatalogPanel from '../components/MaterialCatalogPanel.vue'
import type { MaterialCatalogItem } from '../types'

/** 初始分类 id 固定为 1（旧 MaterialDecompose.vue:117 selectedCategoryId: 1） */
const selectedCategoryId = ref<number | string | null>(1)
const selectedCategory = ref<MaterialCategoryNode | null>(null)
const selectedCatalog = ref<MaterialCatalogItem | null>(null)
const selectedCatalogId = ref<number | string | null>(null)
const isEditing = ref(false)
const decomposeTable = ref<MaterialDecomposeChild[]>([])
const childSelectorVisible = ref(false)
const selectedRowIndex = ref(-1)

function onCategorySelected(node: MaterialCategoryNode | null) {
  selectedCategory.value = node
  selectedCategoryId.value = node?.categoryId ?? null
}

function onCatalogSelected(row: MaterialCatalogItem | null) {
  selectedCatalog.value = row
  selectedCatalogId.value = row?.materialCode ?? null
  if (selectedCatalogId.value) {
    void loadDecompose(selectedCatalogId.value)
  }
}

async function loadDecompose(parentMaterialId: number | string) {
  try {
    const res = await fetchMaterialDecomposeApi(parentMaterialId)
    decomposeTable.value = Array.isArray(res?.childMaterials) ? res.childMaterials : []
  } catch {
    decomposeTable.value = []
  }
}

function startEditing() {
  isEditing.value = true
}

async function finishEditing() {
  const check = validateDecomposeTable(decomposeTable.value)
  if (!check.valid) {
    ElMessage.error(check.message)
    return
  }
  try {
    await saveMaterialDecomposeApi(
      buildDecomposePayload(
        selectedCatalogId.value,
        selectedCatalog.value?.materialName,
        decomposeTable.value
      )
    )
    ElMessage.success('保存成功')
    isEditing.value = false
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

function addMaterial() {
  decomposeTable.value.push({ childMaterialName: '', unit: '', ratioQuantity: '' })
}

function removeMaterial(index: number) {
  decomposeTable.value.splice(index, 1)
}

function openCatalogModal(index: number) {
  selectedRowIndex.value = index
  childSelectorVisible.value = true
}

/** 选中子材料后立即回写（旧 MaterialDecompose.vue:221-226 selectChildMaterial） */
function onChildCatalogSelected(catalog: MaterialCatalogItem | null) {
  if (!catalog) return
  const row = decomposeTable.value[selectedRowIndex.value]
  if (!row) return
  row.childMaterialId = catalog.materialCode
  row.childMaterialName = catalog.materialName
  row.unit = catalog.unit
  childSelectorVisible.value = false
}
</script>

<template>
  <div class="material-decompose-view">
    <div class="decompose-layout">
      <div class="category-col">
        <div class="panel-header">材料分类</div>
        <div class="panel-body">
          <MaterialCategoryTreePanel
            :show-add-button="false"
            :show-edit-button="false"
            :show-delete-button="false"
            :show-check-box="true"
            :show-select-button="false"
            :show-refresh-button="false"
            @category-selected="onCategorySelected"
          />
        </div>
      </div>

      <div class="catalog-col">
        <div class="panel-header">材料目录</div>
        <div class="panel-body">
          <MaterialCatalogPanel
            :category-id="selectedCategoryId"
            :page-size="5"
            :show-checkbox-column="true"
            :show-operation-column="false"
            :show-category-name-column="true"
            :show-unit-column="true"
            :show-reference-price-column="true"
            :show-latest-purchase-price-column="false"
            :show-remark-column="false"
            @catalog-selected="onCatalogSelected"
          />
        </div>

        <div class="ratio-section">
          <div class="ratio-header">
            <span class="ratio-title">材料配比</span>
            <span v-if="selectedCatalog" class="ratio-current"
              >【 {{ selectedCatalog.materialName }} 】</span
            >
            <div v-if="selectedCatalog" class="ratio-actions">
              <el-button v-if="!isEditing" type="primary" size="small" @click="startEditing"
                >编辑</el-button
              >
              <el-button v-else link type="primary" size="small" @click="finishEditing"
                >完成</el-button
              >
              <el-button v-if="isEditing" type="info" size="small" @click="addMaterial"
                >添加</el-button
              >
            </div>
          </div>

          <el-table :data="decomposeTable" border size="small">
            <el-table-column label="材料名称" min-width="200">
              <template #default="{ row }">
                <span v-if="!isEditing">{{ row.childMaterialName }}</span>
                <el-input
                  v-else
                  :model-value="row.childMaterialName"
                  readonly
                  @click="openCatalogModal(decomposeTable.indexOf(row))"
                />
              </template>
            </el-table-column>
            <el-table-column prop="unit" label="单位" min-width="120" />
            <el-table-column label="数量" min-width="140">
              <template #default="{ row }">
                <span v-if="!isEditing">{{ row.ratioQuantity }}</span>
                <el-input v-else v-model="row.ratioQuantity" type="number" size="small" />
              </template>
            </el-table-column>
            <el-table-column v-if="isEditing" label="操作" width="90" align="center">
              <template #default="{ $index }">
                <el-button link type="danger" size="small" @click="removeMaterial($index)"
                  >删除</el-button
                >
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </div>

    <!-- 选择子材料弹窗：复用材料字典面板（旧 MaterialDecompose.vue:90-101 内嵌 MaterialCatalog） -->
    <OaDialog
      v-model="childSelectorVisible"
      title="选择材料"
      width="820px"
      :show-cancel="true"
      :show-confirm="false"
    >
      <MaterialCatalogPanel
        :category-id="null"
        :page-size="10"
        :show-checkbox-column="true"
        :show-operation-column="false"
        :show-category-name-column="false"
        :show-unit-column="false"
        :show-reference-price-column="false"
        :show-latest-purchase-price-column="false"
        :show-remark-column="false"
        @catalog-selected="onChildCatalogSelected"
      />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.decompose-layout {
  display: flex;
  gap: 16px;
  align-items: stretch;
}

.category-col {
  display: flex;
  flex: 0 0 260px;
  flex-direction: column;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.catalog-col {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 16px;
}

.panel-header {
  padding: 10px 14px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  border-bottom: 1px solid var(--table-border);
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 10px;
  overflow: auto;
}

.ratio-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.ratio-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ratio-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.ratio-current {
  font-size: var(--font-size-small);
  color: var(--blue);
}

.ratio-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
</style>
