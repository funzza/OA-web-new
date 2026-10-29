/**
 * 统一后端响应泛型接口
 * 对齐后端 com.hongfa.oa.app.common.core.Result
 */
export interface ApiResult<T = unknown> {
  code: number
  msg?: string
  message?: string
  data: T
}

/**
 * 通用分页列表查询响应结构
 * 严格对齐后端真实 PageHelper 分页结构契约：
 * 1. com.github.pagehelper.PageInfo<T>（全仓 258 处，见 SmUserServiceImpl.java:218-243 与 UserGrid.vue:39-94，字段为 list, total, pageNum, pageSize, pages 等）
 * 2. com.hongfa.oa.app.common.pageHelp.MyPageHelp<T>（全仓 9 处，字段为 list, total, pageNo, pageSize, pages）
 * 注：后端未引入 MyBatis-Plus，严禁使用 records / current 字段。
 */
export interface PageResult<T = unknown> {
  list: T[]
  total: number
  pageSize: number
  pages: number
  pageNum?: number
  pageNo?: number
}
