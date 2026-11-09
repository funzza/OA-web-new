/**
 * 证照类别树共享状态（任务卡 T-0028，供证照查询/维护页左栏复用）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - Search.vue:559-610,635-648（getCateList / getLicenceCateByCompany）
 * - Maintain.vue:780-822,1157-1174（同款逻辑）
 * 旧版左栏关键字输入框未绑定 v-model（死绑定，见 Search.vue:34-38），
 * 新实现按类别设置页 searchNodes 语义改为客户端树过滤（差异已登记核对表）
 */

import { computed, ref } from 'vue'
import { getLicenceCateByCompanyApi, getLicenceCateTreeApi } from '@/api/licence'
import { filterCateTreeByKeyword, formatCateTreeNodes, type LicenceTreeNode } from './licencePure'

/** 证照类别：1 公司证照 / 2 个人证照（旧页面 licenceType 语义） */
export type LicenceType = 1 | 2

export function useLicenceCateTree() {
  /** 当前证照类别页签 */
  const licenceType = ref<LicenceType>(1)
  /** 是否持有人视图（仅个人证照可切换，旧 isHolderViewType 默认 true） */
  const isHolderViewType = ref(true)
  /** 左栏类别过滤关键字 */
  const keyword = ref('')
  /** 类别树节点（el-tree 结构） */
  const treeNodes = ref<LicenceTreeNode[]>([])
  const loading = ref(false)

  /** 过滤后的类别树（旧 TypeSetting.vue:281-283 searchNodes 语义） */
  const filteredTreeNodes = computed(() => filterCateTreeByKeyword(treeNodes.value, keyword.value))

  /** 查询证照类别树（旧 Search.vue:597-610 getCateList） */
  async function loadCateTree() {
    loading.value = true
    try {
      const res = await getLicenceCateTreeApi({ licenceType: licenceType.value })
      treeNodes.value = formatCateTreeNodes(res?.subCates)
    } finally {
      loading.value = false
    }
  }

  /** 按公司查询证照类别树（旧 Search.vue:635-648 getLicenceCateByCompany） */
  async function loadCompanyCateTree() {
    loading.value = true
    try {
      const res = await getLicenceCateByCompanyApi()
      treeNodes.value = formatCateTreeNodes(res?.subCates)
    } finally {
      loading.value = false
    }
  }

  /** 重置关键字（旧 Search.vue:619 toPage 一并清空的树过滤状态） */
  function resetKeyword() {
    keyword.value = ''
  }

  return {
    licenceType,
    isHolderViewType,
    keyword,
    treeNodes,
    filteredTreeNodes,
    loading,
    loadCateTree,
    loadCompanyCateTree,
    resetKeyword
  }
}
