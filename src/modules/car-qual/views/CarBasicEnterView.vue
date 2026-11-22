<script setup lang="ts">
/**
 * 车辆基础信息录入主视图（T-0025，/car/bmenter）
 * 对照旧前端：src/views/car/basic_message/BasicMessage.vue:1-451
 * - 工具栏：导入（Excel 上传 POST /car/manage/carinfo/import）、下载模板
 *   （LI-100④ 旧 :250 window.open 直拼 token → Blob 下载）、添加
 * - 表格列：序号/车牌号/车架号/型号/登记证书号/发动机号码/年检时间/维修保养时间/保险到期时间/操作
 * - 行操作：编辑、删除、停用（state=1）、启用（state=0），确认话术与旧版一致
 *   （T-0066 返工项 1：state 显式判空后比较，空串/null/undefined 两按钮均不渲染）
 * - 弹窗：CarBasicEditDialog（LI-100② 日期控件统一 el-date-picker）
 */
import { onMounted, reactive, ref } from 'vue'
import { Upload } from '@element-plus/icons-vue'
import type { UploadFile, UploadInstance } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import {
  batchRemoveCarApi,
  disableCarApi,
  downloadCarTemplateApi,
  enableCarApi,
  importCarInfoApi,
  listCarTypeDropdownApi,
  pageCarInfoApi,
  type CarInfoListItem,
  type CarTypeOption
} from '@/api/car-qual'
import {
  buildCarInfoListParams,
  buildCarRemoveParams,
  buildCarStateParams,
  formatDateSafe,
  isCarStateDisabled,
  isCarStateEnabled,
  withSerialNumbers
} from '../composables/carQualPure'
import { DEFAULT_CAR_INFO_QUERY } from '../types'
import CarBasicEditDialog from '../components/CarBasicEditDialog.vue'

/** 分页参数（旧 :213-214，pageSize 固定 10） */
const page = reactive({ ...DEFAULT_CAR_INFO_QUERY })

const loading = ref(false)
const importing = ref(false)
const downloading = ref(false)
const uploadRef = ref<UploadInstance | null>(null)
const carList = ref<CarInfoListItem[]>([])
const total = ref(0)
const typeList = ref<CarTypeOption[]>([])

/** 新增/编辑弹窗状态 */
const dialogVisible = ref(false)
const editingCar = ref<CarInfoListItem | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await pageCarInfoApi(buildCarInfoListParams(page))
    carList.value = withSerialNumbers<CarInfoListItem>(res.list)
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNum = params.pageSize !== page.pageSize ? 1 : params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 下载导入模板（LI-100④：Blob 鉴权下载，路径 /car/manage/file/download） */
async function handleDownloadTemplate() {
  downloading.value = true
  try {
    await downloadCarTemplateApi()
  } finally {
    downloading.value = false
  }
}

/** Excel 导入（对齐旧 :300-313：上传后提示并刷新；旧无扩展名校验，保持原样） */
async function handleImport(uploadFile: UploadFile) {
  const raw = uploadFile.raw
  if (!raw) {
    uploadRef.value?.clearFiles()
    return
  }
  importing.value = true
  try {
    await importCarInfoApi(raw)
    ElMessage.success('导入成功 ！')
    void loadData()
  } catch {
    // 导入失败提示由 http 拦截器统一处理，避免未捕获拒绝
  } finally {
    importing.value = false
    uploadRef.value?.clearFiles()
  }
}

/** 添加（对齐旧 :331-334：重置表单） */
function handleAdd() {
  editingCar.value = null
  dialogVisible.value = true
}

/** 编辑：整行回填（对齐旧 :335-338 updateCarMessage 打开弹窗，行数据由 rowClicked 已填入） */
function handleEdit(row: CarInfoListItem) {
  editingCar.value = row
  dialogVisible.value = true
}

/** 删除：确认后批量删除（对齐旧 :339-353 确认文案与参数） */
async function handleDelete(row: CarInfoListItem) {
  try {
    await ElMessageBox.confirm('您确认要删除该车辆信息?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await batchRemoveCarApi(buildCarRemoveParams(row.carId ?? ''))
  ElMessage.success('删除成功！')
  page.pageNum = 1
  void loadData()
}

/** 停用（对齐旧 :407-416 确认文案与成功提示） */
async function handleDisable(row: CarInfoListItem) {
  try {
    await ElMessageBox.confirm('您确认停用吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await disableCarApi(buildCarStateParams(row.carId ?? ''))
  ElMessage.success('停用成功！')
  void loadData()
}

/** 启用（对齐旧 :395-404 确认文案与成功提示） */
async function handleEnable(row: CarInfoListItem) {
  try {
    await ElMessageBox.confirm('您确认启用吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await enableCarApi(buildCarStateParams(row.carId ?? ''))
  ElMessage.success('启用成功！')
  void loadData()
}

onMounted(() => {
  void listCarTypeDropdownApi()
    .then((list) => {
      typeList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      typeList.value = []
    })
  void loadData()
})
</script>

<template>
  <div class="car-basic-enter-view">
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-actions">
          <el-upload
            ref="uploadRef"
            :auto-upload="false"
            :limit="1"
            accept=".xls,.xlsx"
            :show-file-list="false"
            :on-change="(file) => handleImport(file)"
          >
            <el-button :icon="Upload" :loading="importing">导入</el-button>
          </el-upload>
          <el-button :loading="downloading" @click="handleDownloadTemplate">下载模板</el-button>
          <el-button type="primary" @click="handleAdd">添加</el-button>
        </div>
      </div>

      <OaTable
        :list="carList"
        :total="total"
        :loading="loading"
        :page-no="page.pageNum"
        :page-size="page.pageSize"
        row-key="carId"
        @pagination-change="handlePaginationChange"
      >
        <el-table-column prop="serialNum" label="序号" width="60" align="center" />
        <el-table-column prop="carNo" label="车牌号" min-width="110" show-overflow-tooltip />
        <el-table-column prop="vin" label="车架号" min-width="150" show-overflow-tooltip />
        <el-table-column prop="carTypeName" label="型号" min-width="110" show-overflow-tooltip />
        <el-table-column prop="certNo" label="登记证书号" min-width="140" show-overflow-tooltip />
        <el-table-column
          prop="engineNum"
          label="发动机号码"
          min-width="140"
          show-overflow-tooltip
        />
        <el-table-column label="年检时间" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ formatDateSafe(row.annualTime, 'YYYY-MM-DD') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="维修保养时间" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ formatDateSafe(row.maintenanceTime, 'YYYY-MM-DD') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="保险到期时间" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ formatDateSafe(row.insuranceTime, 'YYYY-MM-DD') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" align="center" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
              <el-button
                v-if="isCarStateEnabled(row.state)"
                link
                type="warning"
                @click="handleDisable(row)"
              >
                停用
              </el-button>
              <el-button
                v-if="isCarStateDisabled(row.state)"
                link
                type="success"
                @click="handleEnable(row)"
              >
                启用
              </el-button>
            </div>
          </template>
        </el-table-column>
      </OaTable>
    </div>

    <CarBasicEditDialog
      v-model="dialogVisible"
      :car="editingCar"
      :type-list="typeList"
      @saved="loadData()"
    />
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

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
