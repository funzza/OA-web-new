<script setup lang="ts">
/**
 * 车辆类型配置主视图（T-0025，/car/cartype）
 * 对照旧前端：src/views/car/car_type/CarType.vue:1-225
 * - 工具栏：添加（弹窗输入车辆类型名称，空值拦截旧 :190-193）
 * - 表格列：序号/车牌类型名称/创建日期/操作（删除）
 * - 保存：GET /car/type/save/carType，参数 carTypeNames（旧 :194-196，后端 List<String>）
 * - 删除：GET /car/type/batchRemove/carType，参数 carTypeIds（旧 :179-182）
 * 说明：旧版删除按钮取行内点击选中的 form.carTypeId（行点击与删除可脱耦，
 * 未选行时传空），新实现按所点行直接删除，对外参数契约不变
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  batchRemoveCarTypeApi,
  pageCarTypeApi,
  saveCarTypeApi,
  type CarTypeListItem
} from '@/api/car-qual'
import {
  buildCarTypeRemoveParams,
  buildCarTypeSaveParams,
  validateCarTypeName,
  withSerialNumbers
} from '../composables/carQualPure'
import { DEFAULT_CAR_TYPE_QUERY } from '../types'

/** 分页参数（旧 :103-104，pageSize 固定 10） */
const page = reactive({ ...DEFAULT_CAR_TYPE_QUERY })

const loading = ref(false)
const carTypeList = ref<CarTypeListItem[]>([])
const total = ref(0)

/** 新增弹窗状态 */
const dialogVisible = ref(false)
const carTypeName = ref('')
const saving = ref(false)

async function loadData() {
  loading.value = true
  try {
    const res = await pageCarTypeApi({ pageNum: page.pageNum, pageSize: page.pageSize })
    carTypeList.value = withSerialNumbers<CarTypeListItem>(res.list)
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

/** 添加：打开弹窗（对齐旧 :168-171 addCarMessage 清空名称） */
function handleAdd() {
  carTypeName.value = ''
  dialogVisible.value = true
}

/** 保存：空值拦截 → carTypeNames 保存（对齐旧 :188-203） */
async function handleSubmit() {
  const check = validateCarTypeName(carTypeName.value)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await saveCarTypeApi(buildCarTypeSaveParams(carTypeName.value.trim()))
    ElMessage.success('保存成功！')
    dialogVisible.value = false
    void loadData()
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}

/** 删除：确认后按所点行传 carTypeIds（对齐旧 :173-187 确认文案） */
async function handleDelete(row: CarTypeListItem) {
  try {
    await ElMessageBox.confirm('您确认要删除该车牌类型?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await batchRemoveCarTypeApi(buildCarTypeRemoveParams(row.carTypeId ?? ''))
  ElMessage.success('删除成功！')
  page.pageNum = 1
  void loadData()
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="car-type-view">
    <OaTable
      :list="carTypeList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNum"
      :page-size="page.pageSize"
      row-key="carTypeId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">添加</el-button>
        </div>
      </template>

      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column prop="typeName" label="车牌类型名称" min-width="200" show-overflow-tooltip />
      <el-table-column prop="createTime" label="创建日期" min-width="180" show-overflow-tooltip />
      <el-table-column label="操作" width="90" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <OaDialog
      v-model="dialogVisible"
      title="新增车辆类型"
      width="480px"
      :confirm-loading="saving"
      @confirm="handleSubmit"
    >
      <el-form label-width="110px">
        <el-form-item label="车辆类型名称：" required>
          <el-input v-model.trim="carTypeName" maxlength="30" placeholder="输入车辆类型名称" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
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
