<script setup lang="ts">
/**
 * 信息列表视图（任务卡 T-0020，/info/index）
 * 对照旧前端：src/views/info/Index.vue:1-88（查询栏与新闻列表）、:94-104（paramData）、
 * :171-248（加载/重置/查询/翻页/跳转/点击）
 * LI-087 落实：点击「重置」时恢复路由携带的 bigCate（旧代码无条件清空为 ''）；
 * 同时剔除旧代码中未被任何模板引用的死方法 onDelete（旧 :237-245）
 * 注意：本页 startTime/endTime 按旧契约传毫秒时间戳（旧 :202-203 formatTimeStamp）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import { getSmDictValByKeyCodeApi } from '@/api/sys/dict'
import { pageInfoApi, type InfoListItem } from '@/api/info'
import type { PageResult } from '@/types/api'
import {
  buildInfoListQuery,
  formatBigCateTitle,
  formatInfoDate,
  resetInfoListQuery,
  toDictOptions
} from '../composables/infoPure'
import { DEFAULT_INFO_LIST_QUERY, IMPORTANCE_OPTIONS, type InfoDictOption } from '../types'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const infoPage = ref<PageResult<InfoListItem>>({ list: [], total: 0, pageSize: 10, pages: 0 })
const toPage = ref<number | string>('')
/** 信息类别字典（GET /sm/dict/getDictValByKeyCode?keyCode=infoBigCate，旧 :189-191） */
const bigCateDict = ref<InfoDictOption[]>([])

/** 查询条件：bigCate 支持从路由 query 初始化（旧 :187） */
const query = reactive({ ...DEFAULT_INFO_LIST_QUERY })

/** 列表标题：分类字典名，未命中为「信息列表」（旧 :212-220） */
const pageTitle = computed(() => formatBigCateTitle(query.bigCate, bigCateDict.value))

/** 页码跳转越界禁用（旧 :175-177） */
const isGoOk = computed(() => {
  const target = Number(toPage.value)
  return Number.isFinite(target) && target >= 1 && target <= (infoPage.value.pages || 0)
})

async function loadData() {
  loading.value = true
  try {
    const res = await pageInfoApi(buildInfoListQuery(query, 'index'))
    infoPage.value = res ?? { list: [], total: 0, pageSize: 10, pages: 0 }
  } catch {
    infoPage.value = { list: [], total: 0, pageSize: 10, pages: 0 }
  } finally {
    loading.value = false
  }
}

/** 拉取信息类别字典（旧 :189-191，失败时保持空字典） */
async function loadBigCateDict() {
  try {
    const res = await getSmDictValByKeyCodeApi('infoBigCate')
    bigCateDict.value = toDictOptions(res)
  } catch {
    bigCateDict.value = []
  }
}

/** 初始化：恢复路由 bigCate 后加载（旧 :186-193） */
function init() {
  query.bigCate = normalizeRouteBigCate(route.query.bigCate)
  void loadData()
}

/** 路由 bigCate 归一化：仅接受字符串/数字，数组与空值按空串处理 */
function normalizeRouteBigCate(value: unknown): string | number {
  if (Array.isArray(value)) {
    const first = value[0]
    return typeof first === 'string' || typeof first === 'number' ? first : ''
  }
  return typeof value === 'string' || typeof value === 'number' ? value : ''
}

function handleSearch() {
  query.pageNo = 1
  toPage.value = ''
  void loadData()
}

/** 重置：保留路由 bigCate（LI-087） */
function handleReset() {
  Object.assign(
    query,
    resetInfoListQuery(DEFAULT_INFO_LIST_QUERY, normalizeRouteBigCate(route.query.bigCate))
  )
  toPage.value = ''
  void loadData()
}

/**
 * 同路由 route.query.bigCate 切换（T-0062）
 * 依据 src/layouts/AppShell.vue:14 的 <router-view /> 无 :key，同实例切换分类时
 * 必须自行监听：全量重置查询条件（保留 LI-087 重置保留路由 bigCate 语义），
 * 清空页码跳转框并重新加载，杜绝残留上一个分类的查询条件
 */
