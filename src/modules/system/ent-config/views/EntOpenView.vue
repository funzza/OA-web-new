<script setup lang="ts">
/**
 * 企业开通管理主视图（T-0016，/system/open）
 * 对照旧前端：src/views/system/open/EntGrid.vue:1-446
 * - 查询条件：企业名称(entName)、省份、城市、启用状态（旧 EntGrid.vue:79-87 paramData 收敛）
 * - 删除后重置查询回第 1 页；启停用/重置密码/保存后按当前查询参数重查
 * - 分配菜单跳转 /system/entmenu 并携带 entId 与 entUserId（旧代码经 vuex 传 smEnt，新实现改 query）
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import EntEditDialog from '../components/EntEditDialog.vue'
import EntAdminConfigDialog from '../components/EntAdminConfigDialog.vue'
import {
  deleteSmEntApi,
  disableSmEntApi,
  enableSmEntApi,
  listProvinceApi,
  listSubAreaApi,
  pageSmEntApi,
  resetEntPwdApi,
  type AreaItem,
  type SmEntItem
} from '@/api/system/entConfig'
import {
  canAssignEntAccount,
  canAssignEntMenu,
  canResetEntPwd,
  getEntStateText
} from '../composables/entConfigPure'
import { DEFAULT_ENT_QUERY } from '../types'

const router = useRouter()

/** 查询参数（对齐旧 EntGrid.vue:79-87 的 paramData，pageSize 原样保留 5） */
const query = reactive({ ...DEFAULT_ENT_QUERY })

const loading = ref(false)
const entList = ref<SmEntItem[]>([])
const total = ref(0)
/** 省份下拉（旧 EntEdit.vue:351-355 getProvinces 同源 listProvince） */
const provinces = ref<AreaItem[]>([])
/** 城市下拉（旧 EntEdit.vue:357-364 getCurCities 同源 listSubArea） */
const cities = ref<AreaItem[]>([])

/** 启用状态查询选项（'' 全部 / 1 已启用 / 0 未启用） */
const stateOptions = [
  { label: '全部', value: '' },
  { label: '已启用', value: 1 },
  { label: '未启用', value: 0 }
]

/** 企业编辑弹窗与分配账号弹窗状态 */
const entEditVisible = ref(false)
const entAdminVisible = ref(false)
const currentEntRow = ref<SmEntItem | null>(null)

/** 加载省份下拉 */
async function loadProvinces() {
  try {
    provinces.value = (await listProvinceApi()) || []
  } catch {
    provinces.value = []
  }
}

/** 按省份加载城市下拉（旧 EntEdit.vue:36 @input="getCurCities" 同源逻辑） */
async function loadCities(provinceId: number | string | '') {
  if (provinceId === '' || provinceId === null || provinceId === undefined) {
    cities.value = []
    return
  }
  try {
    cities.value = (await listSubAreaApi(provinceId)) || []
  } catch {
    cities.value = []
  }
}

