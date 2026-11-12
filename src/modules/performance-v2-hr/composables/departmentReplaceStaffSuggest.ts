/**
 * 绩效 V2 部门考评人替换选人联想（T-0040）
 *
 * 移植自旧 DepartmentReplace.vue 的 fetchToCandidates（只读参照 :548-571，
 * 行为零改动）：空关键字不发请求；命中行按 staffId/id/staff_id 与
 * staffName/name/staff_name 宽容映射并过滤无效行；失败静默空列表。
 */
import { listStaffCandidates } from '@/api/performance-v2-hr/directory'

/** 选人联想候选行（旧 :556-564 映射后的形状） */
export interface DeptStaffSuggestItem {
  staffId: number
  staffName: string
}

/** 旧 :556-564：候选字段宽容映射 */
function mapStaffCandidate(item: Record<string, unknown>): DeptStaffSuggestItem {
  return {
    staffId: Number(item.staffId || item.id || item.staff_id),
    staffName: String(item.staffName || item.name || item.staff_name || '')
  }
}

/** 新考评人联想处理器（el-autocomplete fetch-suggestions 形状） */
export function fetchToSuggestions(
  queryString: string,
  cb: (list: DeptStaffSuggestItem[]) => void
): void {
  const kw = String(queryString || '').trim()
  if (!kw) {
    cb([])
    return
  }
  listStaffCandidates({ staffName: kw, pageSize: 20 })
    .then(function (data) {
      const list = data && data.list ? data.list : []
      const mapped = (list as Record<string, unknown>[])
        .map(mapStaffCandidate)
        .filter(function (item) {
          return item.staffId && item.staffName
        })
      cb(mapped)
    })
    .catch(function () {
      cb([])
    })
}
