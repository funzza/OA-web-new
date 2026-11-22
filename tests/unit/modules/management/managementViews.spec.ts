/**
 * 租客信息管理与园区经营台账模块 · 视图与模块契约单元测试（任务卡 T-0031，T-0069 加固）
 * 覆盖：
 * 1. 路由：4 条全部注册、两条根重定向、/managementinfo/index 的 skipMenuAuth 白名单、
 *    src/app/router.ts 仅 +1 import/+1 spread；
 * 2. LI-110①：模块与接口层源码零硬编码 192.168.3.247、零直调 axios/@/core/http，
 *    30 个端点全部经 resolveManagementUrl 环境变量化拼接（含未配置时空串回落）；
 * 3. LI-024：源码不含 vue-datepicker-local，日期控件统一 el-date-picker；
 * 4. LI-110③④：列表页状态列 0→在建中/1→已完结，查询/重置/分页/跳页完整实现；
 * 5. 详情页外壳：租户查询、八个页签顺序、懒加载、返回、isScan 只读、退租查看/编辑。
 *
 * 各业务分区（租户/水电费/车位/租金/停车卡/停车费统计/退租）全链路与
 * T-0069 铁律②④⑤ 专项见 managementSectionFlows.spec.ts；
 * 纯函数层见 useManagementPure.spec.ts；共享工具见 managementSpecUtils.ts。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as managementApi from '@/api/management'
import { managementRoutes } from '@/modules/management/routes'
import {
  bodyInputs,
  bodyNth,
  clickDialogButton,
  clickReset,
  clickSearch,
  countEffectiveLines,
  createTestRouter,
  emitBodyModelUpdate,
  findButton,
  findRowButton,
  flushPromises,
  installManagementApiMocks,
  installSilentMessages,
  LEDGER,
  MODULE_SOURCES,
  mountDetail,
  mountListPage,
  PROJECT_PAYLOAD,
  PROJECT_QUERY,
  projectRow,
  ROUTER_FILE,
  setBodyInput,
  spyHttpPost,
  stripComments,
  switchTypeTab,
  TENANT_PAYLOAD
} from './managementSpecUtils'
import { MANAGEMENT_TYPE } from '@/modules/management/types'
import fs from 'node:fs'
import path from 'node:path'

beforeEach(() => {
  clearTeleport()
  vi.clearAllMocks()
  installSilentMessages()
  installManagementApiMocks()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

/** 清理上一用例残留的 Teleport 节点（el-dialog/el-overlay 挂载于 document.body） */
function clearTeleport() {
  document.body
    .querySelectorAll('.el-dialog, .el-overlay, .el-message, .el-message-box, .el-popper')
    .forEach((el) => el.remove())
}

/* ================================================================== 一、路由 */

describe('T-0069 / W3-08 路由注册与 Carbon #207 菜单继承守卫', () => {
  it('4 条路由、两条根重定向、/managementinfo/index 恢复顶级守卫、/management/index 父菜单 beforeEnter', async () => {
    expect(managementRoutes.map((route) => [route.path, route.name])).toEqual([
      ['/management', 'ManagementRoot'],
      ['/management/index', 'ManagementIndex'],
      ['/managementinfo', 'ManagementinfoRoot'],
      ['/managementinfo/index', 'Managementinfos']
    ])
    const router = createTestRouter()
    await router.push('/management')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/management/index')
    await router.push('/managementinfo')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/managementinfo/index')

    const listRoute = managementRoutes.find((item) => item.name === 'Managementinfos')
    expect(listRoute?.meta).toEqual({ title: '租客信息管理' })
    expect(listRoute?.meta?.skipMenuAuth).toBeUndefined()
    expect(listRoute?.beforeEnter).toBeUndefined()

    const detailRoute = managementRoutes.find((item) => item.name === 'ManagementIndex')
    expect(detailRoute?.meta).toMatchObject({ title: '租客信息管理', skipMenuAuth: true })
    expect(typeof detailRoute?.beforeEnter).toBe('function')

    const content = fs.readFileSync(ROUTER_FILE, 'utf-8')
    expect(content).toContain("import { managementRoutes } from '@/modules/management/routes'")
    expect((content.match(/\.\.\.managementRoutes/g) ?? []).length).toBe(1)
  })
})

/* ================================================================== 二、源码级回归 */

