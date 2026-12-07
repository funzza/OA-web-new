/**
 * 侧栏一级菜单图标映射
 * 后端 menuIcon 为旧 CoreUI 图标类名，新工程没有对应字体，不得渲染旧类名（T-0005 §4.3）。
 * 改为按一级菜单名称关键字映射到已安装的 @element-plus/icons-vue 图标；未命中使用统一默认图标。
 */

import type { Component } from 'vue'
import {
  Box,
  Briefcase,
  Calendar,
  Checked,
  Collection,
  Connection,
  DataAnalysis,
  Document,
  EditPen,
  Folder,
  House,
  Menu,
  Message,
  Money,
  OfficeBuilding,
  Operation,
  Postcard,
  Setting,
  Stamp,
  Tickets,
  Tools,
  TrendCharts,
  Trophy,
  User,
  Van
} from '@element-plus/icons-vue'

/** 默认图标：名称未命中任何关键字时使用 */
export const DEFAULT_MENU_ICON: Component = Menu

/**
 * 关键字 → 图标；按顺序匹配，先命中先用，因此更具体的关键字放前面
 * 例如“工作流”“流程配置”应落在“流程”之前，“人事”应落在“事”这类过短关键字之前
 */
const MENU_ICON_RULES: ReadonlyArray<readonly [readonly string[], Component]> = [
  [['首页', '主页', '工作台'], House],
  [['签章', '印章', '用印'], Stamp],
  [['工作流'], Operation],
  // 合成「系统 › 流程配置」目录与日常办公的「流程」应用入口区分图标（Owner 2026-12-07 裁定）
  [['流程配置'], Operation],
  [['流程'], Connection],
  [['考勤', '请假', '日程'], Calendar],
  [['绩效', '考核'], TrendCharts],
  [['证照', '证书', '资质'], Postcard],
  [['车辆', '用车', '车队'], Van],
  [['人事', '员工', '人力', '通讯录'], User],
  [['机构', '组织', '行政', '办公'], OfficeBuilding],
  [['财务', '报销', '费用', '资金', '预算'], Money],
  [['合同'], EditPen],
  [['快递', '邮递', '包裹', '寄件'], Box],
  [['投标', '招标', '竞标'], Trophy],
  [['项目', '工程'], Briefcase],
  [['检测', '检验', '试验', '质检'], Checked],
  [['技术', '研发', '科技'], Tools],
  [['档案', '资料', '文档', '文件'], Folder],
  [['信息交流', '消息', '寻呼'], Message],
  [['信息', '公告', '通知', '新闻'], Document],
  [['报表', '统计', '分析'], DataAnalysis],
  [['资产', '物资', '采购'], Tickets],
  [['知识', '制度'], Collection],
  [['系统', '设置', '权限', '管理员'], Setting]
]

/** 按一级菜单名称解析图标组件；名称为空或未命中时返回默认图标 */
export function resolveMenuIcon(menuName: string | null | undefined): Component {
  const name = (menuName ?? '').trim()
  if (name) {
    for (const [keywords, icon] of MENU_ICON_RULES) {
      if (keywords.some((keyword) => name.includes(keyword))) {
        return icon
      }
    }
  }
  return DEFAULT_MENU_ICON
}
