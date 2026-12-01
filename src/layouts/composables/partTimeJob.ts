/**
 * 兼职岗位 ID 归一纯函数（T-0103）
 * 防御后端 Jackson2Object 全局 null -> "" 序列化陷阱（AGENTS.md 五大铁律第 4 条）：
 * - 后端 SmUserServiceImpl.java:309-317 在可选岗位列表末尾追加主岗（seqId = null -> ""）；
 * - 后端 SysLoginController.java:226-230, 366-391 切回主岗写库 0L、从未切岗时为 null -> ""；
 * - 统一将 undefined / null / "" 归一为数字 0，合法数值转为 number，确保主岗匹配与判重零偏差。
 */

export function normalizePartTimeJobId(raw: number | string | null | undefined): number {
  if (raw === undefined || raw === null || raw === '') {
    return 0
  }
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : 0
}