describe('LI-110①/LI-024/D18 源码级回归', () => {
  it('模块与接口层零硬编码外部地址、零未注册日期控件、零直调 axios/@core/http', () => {
    const apiDir = `${path.sep}api${path.sep}management${path.sep}`
    const offenders = MODULE_SOURCES.filter(
      (item) =>
        item.content.includes('192.168.3.247') ||
        item.content.includes('vue-datepicker-local') ||
        (!item.file.includes(apiDir) &&
          (/from\s+'axios'/.test(item.content) || /@\/core\/http/.test(item.content)))
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('本卡新增/修改的所有源文件有效行数 ≤ 400（D18 max-lines）', () => {
    expect(MODULE_SOURCES.length).toBeGreaterThan(0)
    for (const item of MODULE_SOURCES) {
      const effective = countEffectiveLines(
        stripComments(fs.readFileSync(item.file, 'utf-8').replace(/<!--[\s\S]*?-->/g, ''))
      )
      expect(effective, `${item.file} 有效行数 ${effective}`).toBeLessThanOrEqual(400)
    }
  })
})

/* ================================================================== 三、接口契约 */

describe('接口契约：30 个端点环境变量化拼接（LI-110①）', () => {
  beforeEach(() => {
    // 还原真实接口实现（外层 beforeEach 已 mock 掉模块函数，此处需走真实实现以断言 http.post）
    vi.restoreAllMocks()
  })

  /** 端点清单：PHP 端点 + 合法占位调用参数（断言仅关注 URL 与 POST） */
  const ENDPOINTS: Array<[string, () => Promise<unknown>]> = [
    ['management_select.php', () => managementApi.selectManagementProjectApi(PROJECT_QUERY)],
    ['management_up.php', () => managementApi.saveManagementProjectApi(PROJECT_PAYLOAD)],
    ['management_delete.php', () => managementApi.deleteManagementProjectApi('P-1')],
    ['management_select1.php', () => managementApi.selectManagementTenantApi('P-1001')],
    ['management_update.php', () => managementApi.updateManagementTenantApi(TENANT_PAYLOAD)],
    ['management_consumption_select.php', () => managementApi.selectElectricityFeeApi('P-1001')],
    ['management_consumption_insert.php', () => managementApi.insertElectricityFeeApi(LEDGER)],
    ['management_consumption_update.php', () => managementApi.updateElectricityFeeApi(LEDGER)],
    ['management_consumption_delete.php', () => managementApi.deleteElectricityFeeApi('7')],
    ['management_water_select.php', () => managementApi.selectWaterFeeApi('P-1001')],
    ['management_water_insert.php', () => managementApi.insertWaterFeeApi(LEDGER)],
    ['management_water_update.php', () => managementApi.updateWaterFeeApi(LEDGER)],
    ['management_water_delete.php', () => managementApi.deleteWaterFeeApi('7')],
    ['management_car_select.php', () => managementApi.selectCarportApi('P-1001')],
    ['management_car_insert.php', () => managementApi.insertCarportApi(LEDGER)],
    ['management_car_update.php', () => managementApi.updateCarportApi(LEDGER)],
    ['management_car_delete.php', () => managementApi.deleteCarportApi('7')],
    ['management_zjdj_select.php', () => managementApi.selectRentRegisterApi('P-1001')],
    ['management_zjdj_insert.php', () => managementApi.insertRentRegisterApi(LEDGER)],
    ['management_zjdj_update.php', () => managementApi.updateRentRegisterApi(LEDGER)],
    ['management_zjdj_delete.php', () => managementApi.deleteRentRegisterApi('7')],
    ['management_parkingfees_select.php', () => managementApi.selectParkingFeeStatApi('P-1001')],
    ['management_parkingfees_insert.php', () => managementApi.insertParkingFeeStatApi(LEDGER)],
    ['management_parkingfees_update.php', () => managementApi.updateParkingFeeStatApi(LEDGER)],
    ['management_parkingfees_delete.php', () => managementApi.deleteParkingFeeStatApi('7')],
    ['management_parking_select.php', () => managementApi.selectParkingCardApi('P-1001')],
    ['management_parking_insert.php', () => managementApi.insertParkingCardApi(LEDGER)],
    ['management_parking_update.php', () => managementApi.updateParkingCardApi(LEDGER)],
    ['management_parking_delete.php', () => managementApi.deleteParkingCardApi('7')]
  ]

  it.each(ENDPOINTS)('%s 走 POST 且未配置环境变量时回落同源相对路径', async (endpoint, call) => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')
    const spy = spyHttpPost()
    await call()
    expect(spy).toHaveBeenCalledWith(`/${endpoint}`, expect.anything())
    spy.mockRestore()
  })

  it('resolveManagementUrl：绝对地址直连/未配置回落同源/select 与 delete 传裸参数', async () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', 'https://legacy.example:443/')
    const spy = spyHttpPost()
    await managementApi.selectCarportApi('P-1001')
    expect(spy).toHaveBeenCalledWith(
      'https://legacy.example:443/management_car_select.php',
      'P-1001'
    )
    spy.mockRestore()
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')
    expect(managementApi.resolveManagementUrl('management_up.php')).toBe('/management_up.php')
    const bareSpy = spyHttpPost()
    await managementApi.deleteWaterFeeApi('42')
    expect(bareSpy).toHaveBeenCalledWith('/management_water_delete.php', '42')
    bareSpy.mockRestore()
  })
})

/* ================================================================== 四、列表页 */

describe('T-0031 视图：租客项目列表页（ManagementInfoListView，LI-110③④）', () => {
  it('首载查询/状态列中文/数组直返兼容/查询/重置/分页切换/页码跳转/越界禁用', async () => {
    const first = await mountListPage()
    expect(managementApi.selectManagementProjectApi).toHaveBeenCalledWith({
      projectName: '',
      pageNo: 1,
      pageSize: 10
    })
    expect(first.wrapper.text()).toContain('XM-001')
    expect(first.wrapper.text()).toContain('在建中')
    await first.wrapper.find('.query-input input').setValue('园区二期')
    await clickSearch(first.wrapper)
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '园区二期',
      pageNo: 1,
      pageSize: 10
    })
    await clickReset(first.wrapper)
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 1,
      pageSize: 10
    })
    first.wrapper.unmount()

    // 数组直返响应（旧 PHP 偶发直接返回行数组）
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue([
      projectRow({ projectId: 'P-1002', projectNo: 'XM-002', projectName: '园区二期', types: '1' })
    ])
    const second = await mountListPage()
    expect(second.wrapper.text()).toContain('已完结')
    second.wrapper.unmount()

    // 空态隐藏标准分页条，且外部 PHP 404 异常优雅降级为空态（W3-08 P1-3）
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValueOnce({
      data: [],
      total: 0,
      pages: 0
    })
    const empty = await mountListPage()
    expect(empty.wrapper.find('.table-pagination').exists()).toBe(false)
    empty.wrapper.unmount()

    vi.spyOn(managementApi, 'selectManagementProjectApi').mockRejectedValueOnce(new Error('404'))
    const degraded = await mountListPage()
    expect(degraded.wrapper.find('.table-pagination').exists()).toBe(false)
    degraded.wrapper.unmount()

    // 标准分页条（layout="total, prev, pager, next, jumper"，保 pageSize=10，无手写跳转与双总数）
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
      data: [projectRow()],
      total: 25,
      pages: 3
    })
    const third = await mountListPage()
    const pagination = third.wrapper.findComponent({ name: 'ElPagination' })
    expect(pagination.exists()).toBe(true)
    expect(pagination.props('layout')).toBe('total, prev, pager, next, jumper')
    expect(pagination.props('pageSize')).toBe(10)
    expect(third.wrapper.find('.total-text').exists()).toBe(false)
    expect(findButton(third.wrapper, '跳转')).toBeUndefined()
    pagination.vm.$emit('current-change', 2)
    await flushPromises()
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 2,
      pageSize: 10
    })
    pagination.vm.$emit('current-change', 3)
    await flushPromises()
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 3,
      pageSize: 10
    })
    third.wrapper.unmount()
  })

  it('新增项目弹窗：空编号被拦截，保存提交四字段（任务卡 §6.1）', async () => {
    const { wrapper } = await mountListPage()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('项目编号不能为空')
    expect(managementApi.saveManagementProjectApi).not.toHaveBeenCalled()
    await setBodyInput(0, 'XM-009')
    await setBodyInput(1, '园区九期')
    emitBodyModelUpdate(bodyNth('.el-dialog__body .el-select', 0), 'ElSelect', '1')
    await flushPromises()
    await clickDialogButton('确定')
    expect(managementApi.saveManagementProjectApi).toHaveBeenCalledWith({
      projectId: '',
      projectNo: 'XM-009',
      projectName: '园区九期',
      types: '1',
      remarks: ''
    })
    wrapper.unmount()
  })

  it('修改弹窗回填行数据并携带 projectId；删除传 { projectId } 并刷新', async () => {
    const { wrapper } = await mountListPage()
    await findRowButton(wrapper, '修改')?.trigger('click')
    await flushPromises()
    expect(bodyInputs()[0].value).toBe('XM-001')
    expect(bodyInputs()[1].value).toBe('园区一期')
    await clickDialogButton('确定')
    expect(managementApi.saveManagementProjectApi).toHaveBeenCalledWith({
      projectId: 'P-1001',
      projectNo: 'XM-001',
      projectName: '园区一期',
      types: '0',
      remarks: '重点项目'
    })
    await findRowButton(wrapper, '删除')?.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(managementApi.deleteManagementProjectApi).toHaveBeenCalledWith('P-1001')
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('点项目名称跳详情页 isScan=true；点编辑跳 isScan=false（任务卡 §6.1）', async () => {
    const { router, wrapper } = await mountListPage()
    await findRowButton(wrapper, '园区一期')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/management/index?projectId=P-1001&isScan=true'
    )
    await router.push('/managementinfo/index')
    await flushPromises()
    await findRowButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/management/index?projectId=P-1001&isScan=false'
    )
    wrapper.unmount()
  })
})

