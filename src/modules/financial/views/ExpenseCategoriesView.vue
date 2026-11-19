<script setup lang="ts">
/**
 * 费用类别管理主视图（T-0024，/financialManagement/ExpenseCategories）
 * 对照旧前端：src/views/financialManagement/ExpenseCategories.vue:1-371
 * LI-092 落实：
 * - 弹窗标题与 URL 选择统一凭主键 id 判断编辑/新增态（旧 :154 凭 Boolean(code) 误判：
 *   新增子级时预设 code=parentCode+'. 非空，标题显示"编辑科目"且唯一性校验被跳过）；
 * - 新增子级编码占位提示修正为 `例如：${parentCode}.01`（任务卡 §4.2）；
 * - 编码唯一性校验凭 id 排除自身，新增态任何重码均报"编码已存在"
 * 表格：旧版为 row-key=code 的树形表格且无分页，故使用原生 el-table
 * （OaTable 未暴露 tree-props，且本页旧版无分页；原生 el-table 先例见 InvoiceUploadSection.vue:56）
 * 弹窗校验：按仓库约定采用纯函数校验 + ElMessage.warning，弹窗经 OaDialog 默认挂载至 document.body
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addExpenseCategoryApi,
  deleteExpenseCategoryApi,
  fetchAllExpenseCategoriesApi,
  updateExpenseCategoryApi,
  type ExpenseCategoryItem
} from '@/api/financial'
import {
  buildExpenseCategoryDeletePayload,
  buildExpenseCategoryTree,
  getParentCode,
  validateExpenseCategorySubmit,
  type ExpenseCategoryTreeNode
} from '../composables/financialPure'

/** 平铺全量数据（校验唯一性用） */
const allCategories = ref<ExpenseCategoryItem[]>([])
/** 树形列表（展示用） */
const categoryTree = ref<ExpenseCategoryTreeNode[]>([])
const loading = ref(false)

/** 弹窗状态 */
const dialogVisible = ref(false)
const saving = ref(false)
const currentCategory = reactive({
  id: null as number | string | null,
  code: '',
  name: ''
})
/** 新增子级时的父编码（根级为空串） */
const parentCode = ref('')

/**
 * 构造弹窗初始表单（铁律 5：弹窗重开全量重置）
 * currentCategory 全部状态字段：id / code / name，三处 handle 均先以本函数展开覆盖，杜绝残留
 */
function createInitialCategory(): {
  id: number | string | null
  code: string
  name: string
} {
  return { id: null, code: '', name: '' }
}

/** 空串/缺失归一为 null（铁律 4：防 Jackson2Object `null -> ""` 污染主键判态，严禁裸 `??`） */
function normalizeId(value: number | string | null | undefined): number | string | null {
  return value === '' || value === null || value === undefined ? null : value
}

/** 是否编辑态：凭主键 id 判断（LI-092，旧凭 Boolean(code) 误判） */
const isEdit = computed(() => Boolean(currentCategory.id))

const dialogTitle = computed(() => (isEdit.value ? '编辑科目' : '新增科目'))

/** 编码占位提示：新增子级为 `例如：${parentCode}.01`，根级为 4 位数字提示（LI-092 修正子级提示） */
const codePlaceHolder = computed(() =>
  parentCode.value ? `例如：${parentCode.value}.01` : '请输入4位数字编码，如：6602'
)

async function loadData() {
  loading.value = true
  try {
    const list = await fetchAllExpenseCategoriesApi()
    allCategories.value = list || []
    categoryTree.value = buildExpenseCategoryTree(allCategories.value)
  } catch {
    // DEFECT-02（T-0058）：数据接口业务异常时安全置空并交由 http 拦截器统一弹错，
    // 避免未捕获 Promise 拒绝成为 pageerror。
    allCategories.value = []
    categoryTree.value = []
  } finally {
    loading.value = false
  }
}

/** 新增根科目（对齐旧 :253-261） */
function handleAddRoot() {
  parentCode.value = ''
  Object.assign(currentCategory, createInitialCategory())
  dialogVisible.value = true
}

/** 新增子级：预设 code = parentCode + '.'，但编辑态凭 id 判断（LI-092） */
function handleAddChildren(row: ExpenseCategoryTreeNode) {
  parentCode.value = String(row.code ?? '')
  Object.assign(currentCategory, { ...createInitialCategory(), code: `${parentCode.value}.` })
  dialogVisible.value = true
}

/** 编辑：整行回填并带上父编码（对齐旧 :296-300）；主键显式空串归一，全量重置式赋值杜绝残留 */
function handleEdit(row: ExpenseCategoryTreeNode) {
  parentCode.value = getParentCode(row.code)
  Object.assign(currentCategory, {
    ...createInitialCategory(),
    id: normalizeId(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? '')
  })
  dialogVisible.value = true
}

/** 删除：按有无子科目区分确认文案（对齐旧 :272-295） */
async function handleDelete(row: ExpenseCategoryTreeNode) {
  const hasChildren = Array.isArray(row.children) && row.children.length > 0
  const message = hasChildren
    ? '含有子科目，确定要删除当前科目及其子科目？'
    : '确定要删除当前科目？'
  try {
    await ElMessageBox.confirm(message, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: hasChildren ? 'warning' : 'info'
    })
  } catch {
    return
  }
  await deleteExpenseCategoryApi(buildExpenseCategoryDeletePayload(row))
  ElMessage.success('删除成功')
  void loadData()
}

/** 提交：纯函数校验通过后按 id 走 update/add（对齐旧 :301-320） */
async function handleSubmit() {
  const check = validateExpenseCategorySubmit({
    code: currentCategory.code,
    name: currentCategory.name,
    id: currentCategory.id,
    parentCode: parentCode.value,
    allCategories: allCategories.value
  })
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    if (currentCategory.id) {
      // 编辑：请求体 { id, code, name, parentCode }（任务卡 §4.1.3）
      await updateExpenseCategoryApi({
        id: currentCategory.id,
        code: currentCategory.code,
        name: currentCategory.name,
        parentCode: parentCode.value || undefined
      })
      ElMessage.success('修改成功')
    } else {
      // 新增：请求体 { code, name, parentCode? }，不带 id（任务卡 §4.1.3）
      await addExpenseCategoryApi({
        code: currentCategory.code,
        name: currentCategory.name,
        parentCode: parentCode.value || undefined
      })
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    void loadData()
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="expense-categories-view">
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button type="primary" @click="handleAddRoot">新增根科目</el-button>
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="categoryTree"
        row-key="code"
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
        border
        stripe
        class="category-table"
      >
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="code" label="科目编码" min-width="150" />
        <el-table-column prop="name" label="科目名称" min-width="200" show-overflow-tooltip />
        <el-table-column label="操作" width="260" align="center" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button
                link
                type="primary"
                @click="handleAddChildren(row as ExpenseCategoryTreeNode)"
                >新增子级</el-button
              >
              <el-button link type="primary" @click="handleEdit(row as ExpenseCategoryTreeNode)"
                >编辑</el-button
              >
              <el-button link type="danger" @click="handleDelete(row as ExpenseCategoryTreeNode)"
                >删除</el-button
              >
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <OaDialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="550px"
      :confirm-loading="saving"
      @confirm="handleSubmit"
    >
      <el-form :model="currentCategory" label-width="100px">
        <el-form-item label="科目编码：" required>
          <el-input v-model.trim="currentCategory.code" :placeholder="codePlaceHolder" />
        </el-form-item>
        <el-form-item label="科目名称：" required>
          <el-input v-model.trim="currentCategory.name" placeholder="请输入科目名称" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.table-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.category-table {
  width: 100%;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