/** 查询企业分页 */
async function loadEntData() {
  loading.value = true
  try {
    const res = await pageSmEntApi(query)
    entList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：重置回第 1 页 */
function handleSearch() {
  query.pageNo = 1
  loadEntData()
}

/** 刷新：按当前查询条件与页码重查（旧 EntGrid.vue:306-310 onRefresh） */
function handleRefresh() {
  loadEntData()
}

/** 重置：恢复初始查询条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_ENT_QUERY)
  cities.value = []
  loadEntData()
}

/** 分页切换 */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  loadEntData()
}

/** 省份切换：清空城市并重载城市下拉 */
function handleProvinceChange(value: number | string | '') {
  query.cityId = ''
  loadCities(value)
}

/** 添加 */
function handleAdd() {
  currentEntRow.value = null
  entEditVisible.value = true
}

/** 编辑 */
function handleEdit(row: SmEntItem | Record<string, unknown>) {
  currentEntRow.value = row as SmEntItem
  entEditVisible.value = true
}

/** 分配账号 */
function handleAssignAccount(row: SmEntItem | Record<string, unknown>) {
  currentEntRow.value = row as SmEntItem
  entAdminVisible.value = true
}

/** 分配菜单：携带 entId 与 entUserId 跳转企业菜单分配页 */
function handleAssignMenu(row: SmEntItem | Record<string, unknown>) {
  const ent = row as SmEntItem
  router.push(`/system/entmenu?entId=${ent.entId}&entUserId=${ent.entUserId}`)
}

/** 启用/停用：按当前查询参数重查（旧 EntGrid.vue:285-303） */
async function handleToggleState(row: SmEntItem | Record<string, unknown>) {
  const ent = row as SmEntItem
  const entName = ent.fullName || ent.shortName || ''
  const isEnabled = Number(ent.state) === 1
  const message = isEnabled
    ? `您确定停用【${entName}】企业吗？`
    : `您确定启用【${entName}】企业吗？`
  try {
    await ElMessageBox.confirm(message, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (isEnabled) {
    await disableSmEntApi(ent.entId)
    ElMessage.success('已停用！')
  } else {
    await enableSmEntApi(ent.entId)
    ElMessage.success('已启用！')
  }
  loadEntData()
}

/** 删除：重置查询条件并回第 1 页（旧 EntGrid.vue:266-282 reloadData 语义） */
async function handleDelete(row: SmEntItem | Record<string, unknown>) {
  const ent = row as SmEntItem
  const entName = ent.fullName || ent.shortName || '未知'
  try {
    await ElMessageBox.confirm(`您确认删除企业【${entName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await deleteSmEntApi(ent.entId)
  ElMessage.success('删除成功！')
  Object.assign(query, DEFAULT_ENT_QUERY)
  cities.value = []
  loadEntData()
}

/** 重置企业管理员密码为初始密码(000000)（旧 EntGrid.vue:397-409） */
async function handleResetPwd(row: SmEntItem | Record<string, unknown>) {
  const ent = row as SmEntItem
  const entName = ent.fullName || ent.shortName || '未知'
  try {
    await ElMessageBox.confirm(
      `您确定将企业【${entName}】企业管理员密码重置为初始密码(000000) 吗？`,
      '提示',
      { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  await resetEntPwdApi({ entId: ent.entId })
  ElMessage.success('密码重置成功！')
  loadEntData()
}

/** 弹窗保存完成：按当前查询参数重查 */
function handleSaved() {
  loadEntData()
}

onMounted(() => {
  loadProvinces()
  loadEntData()
})
</script>

<template>
  <div class="ent-open-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="企业名称：">
        <el-input
          v-model="query.entName"
          placeholder="企业全称/简称/拼音"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="省份：">
        <el-select
          v-model="query.provinceId"
          placeholder="请选择省份"
          clearable
          class="query-select"
          @change="handleProvinceChange"
        >
          <el-option
            v-for="item in provinces"
            :key="String(item.areaId)"
            :label="item.areaName"
            :value="item.areaId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="城市：">
        <el-select v-model="query.cityId" placeholder="请选择城市" clearable class="query-select">
          <el-option
            v-for="item in cities"
            :key="String(item.areaId)"
            :label="item.areaName"
            :value="item.areaId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="启用状态：">
        <el-select v-model="query.state" placeholder="请选择..." clearable class="query-select">
          <el-option
            v-for="item in stateOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="entList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="entId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
        </div>
      </template>

      <el-table-column prop="fullName" label="企业全称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="shortName" label="简称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="areaName" label="大区" min-width="100" show-overflow-tooltip />
      <el-table-column prop="province" label="省份" min-width="100" show-overflow-tooltip />
      <el-table-column prop="city" label="城市" min-width="100" show-overflow-tooltip />
      <el-table-column prop="entAddress" label="地址" min-width="180" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" min-width="70" align="center" />
      <el-table-column label="启用状态" min-width="100">
        <template #default="{ row }">
          <el-tag v-if="Number(row.state) === 1" type="success">{{
            getEntStateText(row.state)
          }}</el-tag>
          <el-tag v-else type="info">{{ getEntStateText(row.state) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column
        prop="entLoginCode"
        label="企业管理员账号"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column
        prop="sysLoginCode"
        label="平台管理员账号"
        min-width="140"
        show-overflow-tooltip
      />

      <el-table-column label="操作" min-width="300" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="handleToggleState(row)"
            >
              停用
            </el-button>
            <el-button v-else link type="success" @click="handleToggleState(row)">启用</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button
              v-if="canAssignEntAccount(row)"
              link
              type="primary"
              @click="handleAssignAccount(row)"
            >
              分配账号
            </el-button>
            <el-button v-if="canResetEntPwd(row)" link type="warning" @click="handleResetPwd(row)">
              重置密码
            </el-button>
            <el-button
              v-if="canAssignEntMenu(row)"
              link
              type="primary"
              @click="handleAssignMenu(row)"
            >
              分配菜单
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <EntEditDialog v-model="entEditVisible" :ent-row="currentEntRow" @saved="handleSaved" />
    <EntAdminConfigDialog v-model="entAdminVisible" :ent-row="currentEntRow" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-select {
  width: 160px;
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
  gap: 6px;
}
</style>