/* ================================================================== 五、详情页外壳 */

describe('T-0031 视图：详情页外壳（ManagementDetailView）', () => {
  it('挂载查询租户/默认租户信息登记/八个页签顺序/页签切换懒加载各台账', async () => {
    const { wrapper } = await mountDetail()
    expect(managementApi.selectManagementTenantApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('合同历史记录')
    expect(wrapper.text()).toContain('甲公司')
    expect(wrapper.findAll('.el-radio-button').map((item) => item.text().trim())).toEqual([
      '租户信息登记',
      '电费登记',
      '水费登记',
      '车位登记',
      '租金登记',
      '停车费统计',
      '停车卡费用',
      '退租信息登记'
    ])
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(managementApi.selectCarportApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('车牌号')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.RENT)
    expect(managementApi.selectRentRegisterApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.PARKING_FEE_STAT)
    expect(managementApi.selectParkingFeeStatApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.PARKING_CARD)
    expect(managementApi.selectParkingCardApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.ELECTRICITY)
    expect(managementApi.selectElectricityFeeApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.WATER)
    expect(managementApi.selectWaterFeeApi).toHaveBeenCalledWith('P-1001')
    wrapper.unmount()
  })

  it('返回列表跳 /managementinfo/index；isScan=true 隐藏新增/保存类操作', async () => {
    const first = await mountDetail()
    await findButton(first.wrapper, '返回列表')?.trigger('click')
    await flushPromises()
    expect(first.router.currentRoute.value.path).toBe('/managementinfo/index')
    first.wrapper.unmount()
    const second = await mountDetail({ isScan: 'true' })
    expect(findButton(second.wrapper, '保存')).toBeUndefined()
    expect(findButton(second.wrapper, '批量导入')).toBeUndefined()
    await switchTypeTab(second.wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(findButton(second.wrapper, '新增')).toBeUndefined()
    second.wrapper.unmount()
  })

  it('退租信息登记：查看态只读，编辑后可保存整行（type=6 查看 / type=10 编辑）', async () => {
    const { wrapper } = await mountDetail()
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.SURRENDER_VIEW)
    expect(wrapper.text()).toContain('退租原因')
    expect(findButton(wrapper, '保存')).toBeUndefined()
    expect(findButton(wrapper, '编辑')).toBeDefined()
    await findButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    expect(findButton(wrapper, '保存')).toBeDefined()
    // 表单输入顺序：退租日期/办理状态/退款账户/押金应退/结清扣款/违约扣款/实际应退
    const inputs = wrapper.findAll('.surrender-form input')
    await inputs[4].setValue('800')
    await flushPromises()
    await inputs[5].setValue('200')
    await flushPromises()
    // 押金应退来自查询行（5000），实际应退金额 = 5000 - 800 - 200
    expect((inputs[6].element as HTMLInputElement).value).toBe('4000')
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: '甲公司',
        SurrenderStatus: '办理中',
        UtilitySettlementDeduction: '800',
        BreachDeduction: '200',
        ActualRefundAmount: '4000'
      })
    )
    wrapper.unmount()
  })
})
