/**
 * 流程费用组 4 页共享纯函数与轻量工具（任务卡 T-0036 · g4 组）
 *
 * 服务页面：/stat/rollback、/stat/timeout、/stat/ConstructorLicenceCost、
 * /stat/PerformanceOfContract（对照 docs/checklists/stat.md 第五节；文件名取本组首页
 * 基名 ProcessRollback，与兄弟组 attenAllegeReportShared.ts 命名口径一致）。
 *
 * 承接内容：
 * - 表格行唯一键：旧 b-table 不带行 key，且本组三张表的行数据均无可靠唯一字段
 *   （流程行同一 wfInstId 可对应多个待办、证照费用行同一 idCard 可有多本证照），
 *   公共 OaTable 默认 rowKey='id' 会得到重复键，故按行对象身份生成序号键
 * - 时间段四件套取值视图与 el-date-picker 的 v-model 包装（建造师证照费用、履约出场
 *   费用两页共用；清空 null 归一为 ''，旧 param.startTime 空态即 ''）
 * - dateMod 系统字典加载（旧 constructorLicenceCost/index.vue:304-306、
 *   PerformanceOfContract/Index.vue:259-261 created 内 getSmDictValByKeyCode('dateMod')）
 */

import { computed, type Ref } from 'vue'
import { getSmDictValByKeyCodeApi, type DictValueItem } from '@/api/stat'

/**
 * 行唯一键解析器工厂：同一行对象恒返回同一序号，不同行对象序号互不相同
 * （WeakMap 按对象身份记忆，列表整体替换后旧行自动回收）
 */
export function createProcCostRowKey(): (row: Record<string, unknown>) => number {
  const cache = new WeakMap<object, number>()
  let seq = 0
  return (row: Record<string, unknown>) => {
    let key = cache.get(row)
    if (key === undefined) {
      seq += 1
      key = seq
      cache.set(row, key)
    }
    return key
  }
}

/**
 * 页码归一：仅接受 ≥1 的有限数值（取整），否则回退 fallback。
 * 旧履约页 goToCurrPage 读未声明的 this.toPage 得 Number(undefined)=NaN，致 pageNo=NaN
 * 查询失效（PerformanceOfContract/Index.vue:292-295，g4·G-02）；新仓翻页/跳页统一经
 * 此函数，保证提交的 pageNo 恒为正整数（纯前端缺陷按 D17 不复刻）
 */
export function normalizeProcCostPageNo(value: unknown, fallback = 1): number {
  const pageNo = typeof value === 'number' ? value : Number(value)
  if (value === '' || value === null || !Number.isFinite(pageNo) || pageNo < 1) return fallback
  return Math.floor(pageNo)
}

/** 时间段四件套取值视图（useStatDateRange 状态的结构化形态） */
export interface ProcCostDateRangeLike {
  dateMod: string | number
  someYear: string | number
  startTime: string | Date | null
  endTime: string | Date | null
}

/**
 * el-date-picker 的 v-model 包装：清空（null）归一为 ''，
 * 使骨架 useStatDateRange 的 Ref<string | Date> 不接触 null
 */
export function toProcCostDatePickerModel(target: Ref<string | Date>) {
  return computed<string | Date>({
    get: () => target.value,
    set: (value: unknown) => {
      target.value = value instanceof Date || typeof value === 'string' ? value : ''
    }
  })
}

/**
 * 时间段字典（契约 #62：GET /sm/dict/getDictValByKeyCode?keyCode=dateMod）
 * 失败兜底空数组（错误提示由 http 统一拦截器弹出）
 */
export async function fetchProcCostDateModDict(): Promise<DictValueItem[]> {
  try {
    const list = await getSmDictValByKeyCodeApi('dateMod')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
