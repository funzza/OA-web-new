/**
 * 花名册 87 列配置（/crm/rosterManage）
 * 前 6 列固定左侧；日期列格式统一按配置展示（24 列 YYYY-MM-DD、monthBirth 取 MM）；
 * educationStart/EndDate1|2 与 startWorkDate 旧代码未格式化（模板注释），新实现按毫秒串格式化展示（记核对表 §十二）；
 * 手机号/身份证号只读列通过 sensitiveType 交由 <OaSensitiveText> 脱敏展示（SEC-034 / SEC-036）。
 */

import type { SensitiveFieldType } from '@/components/sensitive/OaSensitiveText.vue'
import type { DatePattern } from './crmHrPure'

/** 花名册列配置 */
export interface RosterColumnConfig {
  /** 后端字段 key */
  key: string
  /** 列标题 */
  label: string
  /** 是否左侧固定 */
  fixed?: boolean
  /** 日期格式化模式 */
  format?: DatePattern
  /** 只读 PII 脱敏类型 */
  sensitiveType?: SensitiveFieldType
  /** 最小宽度 */
  minWidth?: number
}

/**
 * 按列配置读取花名册单元格值（87 列动态渲染，列 key 为运行时字符串）
 * 入参为对象（运行期为 RosterItem；el-table 插槽行类型为 DefaultRow，二者均为对象），
 * 经 Reflect.get 取值并标注 unknown，供 formatDateSafe / 空串兜底消费，
 * 避免为动态列访问给 RosterItem 加字符串索引签名或写 as 强转
 */
export function readRosterCell(row: object, col: RosterColumnConfig): unknown {
  return Reflect.get(row, col.key)
}

/** 读取花名册只读脱敏列的原始标量值（零类型强转） */
export function readRosterSensitiveValue(
  row: object,
  col: RosterColumnConfig
): string | number | null {
  const val = Reflect.get(row, col.key)
  if (typeof val === 'string' || typeof val === 'number') return val
  return null
}

/** 左侧固定列（旧 stickyColumn: true 的 6 列） */
const FIXED_COLUMNS: RosterColumnConfig[] = [
  { key: 'id', label: '序号', fixed: true, minWidth: 70 },
  { key: 'company', label: '所属公司', fixed: true, minWidth: 140 },
  { key: 'project', label: '所在项目', fixed: true, minWidth: 120 },
  { key: 'department', label: '部门', fixed: true, minWidth: 110 },
  { key: 'name', label: '姓名', fixed: true, minWidth: 90 },
  { key: 'post', label: '职务', fixed: true, minWidth: 100 }
]

