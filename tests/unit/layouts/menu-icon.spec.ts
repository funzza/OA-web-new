import { describe, expect, it } from 'vitest'
import {
  Box,
  Calendar,
  Checked,
  Connection,
  Document,
  House,
  Message,
  Money,
  OfficeBuilding,
  Operation,
  Setting,
  Stamp,
  Tools,
  Trophy,
  User
} from '@element-plus/icons-vue'
import { DEFAULT_MENU_ICON, resolveMenuIcon } from '@/layouts/composables/menuIcon'

describe('侧栏一级菜单图标映射 (menu-icon.spec.ts)', () => {
  it('按名称关键字命中对应图标', () => {
    expect(resolveMenuIcon('主页')).toBe(House)
    expect(resolveMenuIcon('首页')).toBe(House)
    expect(resolveMenuIcon('工作台')).toBe(House)
    expect(resolveMenuIcon('流程中心')).toBe(Connection)
    expect(resolveMenuIcon('电子签章')).toBe(Stamp)
    expect(resolveMenuIcon('考勤管理')).toBe(Calendar)
    expect(resolveMenuIcon('人事管理')).toBe(User)
    expect(resolveMenuIcon('财务报销')).toBe(Money)
    expect(resolveMenuIcon('系统管理')).toBe(Setting)
  })

  it('真机一级菜单语义规则命中对应图标', () => {
    expect(resolveMenuIcon('我的快递')).toBe(Box)
    expect(resolveMenuIcon('机构管理')).toBe(OfficeBuilding)
    expect(resolveMenuIcon('技术中心')).toBe(Tools)
    expect(resolveMenuIcon('检测公司业务管理系统')).toBe(Checked)
    expect(resolveMenuIcon('投标项目管理')).toBe(Trophy)
  })

  it('“工作流”与“流程”使用各自独立图标，避免侧栏重图标', () => {
    expect(resolveMenuIcon('工作流管理')).toBe(Operation)
    expect(resolveMenuIcon('工作流')).toBe(Operation)
    expect(resolveMenuIcon('流程')).toBe(Connection)
    expect(resolveMenuIcon('工作流')).not.toBe(resolveMenuIcon('流程'))
  })

  it('“流程配置”复用工作流的 Operation 图标，与“流程”应用入口区分', () => {
    expect(resolveMenuIcon('流程配置')).toBe(Operation)
    expect(resolveMenuIcon('流程配置')).not.toBe(resolveMenuIcon('流程'))
    // 原有「流程」「工作流」映射不受影响
    expect(resolveMenuIcon('流程')).toBe(Connection)
    expect(resolveMenuIcon('工作流')).toBe(Operation)
  })

  it('“信息交流”与“信息管理”使用独立图标，避免消息与文档撞图标', () => {
    expect(resolveMenuIcon('信息交流')).toBe(Message)
    expect(resolveMenuIcon('消息中心')).toBe(Message)
    expect(resolveMenuIcon('信息管理')).toBe(Document)
    expect(resolveMenuIcon('通知公告')).toBe(Document)
    expect(resolveMenuIcon('信息交流')).not.toBe(resolveMenuIcon('信息管理'))
  })

  it('未命中关键字、空值、纯空白均返回统一默认图标', () => {
    expect(resolveMenuIcon('完全陌生的菜单')).toBe(DEFAULT_MENU_ICON)
    expect(resolveMenuIcon('')).toBe(DEFAULT_MENU_ICON)
    expect(resolveMenuIcon('   ')).toBe(DEFAULT_MENU_ICON)
    expect(resolveMenuIcon(null)).toBe(DEFAULT_MENU_ICON)
    expect(resolveMenuIcon(undefined)).toBe(DEFAULT_MENU_ICON)
  })

  it('旧 CoreUI 图标类名不参与映射（只看菜单名称）', () => {
    expect(resolveMenuIcon('icon-speedometer')).toBe(DEFAULT_MENU_ICON)
  })
})
