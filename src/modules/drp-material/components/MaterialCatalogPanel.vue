<script setup lang="ts">
/**
 * 材料字典面板（双模式，T-0027）
 * 对照旧前端 src/views/material/MaterialCatalog.vue（778 行）
 *
 * 模式 1（标准材料目录）：表格 + 分页 + 行勾选回传（旧 :16-133）
 * 模式 2（待批改信息）：可编辑表格 + 完成批改/标记非材料 + 提交（旧 :135-287）
 *
 * 旧缺陷修复与差异（详见 docs/checklists/drp-material.md 第七节）：
 * - 旧 enableV1 恒为 false（:395），"待批改信息"入口永不可达；新仓按任务卡
 *   §4.1.3 要求实现 pageUnCheckedMaterials / saveCheckedMaterials 两个接口，
 *   双模式均可达。
 * - 旧 @expand-change="handleExpandChange"（:17）未定义方法，移除该死绑定。
 * - 旧 import SealSetting（:310）从未使用，移除死引用。
 * - 旧待批改行底色硬编码 #ffcccc / #aff1b8（:667-670），改用设计令牌。
 *
 * T-0066 返工（外部审查 P1）：
 * - 分页计数改走 resolvePageCount 判空助手，防空串被 Number("") 错算为 0；
 * - checked / notMaterial 读取一律 `=== true` 判定（后端 Jackson null -> "" 下
 *   兼容 `boolean | ''` 两种线级形态），提交前归一为布尔，杜绝后端
 *   MaterialDictionaryController.saveCheckedMaterials 的 `if (getChecked())`
 *   包装类拆箱 NPE。
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  pageMaterialDictionaryApi,
  pageUncheckedMaterialsApi,
  saveCheckedMaterialsApi,
  type MaterialCatalogItem
} from '@/api/drp-material'
import {
  buildUncheckedTableRows,
  findFirstUnfinishedUncheckedRow,
  isPageJumpOk,
  resolvePageCount,
  resolveUncheckedStatusText,
  validateUncheckedMaterialRow
} from '../composables/drpMaterialPure'
import type { MaterialCatalogMode } from '../types'

const props = withDefaults(
  defineProps<{
    /** 1 标准材料目录 / 2 待批改信息 */
    mode?: MaterialCatalogMode
    /** 材料类别 id（联动查询） */
    categoryId?: number | string | null
    pageSize?: number
    showCheckboxColumn?: boolean
    showOperationColumn?: boolean
    showCategoryNameColumn?: boolean
    showUnitColumn?: boolean
    showReferencePriceColumn?: boolean
    showLatestPurchasePriceColumn?: boolean
    showRemarkColumn?: boolean
  }>(),
  {
    mode: 1,
    categoryId: null,
    pageSize: 10,
    showCheckboxColumn: false,
    showOperationColumn: true,
    showCategoryNameColumn: true,
    showUnitColumn: true,
    showReferencePriceColumn: true,
    showLatestPurchasePriceColumn: true,
    showRemarkColumn: true
  }
)

const emit = defineEmits<{
  (e: 'catalog-selected', row: MaterialCatalogItem | null): void
  (e: 'select-category', row: MaterialCatalogItem): void
}>()

const loading = ref(false)
const list = ref<MaterialCatalogItem[]>([])
const total = ref(0)
const pages = ref(1)
const toPage = ref<string | number>('')
const pageNo = ref(1)

const isUnchecked = computed(() => props.mode === 2)
const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))