/** 其余列（顺序与旧 fileds 完全一致） */
const SCROLL_COLUMNS: RosterColumnConfig[] = [
  { key: 'state', label: '员工状态', minWidth: 90 },
  { key: 'inTime', label: '入职时间', format: 'YYYY-MM-DD', minWidth: 110 },
  { key: 'workYear', label: '工龄', minWidth: 80 },
  { key: 'departureTime', label: '离职时间', format: 'YYYY-MM-DD', minWidth: 110 },
  { key: 'departureReason', label: '离职原因', minWidth: 120 },
  { key: 'gender', label: '性别', minWidth: 70 },
  { key: 'birthday', label: '出生日期', format: 'YYYY-MM-DD', minWidth: 110 },
  { key: 'monthBirth', label: '出生月份', format: 'MM', minWidth: 90 },
  { key: 'age', label: '年龄', minWidth: 70 },
  { key: 'nation', label: '民族', minWidth: 80 },
  { key: 'politicalStatus', label: '政治面貌', minWidth: 100 },
  { key: 'maritalStatus', label: '婚姻状况', minWidth: 100 },
  { key: 'phone', label: '联系电话', sensitiveType: 'phone', minWidth: 140 },
  { key: 'idCard', label: '身份证号', sensitiveType: 'idCard', minWidth: 180 },
  { key: 'idTerm', label: '身份证有效期', minWidth: 130 },
  { key: 'province', label: '省份', minWidth: 90 },
  { key: 'county', label: '县市', minWidth: 90 },
  { key: 'currentAddress', label: '现居地址', minWidth: 140 },
  { key: 'domicileAddress', label: '户籍地址', minWidth: 140 },
  { key: 'contractNo', label: '合同编号-首签', minWidth: 130 },
  { key: 'contractPeriod', label: '合同期限-首签', minWidth: 130 },
  { key: 'contractStartDate', label: '合同开始日期-首签', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractEndDate', label: '合同到期日期-首签', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractNo1', label: '合同编号-续签1', minWidth: 130 },
  { key: 'contractPeriod1', label: '合同期限-续签1', minWidth: 130 },
  { key: 'contractStartDate1', label: '合同开始日期-续签1', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractEndDate1', label: '合同到期日期-续签1', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractNo2', label: '合同编号-续签2', minWidth: 130 },
  { key: 'contractPeriod2', label: '合同期限-续签2', minWidth: 130 },
  { key: 'contractStartDate2', label: '合同开始日期-续签2', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractEndDate2', label: '合同到期日期-续签2', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractNo3', label: '合同编号-续签3', minWidth: 130 },
  { key: 'contractPeriod3', label: '合同期限-续签3', minWidth: 130 },
  { key: 'contractStartDate3', label: '合同开始日期-续签3', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'contractEndDate3', label: '合同到期日期-续签3', format: 'YYYY-MM-DD', minWidth: 140 },
  { key: 'emailAccounts', label: '个人邮箱', minWidth: 140 },
  { key: 'emergencyContact', label: '紧急联系人', minWidth: 110 },
  { key: 'contactRelationship', label: '紧急联系人与本人关系', minWidth: 150 },
  { key: 'contactPhone', label: '紧急联系人电话', sensitiveType: 'phone', minWidth: 145 },
  { key: 'educationBackground1', label: '学历1', minWidth: 90 },
  { key: 'educationStartDate1', label: '教育开始日期1', format: 'YYYY-MM-DD', minWidth: 130 },
  { key: 'educationEndDate1', label: '教育结束日期1', format: 'YYYY-MM-DD', minWidth: 130 },
  { key: 'educationMode1', label: '教育方式1', minWidth: 110 },
  { key: 'graduateSchool1', label: '毕业院校1', minWidth: 130 },
  { key: 'major1', label: '专业1', minWidth: 110 },
  { key: 'educationBackground2', label: '学历2', minWidth: 90 },
  { key: 'educationStartDate2', label: '教育开始日期2', format: 'YYYY-MM-DD', minWidth: 130 },
  { key: 'educationEndDate2', label: '教育结束日期2', format: 'YYYY-MM-DD', minWidth: 130 },
  { key: 'educationMode2', label: '教育方式2', minWidth: 110 },
  { key: 'graduateSchool2', label: '毕业院校2', minWidth: 130 },
  { key: 'major2', label: '专业2', minWidth: 110 },
  { key: 'title', label: '职称（专业）', minWidth: 120 },
  { key: 'credentials', label: '建造师/检测（专业）', minWidth: 150 },
  { key: 'otherCredentials', label: '其它资格证书', minWidth: 140 },
  { key: 'startWorkDate', label: '参加工作日期', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'professionWorkYear', label: '专业领域工作年限', minWidth: 130 },
  { key: 'professionManageYear', label: '专业领域管理年限', minWidth: 130 },
  { key: 'historyHiredate1', label: '入职日期1', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyResignationTime1', label: '离职日期1', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyCompany1', label: '任职单位1', minWidth: 130 },
  { key: 'historyPost1', label: '职务1', minWidth: 100 },
  { key: 'historyHiredate2', label: '入职日期2', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyResignationTime2', label: '离职日期2', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyCompany2', label: '任职单位2', minWidth: 130 },
  { key: 'historyPost2', label: '职务2', minWidth: 100 },
  { key: 'historyHiredate3', label: '入职日期3', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyResignationTime3', label: '离职日期3', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'historyCompany3', label: '任职单位3', minWidth: 130 },
  { key: 'historyPost3', label: '职务3', minWidth: 100 },
  { key: 'projectJoinDate1', label: '进场时间1', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectEndDate1', label: '结束时间1', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectScale1', label: '项目类型/规模1', minWidth: 130 },
  { key: 'projectPost1', label: '职务1', minWidth: 100 },
  { key: 'projectJoinDate2', label: '进场时间2', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectEndDate2', label: '结束时间2', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectScale2', label: '项目类型/规模2', minWidth: 130 },
  { key: 'projectPost2', label: '职务2', minWidth: 100 },
  { key: 'projectJoinDate3', label: '进场时间3', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectEndDate3', label: '结束时间3', format: 'YYYY-MM-DD', minWidth: 120 },
  { key: 'projectScale3', label: '项目类型/规模3', minWidth: 130 },
  { key: 'projectPost3', label: '职务3', minWidth: 100 }
]

/** 花名册全部 87 列（固定列在前） */
export const ROSTER_COLUMNS: RosterColumnConfig[] = [...FIXED_COLUMNS, ...SCROLL_COLUMNS]

/** 左侧固定列数量（el-table fixed="left"） */
export const ROSTER_FIXED_COLUMN_COUNT = FIXED_COLUMNS.length