watch(
  () => route.query.bigCate,
  () => {
    Object.assign(
      query,
      resetInfoListQuery(DEFAULT_INFO_LIST_QUERY, normalizeRouteBigCate(route.query.bigCate))
    )
    toPage.value = ''
    void loadData()
  }
)

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  toPage.value = ''
  void loadData()
}

function goToCurrPage() {
  if (!isGoOk.value) return
  query.pageNo = Number(toPage.value)
  void loadData()
}

function onScan(wfInstId: number | string | undefined) {
  router.push({ path: '/info/detail', query: { wfInstId: String(wfInstId ?? '') } })
}

onMounted(() => {
  void loadBigCateDict()
  init()
})
</script>

<template>
  <div class="info-list-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="发布时间：">
        <el-date-picker
          v-model="query.startTime"
          type="datetime"
          placeholder="请选择开始时间"
          format="YYYY-MM-DD HH:mm:ss"
          value-format="YYYY-MM-DD HH:mm:ss"
          clearable
          class="query-datetime"
        />
      </el-form-item>

      <el-form-item label="至：">
        <el-date-picker
          v-model="query.endTime"
          type="datetime"
          placeholder="请选择结束时间"
          format="YYYY-MM-DD HH:mm:ss"
          value-format="YYYY-MM-DD HH:mm:ss"
          clearable
          class="query-datetime"
        />
      </el-form-item>

      <el-form-item label="重要程度：">
        <el-select
          v-model="query.importance"
          placeholder="请选择重要程度"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in IMPORTANCE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="信息标题：">
        <el-input
          v-model="query.infoTitle"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="发布人：">
        <el-input
          v-model="query.issueManName"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="信息类别：">
        <el-select
          v-model="query.bigCate"
          placeholder="请选择信息类别"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in bigCateDict"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <div class="info-list-card">
      <h3 class="list-title">{{ pageTitle }}</h3>

      <ul v-if="infoPage.list.length > 0" class="text-list">
        <li
          v-for="(item, index) in infoPage.list"
          :key="String(item.wfInstId ?? index)"
          class="list-item"
          :class="{ odd: index % 2 === 0 }"
          @click="onScan(item.wfInstId)"
        >
          <span class="item-title">
            {{ index + 1 }}. {{ item.infoTitle }}
            <span v-if="Number(item.importance) === 3" class="hot-badge">HOT</span>
          </span>
          <span class="item-date">{{ formatInfoDate(item.issueDate) }}</span>
        </li>
      </ul>
      <el-empty v-else description="暂无数据" :image-size="72" class="list-empty" />

      <div class="list-pagination">
        <el-pagination
          :current-page="query.pageNo"
          :page-size="query.pageSize"
          :total="infoPage.total || 0"
          layout="prev, pager, next"
          background
          prev-text="上页"
          next-text="下页"
          @current-change="
            (val: number) => handlePaginationChange({ pageNo: val, pageSize: query.pageSize })
          "
        />
        <div class="page-jumper">
          <el-input v-model="toPage" type="number" placeholder="页码" class="to-page-input" />
          <el-button
            type="primary"
            :disabled="!isGoOk"
            :title="isGoOk ? `跳转至第${toPage}页` : '页码范围超出'"
            @click="goToCurrPage"
          >
            跳转
          </el-button>
        </div>
        <span class="page-total">{{ query.pageSize }}条/页 | 共 {{ infoPage.total || 0 }} 条</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.info-list-view {
  :deep(.query-input) {
    width: 180px;
  }

  :deep(.query-select) {
    width: 150px;
  }

  :deep(.query-datetime.el-date-editor) {
    --el-date-editor-width: 190px;
    width: 190px;
  }
}

.info-list-card {
  padding: 20px 24px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.list-title {
  margin: 8px 0 16px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.text-list {
  margin: 0;
  padding: 0 0 8px;
  list-style: none;
}

.list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  line-height: 2.6;
  cursor: pointer;
  color: var(--text);

  &:hover {
    color: var(--blue);
    text-decoration: none;
  }

  &.odd {
    background-color: var(--table-hover-bg);
  }
}

.item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-date {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--font-size-small);
}

.hot-badge {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: var(--radius-button);
  background-color: var(--red);
  color: var(--card);
  font-size: var(--font-size-mini);
}

.list-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
}

.list-pagination {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);
}

.page-jumper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.to-page-input {
  width: 90px;
}

.page-total {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