async function loadStandard() {
  loading.value = true
  try {
    const res = await pageMaterialDictionaryApi({
      pageNo: pageNo.value,
      pageSize: props.pageSize,
      categoryId: props.categoryId
    })
    const rows = Array.isArray(res?.list) ? res.list : []
    rows.forEach((item) => {
      item.checked = false
    })
    list.value = rows
    // 必查④：后端 Jackson null -> ""，空串不触发 ?? 且 Number("") 为 0，统一走判空助手
    total.value = resolvePageCount(res?.total, 0)
    pages.value = resolvePageCount(res?.pages, 1)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function loadUnchecked() {
  loading.value = true
  try {
    const res = await pageUncheckedMaterialsApi({ pageNo: pageNo.value, pageSize: props.pageSize })
    list.value = buildUncheckedTableRows(res?.list)
    // 必查④：同上，空串分页计数经判空助手归一
    total.value = resolvePageCount(res?.total, 0)
    pages.value = resolvePageCount(res?.pages, 1)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function load() {
  pageNo.value = 1
  toPage.value = ''
  if (isUnchecked.value) {
    void loadUnchecked()
  } else {
    void loadStandard()
  }
}

function onPageChange(page: number) {
  if (pageNo.value === page) return
  pageNo.value = page
  toPage.value = ''
  if (isUnchecked.value) {
    void loadUnchecked()
  } else {
    void loadStandard()
  }
}

function goToCurrPage() {
  pageNo.value = Number(toPage.value)
  if (isUnchecked.value) {
    void loadUnchecked()
  } else {
    void loadStandard()
  }
}

/** 行勾选回传（旧 handleCatalogSelected:505-527，单选语义） */
function onRowCheckedChange(index: number, row: MaterialCatalogItem) {
  // T-0066 返工：checked 线级形态可能为 ""（后端 Jackson null -> ""），一律 === true 判定
  if (row.checked === true) {
    list.value.forEach((item, idx) => {
      if (idx !== index) item.checked = false
    })
    emit('catalog-selected', row)
  } else {
    emit('catalog-selected', null)
  }
}

/** 待批改行「选择材料类别」按钮（旧 :183-192） */
function onSelectCategoryClick(row: MaterialCatalogItem) {
  emit('select-category', row)
}

/** 完成批改 / 重新批改（旧 setChecked:591-621 前三项校验） */
function setChecked(row: MaterialCatalogItem) {
  const check = validateUncheckedMaterialRow(row)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  // T-0066 返工："" / false 均视为未批改，切换后写回布尔，不把空串当有效勾选态
  row.checked = row.checked !== true
}

/** 标记为非材料 / 恢复为材料（旧 setNotMaterial:623-642） */
function setNotMaterial(row: MaterialCatalogItem) {
  row.notMaterial = row.notMaterial !== true
}

/** 提交（旧 submitCheckedMaterials:673-691） */
async function submitCheckedMaterials() {
  const unfinished = findFirstUnfinishedUncheckedRow(list.value)
  if (unfinished) {
    ElMessage.warning(`请完成初始材料名称为：${unfinished.materialName}的行的批改`)
    return
  }
  try {
    // T-0066 返工：提交前把 checked / notMaterial 归一为布尔，
    // 严防后端 Jackson null -> "" 形态经 `if (materialRaw.getChecked())` 拆箱 NPE
    // （MaterialDictionaryController.java:130）
    const payload = list.value.map((item) => ({
      ...item,
      checked: item.checked === true,
      notMaterial: item.notMaterial === true
    }))
    await saveCheckedMaterialsApi(payload)
    ElMessage.success('保存成功')
    await loadUnchecked()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

watch(
  () => [props.mode, props.categoryId, props.pageSize],
  () => {
    load()
  },
  { immediate: true }
)

defineExpose({ reload: load, submit: submitCheckedMaterials })
</script>

<template>
  <div class="material-catalog-panel">
    <el-table v-loading="loading" :data="list" border size="small" row-key="materialCode">
      <el-table-column v-if="showCheckboxColumn" label="选择" width="60" align="center">
        <template #default="{ row, $index }">
          <el-checkbox v-model="row.checked" @change="onRowCheckedChange($index, row)" />
        </template>
      </el-table-column>

      <!-- 材料名称：待批改模式拆为"初始材料名称"与"修正材料名称"两列（旧 :147-159） -->
      <template v-if="isUnchecked">
        <el-table-column prop="materialName" label="初始材料名称" width="200" />
        <el-table-column label="修正材料名称" width="200">
          <template #default="{ row }">
            <el-input
              v-if="row.notMaterial !== true"
              v-model="row.standardMaterialName"
              :readonly="row.checked === true"
            />
            <span v-else>{{ row.standardMaterialName }}</span>
          </template>
        </el-table-column>
      </template>
      <el-table-column v-else prop="materialName" label="材料名称" width="200" />

      <!-- 规格型号：仅标准目录模式展示（旧 :60-65；待批改表无此列） -->
      <el-table-column v-if="!isUnchecked" prop="specification" label="规格型号" width="200" />

      <!-- 单位列：待批改模式标题为"初始材料单位"（旧 :161），标准模式为"单位"（旧 :67） -->
      <el-table-column
        v-if="showUnitColumn"
        :label="isUnchecked ? '初始材料单位' : '单位'"
        width="110"
      >
        <template #default="{ row }">
          <span v-if="!row.editing">{{ row.unit }}</span>
          <el-input v-else v-model="row.unit" />
        </template>
      </el-table-column>

      <el-table-column v-if="isUnchecked" label="修正材料单位" width="110">
        <template #default="{ row }">
          <el-input
            v-if="row.notMaterial !== true"
            v-model="row.standardUnit"
            :readonly="row.checked === true"
          />
          <span v-else>{{ row.standardUnit }}</span>
        </template>
      </el-table-column>

      <el-table-column v-if="showCategoryNameColumn" label="材料类别" width="220">
        <template #default="{ row }">
          <span v-if="isUnchecked && row.categoryName && row.checked === true">{{
            row.categoryName
          }}</span>
          <el-button
            v-else-if="isUnchecked && row.checked !== true && row.notMaterial !== true"
            link
            type="primary"
            size="small"
            @click="onSelectCategoryClick(row)"
          >
            {{ row.categoryName ? `${row.categoryName}（点击可重选）` : '请选择' }}
          </el-button>
          <span v-else-if="isUnchecked">{{ row.categoryName || '/' }}</span>
          <span v-else-if="row.categoryName">{{ row.categoryName }}</span>
          <span v-else>/</span>
        </template>
      </el-table-column>

      <!-- 参考单价 / 最新采购价 / 备注：仅标准目录模式展示（旧 :74-93；待批改表无此三列） -->
      <el-table-column
        v-if="showReferencePriceColumn && !isUnchecked"
        prop="referencePrice"
        label="参考单价（元）"
        width="120"
      />
      <el-table-column
        v-if="showLatestPurchasePriceColumn && !isUnchecked"
        prop="latestPurchasePrice"
        label="最新采购价（元）"
        width="130"
      />
      <el-table-column
        v-if="showRemarkColumn && !isUnchecked"
        prop="remark"
        label="备注"
        min-width="160"
      />

      <el-table-column
        v-if="isUnchecked && showUnitColumn"
        label="批改状态"
        width="100"
        align="center"
      >
        <template #default="{ row }">
          <span
            :class="
              row.notMaterial === true
                ? 'status-danger'
                : row.checked === true
                  ? 'status-success'
                  : ''
            "
          >
            {{ resolveUncheckedStatusText(row) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column v-if="isUnchecked && showOperationColumn" label="操作" width="200">
        <template #default="{ row }">
          <el-button v-if="row.notMaterial !== true" link type="primary" @click="setChecked(row)">
            {{ row.checked === true ? '重新批改' : '完成批改' }}
          </el-button>
          <el-button v-if="row.checked !== true" link type="danger" @click="setNotMaterial(row)">
            {{ row.notMaterial === true ? '恢复为材料' : '标记为非材料' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div v-if="isUnchecked" class="submit-row">
      <el-button type="primary" @click="submitCheckedMaterials">提交</el-button>
    </div>

    <div class="catalog-pagination">
      <el-pagination
        :current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        background
        @current-change="onPageChange"
      />
      <el-input v-model="toPage" style="width: 90px" placeholder="页码" />
      <el-button :disabled="!isGoOk" @click="goToCurrPage">跳转</el-button>
      <span class="total-text">{{ pageSize }}条/页 | 共 {{ total }} 条</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.material-catalog-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.submit-row {
  display: flex;
  justify-content: flex-end;
}

.catalog-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.total-text {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.status-danger {
  color: var(--red);
}

.status-success {
  color: var(--green);
}
</style>
