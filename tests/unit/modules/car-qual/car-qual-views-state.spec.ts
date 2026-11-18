/**
 * 车辆管理与企业资质管理模块视图单元测试 · 第三分册（T-0066 外部审查返工回归）
 * 覆盖：
 * - 返工项 1【P0】车辆状态空串误显启停按钮（CarBasicEnterView，Jackson null -> '' 防御）
 * - 返工项 2【P1】wfInstId 路由切换重拉详情与全量重置（CarUseDetailView）
 * - 返工项 3【P1】资质树节点 aptitudeId 空串按顶级 0 刷新子级（QualInfoView）
 * 使用汇总/详情/类型/录入/编辑弹窗见 car-qual-views.spec.ts，
 * 维护/油费/资质/LI-100 回归见 car-qual-views-more.spec.ts；
 * 共享工具与接口 mock 见 carQualSpecUtils.ts
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mount, flushPromises } from './carQualSpecUtils'
import * as carQualApi from '@/api/car-qual'
import type { CarInfoListItem } from '@/api/car-qual'
import CarBasicEnterView from '@/modules/car-qual/views/CarBasicEnterView.vue'
import CarUseDetailView from '@/modules/car-qual/views/CarUseDetailView.vue'
import QualInfoView from '@/modules/car-qual/views/QualInfoView.vue'
import {
  clearTeleportNodes,
  findButtonByText,
  installCarQualApiMocks,
  installSilentMessages,
  mountOptions,
  page
} from './carQualSpecUtils'

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  installCarQualApiMocks()
})

/** 取第 index 行操作列按钮文案（顺序：编辑/删除/[停用|启用]） */
function rowActionTexts(wrapper: VueWrapper, index: number): string[] {
  const rows = wrapper.findAll('.el-table__row')
  return rows[index].findAll('button').map((btn) => btn.text().trim())
}

/**
 * 按标签取 el-descriptions 描述项的值（空值渲染为 '-'）
 * Element Plus 2.14.7 在 border 模式下标签与内容为相邻的两个 td
 * （.el-descriptions__label 与 .el-descriptions__content）
 */
function descriptionsValue(wrapper: VueWrapper, label: string): string {
  const labelCell = wrapper
    .findAll('.el-descriptions__label')
    .find((cell) => cell.text().trim() === label)
  if (!labelCell) throw new Error(`未找到描述项：${label}`)
  return labelCell.element.nextElementSibling?.textContent?.trim() ?? ''
}

/* ----------------------------------------------------------- 返工项 1（P0） */

