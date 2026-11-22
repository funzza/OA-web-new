<script setup lang="ts">
/**
 * 物资新增与编辑（T-0027，/drp/goodsEdit；T-0066 补 LI-106 快捷导航）
 * 对照旧前端 src/views/drp/GoodsEdit.vue（198 行）
 *
 * - 工具栏：添加 / 保存 / 删除（旧 :8-11）
 * - 列表：勾选 + 商品名称 + 商品类别 + 单价(元) + 单位 + 数量 + 仓库名称 + 入库时间 + 备注（旧 :81-91）
 * - 添加：弹窗回传后 push 到本地列表（旧 doLicenceOk:144-147）
 * - 保存：勾选项 entrepotDate 转时间戳后 POST /drp/goodsbase/save（数组体，旧 :168-193）
 * - 删除：仅移除本地未保存行（旧 :153-166，不调用接口）
 *
 * LI-106 修复：旧 GoodsEdit.vue:179 以数组体 POST /drp/goodsbase/save，与后端
 * `@RequestBody GoodsbaseDto` 单对象契约不符，旧页保存实际会反序列化失败。
 * 按「接口契约零改动 + 不擅自改变业务规则」原样保留数组体（D17），
 * 并在页面顶部提供前往可用页 /drp/goodsbaseadd（物资入库，单对象提交）的快捷入口。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { saveGoodsbaseApi, type GoodsbaseItem, type GoodsbaseSavePayload } from '@/api/drp-material'
import GoodsEditDialog from '../components/GoodsEditDialog.vue'
import { toNumber } from '../composables/drpMaterialPure'
import { useDict } from '@/components/dict/useDict'

const router = useRouter()
const list = ref<GoodsbaseItem[]>([])
const dialogVisible = ref(false)

/** LI-106：前往可用的物资录入页（旧页保存契约缺陷的替代入口） */
function goToGoodsBaseAdd() {
  void router.push('/drp/goodsbaseadd')
}

const { items: entrepotDict } = useDict('custom', 'entrepot')
const entrepotList = computed<Array<{ keyValue: string | number; valueName: string }>>(() =>
  entrepotDict.value.map((item) => ({
    keyValue: item.keyValue ?? '',
    valueName: item.valueName ?? ''
  }))
)

const checkedRows = computed(() => list.value.filter((item) => item.checked))
const hasChecked = computed(() => checkedRows.value.length > 0)

/** 入库时间转时间戳（旧 util.formatTimeStamp，GoodsEdit.vue:173-175） */
function toTimestamp(value: number | string | null | undefined): number | string {
  if (value === null || value === undefined || value === '') return ''
  const time = new Date(String(value)).getTime()
  return Number.isNaN(time) ? '' : time
}

function onAdd() {
  dialogVisible.value = true
}

function onDialogConfirm(payload: GoodsbaseSavePayload) {
  list.value.push({ ...payload, checked: false })
  ElMessage.success('添加成功')
}

async function onSave() {
  const data = checkedRows.value.map((item) => ({
    ...item,
    entrepotDate: toTimestamp(item.entrepotDate)
  }))
  try {
    await saveGoodsbaseApi(data)
    // 保存成功后将已保存行移出列表（旧 :181-187）
    list.value = list.value.filter((item) => !item.checked)
    ElMessage.success('保存成功！')
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onDelete() {
  try {
    await ElMessageBox.confirm('您确认删除选中数据吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  list.value = list.value.filter((item) => !item.checked)
}

function formatDate(value: number | string | null | undefined): string {
  if (!value) return ''
  const time = toNumber(value)
  if (Number.isNaN(time)) return String(value)
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) return String(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

onMounted(() => {
  // 旧 created 为空实现，列表由添加弹窗填充
})
</script>

<template>
  <div class="goods-edit-view">
    <!-- LI-106：旧页保存契约（数组体）与后端单对象 DTO 不符，提供可用页快捷入口 -->
    <div class="page-card legacy-tip">
      <span class="legacy-tip-text">
        本页为旧版「物资新增与编辑」兼容页（保存走旧版数组体契约，后端实际按单对象解析）；
        新增物资请前往
        <el-link type="primary" @click="goToGoodsBaseAdd">物资入库（/drp/goodsbaseadd）</el-link>
        。
      </span>
    </div>

    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="primary" @click="onAdd">添加</el-button>
        <el-button type="primary" :disabled="!hasChecked" @click="onSave">保存</el-button>
        <el-button type="danger" :disabled="!hasChecked" @click="onDelete">删除</el-button>
      </div>

      <el-table :data="list" border size="small">
        <el-table-column label="勾选" width="60" align="center">
          <template #default="{ row }">
            <el-checkbox v-model="row.checked" />
          </template>
        </el-table-column>
        <el-table-column prop="goodsName" label="商品名称" min-width="140" />
        <el-table-column prop="typeName" label="商品类别" min-width="120" />
        <el-table-column prop="price" label="单价(元)" min-width="100" />
        <el-table-column prop="unit" label="单位" min-width="80" />
        <el-table-column prop="num" label="数量" min-width="80" />
        <!-- 仓库名称列取 entrepot（旧 GoodsEdit.vue:88 { key: 'entrepot', label: '仓库名称' }）；
             弹窗 payload 仅提交 entrepot 键，与旧 GoodShopEdit.vue:288 一致 -->
        <el-table-column prop="entrepot" label="仓库名称" min-width="120" />
        <el-table-column label="入库时间" min-width="120">
          <template #default="{ row }">{{ formatDate(row.entrepotDate) }}</template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="140" />
      </el-table>
    </div>

    <GoodsEditDialog
      v-model="dialogVisible"
      mode="add"
      :entrepot-list="entrepotList"
      @confirm="onDialogConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.goods-edit-view {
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

.legacy-tip {
  background-color: var(--blue-pale);
}

.legacy-tip-text {
  font-size: var(--font-size-small);
  color: var(--text);
  line-height: var(--line-height-base);
}

.page-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
</style>
