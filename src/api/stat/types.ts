/**
 * 统计报表模块（/rpt/*、/stay/rpt/*）跨域公共类型（任务卡 T-0036）
 *
 * 各域专属请求/响应类型随域文件定义（seal-licence.ts / attendance.ts /
 * bid-finance.ts / process-cost.ts），经 index.ts 统一导出；本文件只承载
 * 15 个报表页共用的时间段四件套与分页基础字段。
 *
 * 契约唯一权威来源：docs/checklists/stat.md 第六节「接口契约零改动核验清单」（64 条）。
 * 字段名、默认值、动态键与旧 paramData 逐键一致；`dateMod`/`someYear` 等筛选字段
 * 旧默认值为空串 `''`，原样保留。
 *
 * 日期提交形态（对齐旧 util.formatTime / formatTimeStamp，见核对表二 2.6 节第 1 条）：
 * - 明细分页接口：`startTime/endTime` 为 `yyyy-MM-dd` 字符串；空值时字段不上送
 *   （旧实现因 `undefined` 被 JSON 序列化丢键，类型上以可选字段表达）。
 * - g3 五页的走势/统计接口旧把 `this.param` 原样提交（Date → ISO 字符串），
 *   由视图层按旧页保真处理，类型上兼容 `string | Date`。
 * - administrative 页 `stayDate` 为毫秒时间戳（旧 util.formatTimeStamp）。
 */

/** 时间段四件套筛选项（dateMod/someYear/startTime/endTime，详见核对表 3.1/4.1） */
export interface StatDateRangeFields {
  /** 时间段类型：'' 请选择 / 365 按年份查询 / 字典 keyValue（字符串或数字原样提交） */
  dateMod?: string | number
  /** 统计年份（dateMod==365 时有意义；旧默认空串，切 365 时置页内硬编码默认年） */
  someYear?: string | number
  /** 申请/审批/发起时间起（yyyy-MM-dd 字符串；空值不上送） */
  startTime?: string
  /** 时间止（同上） */
  endTime?: string
}

/** 分页字段（旧 paramData 恒带 pageNo:1 / pageSize:10） */
export interface StatPageFields {
  pageNo?: number
  pageSize?: number
}

/** 走势响应公共骨架：各页均以 xAxis 为类目轴（数值字段随域各异，索引签名透传） */
export interface StatTrendBase {
  xAxis?: string
  [key: string]: unknown
}