describe('T-0066 返工项 1：车辆状态启停按钮显隐（CarBasicEnterView，P0）', () => {
  it('state=1 渲染「停用」、state=0 渲染「启用」', async () => {
    vi.spyOn(carQualApi, 'pageCarInfoApi').mockResolvedValue(
      page([
        { carId: 1, carNo: '闽A00001', state: 1 },
        { carId: 2, carNo: '闽A00002', state: 0 }
      ])
    )
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    expect(rowActionTexts(wrapper, 0)).toEqual(['编辑', '删除', '停用'])
    expect(rowActionTexts(wrapper, 1)).toEqual(['编辑', '删除', '启用'])
    wrapper.unmount()
  })

  it("state 为 '' / null / 缺省时「停用」「启用」均不渲染", async () => {
    // 后端 BaseCarMsg.java:26 state 为可空 Integer，全局 Jackson2Object 把 null 序列化为 ''
    // （修复前 Number('') === 0 === CAR_STATE_DISABLED 恒真，空状态错显「启用」按钮）
    const rows: CarInfoListItem[] = JSON.parse(
      '[{"carId":3,"carNo":"闽A00003","state":""},{"carId":4,"carNo":"闽A00004","state":null},{"carId":5,"carNo":"闽A00005"}]'
    )
    vi.spyOn(carQualApi, 'pageCarInfoApi').mockResolvedValue(page(rows))
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    expect(wrapper.findAll('.el-table__row')).toHaveLength(3)
    expect(rowActionTexts(wrapper, 0)).toEqual(['编辑', '删除'])
    expect(rowActionTexts(wrapper, 1)).toEqual(['编辑', '删除'])
    expect(rowActionTexts(wrapper, 2)).toEqual(['编辑', '删除'])
    expect(findButtonByText(wrapper, '启用')).toBeUndefined()
    expect(findButtonByText(wrapper, '停用')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ----------------------------------------------------------- 返工项 2（P1） */

describe('T-0066 返工项 2：wfInstId 切换重拉与详情全量重置（CarUseDetailView，P1）', () => {
  /** wfInstId=1001 单详情（可选字段齐全） */
  const detail1001 = {
    wfBaseMsg: { wfInstId: '1001', wfTitle: '用车申请1001', importance: '1' },
    carUse: {
      applyManName: '张三',
      applyDate: '2026-01-05 08:00:00',
      useTypeName: '正常使用',
      carNo: '闽A12345',
      destination: '福州',
      beginTime: '2026-01-06 09:00:00',
      expectBackTime: '2026-01-07 18:00:00',
      endTime: '2026-01-07 20:00:00',
      beginMiles: '1000',
      endMiles: '1200',
      miles: '200',
      useReason: '出差'
    }
  }

  /** wfInstId=1002 单详情（缺失 useReason / endTime / miles 等可选字段） */
  const detail1002 = {
    wfBaseMsg: { wfInstId: '1002', wfTitle: '用车申请1002', importance: '1' },
    carUse: {
      applyManName: '李四',
      applyDate: '2026-02-05 08:00:00',
      useTypeName: '正常使用',
      carNo: '闽B67890',
      destination: '厦门',
      beginTime: '2026-02-06 09:00:00',
      expectBackTime: '2026-02-07 18:00:00'
    }
  }

  /** 按路由 wfInstId 返回对应详情（SPA 内切换查询参数时组件复用） */
  function mockDetailByInstId() {
    vi.spyOn(carQualApi, 'getCarUseInfoApi').mockImplementation(async (params) =>
      params.wfInstId === '1002' ? detail1002 : detail1001
    )
  }

  it('wfInstId 从 1001 切换到 1002 时重新请求详情并回填新数据', async () => {
    mockDetailByInstId()
    const { router, options } = mountOptions()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, options)
    await flushPromises()

    expect(carQualApi.getCarUseInfoApi).toHaveBeenCalledTimes(1)
    expect(carQualApi.getCarUseInfoApi).toHaveBeenCalledWith({ wfInstId: '1001' })
    expect(descriptionsValue(wrapper, '申请人')).toBe('张三')
    expect(descriptionsValue(wrapper, '目的地')).toBe('福州')

    await router.push('/car/carusedetail?wfInstId=1002')
    await flushPromises()
    await flushPromises()

    expect(carQualApi.getCarUseInfoApi).toHaveBeenCalledTimes(2)
    expect(carQualApi.getCarUseInfoApi).toHaveBeenLastCalledWith({ wfInstId: '1002' })
    expect(descriptionsValue(wrapper, '申请人')).toBe('李四')
    expect(descriptionsValue(wrapper, '目的地')).toBe('厦门')
    expect(descriptionsValue(wrapper, '申请日期')).toBe('2026-02-05')
    wrapper.unmount()
  })

  it('新单响应缺失可选字段时该字段为空（-）而非残留上一单值', async () => {
    mockDetailByInstId()
    const { router, options } = mountOptions()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, options)
    await flushPromises()

    // 1001 单：可选字段均有值
    expect(descriptionsValue(wrapper, '用车事由')).toBe('出差')
    expect(descriptionsValue(wrapper, '实际用车公里数')).toBe('200')
    expect(descriptionsValue(wrapper, '实际返回时间')).toBe('2026-01-07')

    await router.push('/car/carusedetail?wfInstId=1002')
    await flushPromises()
    await flushPromises()

    // 1002 单响应缺失这些字段：loadDetail 入口全量重置后回填，必须回落到 '-'，
    // 严禁 Object.assign 局部覆盖残留上一单的 '出差' / '200' / '闽A12345'
    expect(descriptionsValue(wrapper, '用车事由')).toBe('-')
    expect(descriptionsValue(wrapper, '实际用车公里数')).toBe('-')
    expect(descriptionsValue(wrapper, '实际返回时间')).toBe('-')
    expect(descriptionsValue(wrapper, '外出公里数')).toBe('-')
    expect(wrapper.text()).not.toContain('出差')
    expect(wrapper.text()).not.toContain('闽A12345')
    wrapper.unmount()
  })
})

/* ----------------------------------------------------------- 返工项 3（P1） */

describe('T-0066 返工项 3：资质树节点 aptitudeId 空串归算（QualInfoView，P1）', () => {
  it("树节点 aptitudeId 为 '' 时按顶级 0 刷新子级（?? 0 不防空串）", async () => {
    // 后端 DefAptitudeInfo.aptitudeId 可空，Jackson null -> ''，`?? 0` 会原样下发空串
    vi.spyOn(carQualApi, 'getQualInfoTreeApi').mockResolvedValue({
      aptitudeId: 0,
      aptitudeName: '资质信息',
      subAptitudes: [
        {
          aptitudeId: '',
          aptitudeName: '空ID节点',
          aptitudeType: 1,
          upAptitudeId: 0,
          sort: 10,
          subAptitudes: []
        }
      ]
    })
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    const nodes = wrapper.findAll('.el-tree-node')
    // 第 0 个为虚拟根，第 1 个为 aptitudeId 为 '' 的节点
    await nodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    expect(carQualApi.listQualInfoByUpApi).toHaveBeenCalledWith({ upAptitudeId: 0 })
    wrapper.unmount()
  })
})
