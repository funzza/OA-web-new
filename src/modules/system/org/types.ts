/**
 * 机构部门模块类型与默认值（T-0014）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/org/OrgEdit.vue:106-168（编辑表单默认值与字段构成）
 * - src/views/system/org/OrgInfo.vue:19-23（机构类型展示语义）
 * - src/views/system/org/OrgTree.vue:334-347（树节点类型前缀语义）
 */

/** 机构编辑表单模型（OrgEditDialog 使用） */
export interface OrgFormModel {
  /** 机构 id，仅编辑态回传 */
  orgId?: number | string
  /** 上级机构 id，-1 表示未指定（保存时经 resolveUpOrgId 归算） */
  upOrgId?: number | string
  shortName: string
  fullName: string
  orgType: number | string
  orgDesc: string
  /** 负责人 staffId */
  orgMan?: number | string
  orgManName: string
  /** 分管领导 staffId */
  orgLeader?: number | string
  orgLeaderName: string
  sort: number | string
  state: boolean | number | string
  /** 公司类别：0 公司总部 / 1 合作项目部 / 2 分公司办事处 / 3 自营项目部 */
  type: number | string | ''
}

/** 机构类型选项（旧 OrgEdit.vue:28 类型下拉项） */
export const ORG_TYPE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '企业', value: 1 },
  { label: '分部', value: 2 },
  { label: '部门', value: 3 }
]

/** 公司类别选项（旧 OrgEdit.vue:198-203 typeOptions） */
export const COMPANY_TYPE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '公司总部', value: 0 },
  { label: '合作项目部', value: 1 },
  { label: '分公司/办事处', value: 2 },
  { label: '自营项目部', value: 3 }
]

/** 新建机构默认排序（旧 OrgEdit.vue:154 sort 初值 10） */
export const ORG_SORT_DEFAULT = 10

/** 机构有效状态值（旧 OrgInfo.vue:16 state==1 为有效） */
export const ORG_STATE_VALID = 1
