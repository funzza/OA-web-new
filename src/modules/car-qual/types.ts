/**
 * 车辆管理与企业资质管理模块类型与常量（任务卡 T-0025）
 * 线级契约类型统一定义于 src/api/car-qual/types.ts，此处 re-export 并收敛
 * 查询参数/选项/表单默认值等展示层常量
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  CanUseCarItem,
  CarInfoListItem,
  CarInfoPageParams,
  CarInfoSubmitItem,
  CarMaintainPageParams,
  CarMaintainRecordItem,
  CarMaintainSubmitParams,
  CarNoOption,
  CarRemoveParams,
  CarStateParams,
  CarTypeListItem,
  CarTypeOption,
  CarTypePageParams,
  CarTypeRemoveParams,
  CarTypeSaveParams,
  CarUseDetailData,
  CarUseDetailForm,
  CarUseListItem,
  CarUsePageParams,
  CarUseSavePayload,
  OilExpenseListItem,
  OilExpensePageParams,
  OilExpenseSubmitItem,
  QualInfoItem,
  QualListByUpParams,
  QualRemoveParams,
  QualSavePayload,
  QualTreeNode,
  QualTreeParams
} from '@/api/car-qual/types'

/** 用途类型筛选项（对齐旧 UseCondition.vue:145-157 的 carConditions，顺序原样） */
export const CAR_USE_TYPE_OPTIONS = [
  { value: 1, label: '正常使用' },
  { value: 4, label: '维修' },
  { value: 3, label: '保养' },
  { value: 2, label: '年检' }
]

/** 车辆使用情况汇总查询初值（对齐旧 UseCondition.vue:87-93 的 filterData） */
export const DEFAULT_CAR_USE_SEARCH = {
  applyName: '',
  useType: '' as number | string,
  carNo: '',
  begin: '',
  end: ''
}

/** 车辆使用情况汇总分页初值（旧 UseCondition.vue:158-159，pageSize 固定 10） */
export const DEFAULT_CAR_USE_QUERY = {
  pageNum: 1,
  pageSize: 10
}

/** 车辆类型配置分页初值（旧 CarType.vue:103-104） */
export const DEFAULT_CAR_TYPE_QUERY = {
  pageNum: 1,
  pageSize: 10
}

/** 车辆基础信息录入分页初值（旧 BasicMessage.vue:213-214） */
export const DEFAULT_CAR_INFO_QUERY = {
  pageNum: 1,
  pageSize: 10
}

/** 车辆基础信息维护查询初值（对齐旧 MsgMaintenance.vue:113-118 的 searchData） */
export const DEFAULT_CAR_MAINTAIN_SEARCH = {
  carNo: '',
  vin: '',
  engineNum: '',
  certNo: ''
}

/** 车辆维护记录分页初值（旧 MsgMaintenance.vue:185-186，每页 5 条） */
export const DEFAULT_CAR_MAINTAIN_RECORD_QUERY = {
  pageNo: 1,
  pageSize: 5
}

/** 油费报销查询初值（对齐旧 FuelbillsSearch.vue:70-75 的 searchData） */
export const DEFAULT_OIL_EXPENSE_SEARCH = {
  carNo: '',
  staffName: '',
  beginTime: '',
  endTime: ''
}

/** 油费报销登记页分页查询初值（旧 FuelbillsRegist.vue:215-222 恒传空串筛选） */
export const DEFAULT_OIL_EXPENSE_QUERY = {
  carNo: '',
  staffName: '',
  beginTime: '',
  endTime: '',
  pageNum: 1,
  pageSize: 10
}

/** 车辆基础信息表单默认值（对齐旧 BasicMessage.vue:107-158 的 formData） */
export const CAR_INFO_FORM_DEFAULTS = {
  carId: '' as number | string,
  carNo: '',
  vin: '',
  engineNum: '',
  certNo: '',
  carTypeId: '' as number | string,
  annualTime: '',
  maintenanceTime: '',
  insuranceTime: ''
}

/** 车辆基础信息表单模型 */
export interface CarInfoFormModel {
  carId: number | string
  carNo: string
  vin: string
  engineNum: string
  certNo: string
  carTypeId: number | string
  annualTime: string
  maintenanceTime: string
  insuranceTime: string
}

/** 油费报销登记表单默认值（对齐旧 FuelbillsRegist.vue:71-108 的 formData） */
export const FUEL_EXPENSE_FORM_DEFAULTS = {
  carNo: '',
  staffId: '' as number | string,
  balance: '',
  amount: '',
  regDate: ''
}

/** 油费报销登记表单模型 */
export interface FuelExpenseFormModel {
  carNo: string
  staffId: number | string
  balance: string
  amount: string
  regDate: string
}

/** 资质类型下拉项（对齐旧 qualInfo/Index.vue:135-146 的 typeList） */
export const QUAL_TYPE_OPTIONS = [
  { value: 1, label: '资质大类' },
  { value: 2, label: '专业类型' },
  { value: 3, label: '资质等级' }
]

/** 资质排序默认值（旧 qualInfo/Index.vue:70-76 的 sort 初值 '10'） */
export const QUAL_SORT_DEFAULT = '10'

/** 资质编辑表单默认值（对齐旧 qualInfo/Index.vue:108-134 的 form） */
export const QUAL_FORM_DEFAULTS = {
  aptitudeId: '' as number | string,
  aptitudeName: '',
  aptitudeType: '' as number | string,
  sort: QUAL_SORT_DEFAULT
}

/** 资质编辑表单模型 */
export interface QualFormModel {
  aptitudeId: number | string
  aptitudeName: string
  aptitudeType: number | string
  sort: string
}

/** 资质虚拟根节点 ID 与标题（对齐旧 qualInfo/Index.vue:149-155 的 infoList[0]） */
export const QUAL_ROOT_ID = '0'
export const QUAL_ROOT_TITLE = '资质信息'

/** 维护类型中文映射（对齐旧 MsgMaintenance.vue:89-93 的模板分支） */
export const MAINTAIN_TYPE_LABELS: Record<number, string> = {
  1: '维修',
  2: '保养',
  3: '年检'
}

/** 维护类型下拉项（对齐旧 MsgMaintenance.vue:253-269 的三个入口按钮） */
export const MAINTAIN_TYPE_OPTIONS = [
  { value: 1, label: '维修' },
  { value: 2, label: '保养' },
  { value: 3, label: '年检' }
]

/** 车辆状态下拉语义：state=1 启用中（显示停用）、state=0 已停用（显示启用），对齐旧 BasicMessage.vue:35-36 */
export const CAR_STATE_ENABLED = 1
export const CAR_STATE_DISABLED = 0
