/**
 * T-0106 专项单测：流程绘制器 P0-4 根治
 * 覆盖：
 * - wfDiagramGeometry 自适应节点宽 getNodeRectWidth、超长截断与存量紧凑 loc 坐标零叠压连线
 * - wfDiagramLayout 非破坏性横向拓扑一键整理布局（含分支/聚合、环路与孤立节点）、包围盒与缩放夹紧
 * - WfDiagramDesigner / WfDiagramPreview 点阵网格、缩放/居中复位控制条、非破坏性重排与调色板样式回归
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { mockElMessage } from '../../../../helpers'
import WfDiagramDesigner from '@/modules/flow/engine-manage/components/WfDiagramDesigner.vue'
import WfDiagramPreview from '@/modules/flow/engine-manage/components/WfDiagramPreview.vue'
import {
  NODE_RECT_MAX_WIDTH,
  NODE_RECT_MIN_WIDTH,
  formatNodeDisplayText,
  getLinkEndpoints,
  getLinkRenderGeometry,
  getNodeHalfSize,
  getNodeRectWidth,
  getNodeShapePath
} from '@/modules/flow/engine-manage/composables/wfDiagramGeometry'
import {
  DIAGRAM_ZOOM_MAX,
  DIAGRAM_ZOOM_MIN,
  clampDiagramZoom,
  computeAutoLayoutLocs,
  computeDiagramBounds
} from '@/modules/flow/engine-manage/composables/wfDiagramLayout'
import { parseNodeLoc, WfStepType } from '@/modules/flow/engine-manage/composables/wfDiagramPure'
import * as engineApi from '@/api/flow/engineManage'
import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'

const COMPACT_LEGACY_DIAGRAM = {
  modId: 20001,
  modName: '存量紧凑模板',
  nodeDataArray: JSON.stringify([
    { key: 'S', stepType: '0', text: '开始', figure: 'Circle', loc: '80 180' },
    { key: 'T1', stepType: '2', text: '出纳', tacheId: '11', loc: '185 180' },
    { key: 'T2', stepType: '2', text: '会计', tacheId: '12', loc: '290 180' },
    { key: 'E', stepType: '1', text: '结束', figure: 'Circle', loc: '395 180' }
  ]),
  linkDataArray: JSON.stringify([
    { lineId: 'L1', from: 'S', to: 'T1' },
    { lineId: 'L2', from: 'T1', to: 'T2' },
    { lineId: 'L3', from: 'T2', to: 'E' }
  ])
}

describe('wfDiagramGeometry：自适应节点宽与紧凑坐标零叠压', () => {
  it('getNodeRectWidth 按文本字数在 [84, 160] 间自适应', () => {
    expect(getNodeRectWidth('')).toBe(NODE_RECT_MIN_WIDTH)
    expect(getNodeRectWidth('出纳')).toBe(NODE_RECT_MIN_WIDTH)
    expect(getNodeRectWidth('工作节点')).toBe(NODE_RECT_MIN_WIDTH)
    const midWidth = getNodeRectWidth('部门经理审批')
    expect(midWidth).toBeGreaterThan(NODE_RECT_MIN_WIDTH)
    expect(midWidth).toBeLessThan(NODE_RECT_MAX_WIDTH)
    expect(getNodeRectWidth('工程建设分管领导联合审批核验')).toBe(NODE_RECT_MAX_WIDTH)
  })

  it('旧 GoJS 紧凑坐标（中心距 105px）下“出纳 → 会计”零叠压且箭头完整可见', () => {
    const n1: ModFlowNode = { key: 'T1', stepType: WfStepType.TASK, text: '出纳', loc: '185 180' }
    const n2: ModFlowNode = { key: 'T2', stepType: WfStepType.TASK, text: '会计', loc: '290 180' }

    const endpoints = getLinkEndpoints(n1, n2)
    expect(endpoints.x2 - endpoints.x1).toBe(21)

    const geom = getLinkRenderGeometry(n1, n2)
    expect(geom.x2).toBeGreaterThan(geom.x1)
    expect(geom.arrow).toMatch(/^M248,180 L/)

    // 不同文本宽度的节点生成不同宽度的矩形 path
    const narrowPath = getNodeShapePath(WfStepType.TASK, '出纳')
    const widePath = getNodeShapePath(WfStepType.TASK, '财务总监终审复核')
    expect(narrowPath).not.toBe(widePath)
  })

  it('formatNodeDisplayText 仅对超长矩形文本优雅截断，短文本与圆/菱形保持原文', () => {
    expect(formatNodeDisplayText('出纳', WfStepType.TASK)).toBe('出纳')
    expect(formatNodeDisplayText('开始', WfStepType.START)).toBe('开始')
    const truncated = formatNodeDisplayText('工程项目总承包联合会审超长环节名称', WfStepType.TASK)
    expect(truncated.endsWith('…')).toBe(true)
    expect(truncated.length).toBeLessThan('工程项目总承包联合会审超长环节名称'.length)
  })
})

describe('wfDiagramLayout：横向拓扑重排、视口边界与缩放夹紧', () => {
  it('computeAutoLayoutLocs 按横向拓扑安全间距排布分支/聚合图，任意节点零叠压', () => {
    const nodes: ModFlowNode[] = [
      { key: 'S', stepType: WfStepType.START, text: '开始', loc: '50 50' },
      { key: 'B', stepType: WfStepType.BRANCH, text: '分支', loc: '60 50' },
      { key: 'A', stepType: WfStepType.TASK, text: '部门经理审批', loc: '70 50' },
      { key: 'C', stepType: WfStepType.TASK, text: '财务复核审批', loc: '80 50' },
      { key: 'M', stepType: WfStepType.MERGE, text: '汇聚', loc: '90 50' },
      { key: 'E', stepType: WfStepType.END, text: '结束', loc: '100 50' }
    ]
    const links: ModFlowLink[] = [
      { lineId: '1', from: 'S', to: 'B' },
      { lineId: '2', from: 'B', to: 'A' },
      { lineId: '3', from: 'B', to: 'C' },
      { lineId: '4', from: 'A', to: 'M' },
      { lineId: '5', from: 'C', to: 'M' },
      { lineId: '6', from: 'M', to: 'E' }
    ]

    const locMap = computeAutoLayoutLocs(nodes, links)
    expect(locMap.size).toBe(nodes.length)

    const pS = parseNodeLoc(locMap.get('S'))
    const pB = parseNodeLoc(locMap.get('B'))
    const pA = parseNodeLoc(locMap.get('A'))
    const pC = parseNodeLoc(locMap.get('C'))
    const pM = parseNodeLoc(locMap.get('M'))
    const pE = parseNodeLoc(locMap.get('E'))

    expect(pS.x).toBeLessThan(pB.x)
    expect(pB.x).toBeLessThan(pA.x)
    expect(pA.x).toBe(pC.x)
    expect(Math.abs(pA.y - pC.y)).toBeGreaterThanOrEqual(100)
    expect(pA.x).toBeLessThan(pM.x)
    expect(pM.x).toBeLessThan(pE.x)

    // 验证所有节点两两包围盒无任何重叠
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]
        const b = nodes[j]
        const ca = parseNodeLoc(locMap.get(String(a.key)))
        const cb = parseNodeLoc(locMap.get(String(b.key)))
        const ha = getNodeHalfSize(a)
        const hb = getNodeHalfSize(b)
        const overlapX = Math.abs(ca.x - cb.x) < ha.rx + hb.rx
        const overlapY = Math.abs(ca.y - cb.y) < ha.ry + hb.ry
        expect(overlapX && overlapY).toBe(false)
      }
    }
  })

  it('computeAutoLayoutLocs 安全处理回边环路与孤立节点，不死循环且无遗漏', () => {
    const nodes: ModFlowNode[] = [
      { key: 'S', stepType: WfStepType.START, text: '开始', loc: '0 0' },
      { key: 'T1', stepType: WfStepType.TASK, text: '初审', loc: '0 0' },
      { key: 'T2', stepType: WfStepType.TASK, text: '复审', loc: '0 0' },
      { key: 'ISO', stepType: WfStepType.TASK, text: '孤立节点', loc: '0 0' }
    ]
    const links: ModFlowLink[] = [
      { lineId: '1', from: 'S', to: 'T1' },
      { lineId: '2', from: 'T1', to: 'T2' },
      { lineId: '3', from: 'T2', to: 'T1' }
    ]
    const locMap = computeAutoLayoutLocs(nodes, links)
    expect(locMap.size).toBe(4)
    expect(locMap.has('ISO')).toBe(true)
  })

  it('computeDiagramBounds 兼容负坐标与超宽坐标，clampDiagramZoom 正确夹紧', () => {
    const bounds = computeDiagramBounds([
      { key: 'A', stepType: WfStepType.TASK, text: '左偏', loc: '-120 -80' },
      { key: 'B', stepType: WfStepType.TASK, text: '右偏', loc: '1400 700' }
    ])
    expect(bounds.minX).toBeLessThan(0)
    expect(bounds.minY).toBeLessThan(0)
    expect(bounds.width).toBeGreaterThan(1500)
    expect(bounds.height).toBeGreaterThan(700)

    expect(clampDiagramZoom(0.1)).toBe(DIAGRAM_ZOOM_MIN)
    expect(clampDiagramZoom(3)).toBe(DIAGRAM_ZOOM_MAX)
    expect(clampDiagramZoom(1.2)).toBe(1.2)
  })
})

describe('WfDiagramDesigner / WfDiagramPreview：P0-4 交互与样式回归', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(engineApi, 'getProcModDetailApi').mockResolvedValue(COMPACT_LEGACY_DIAGRAM)
    vi.spyOn(engineApi, 'saveProcModDetailApi').mockResolvedValue('')
    mockElMessage()
  })

  it('加载存量紧凑坐标不擅改坐标，支持点阵网格、缩放/居中复位与非破坏性一键整理布局', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 20001, modName: '存量紧凑模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 1. 加载时保持存量紧凑 loc 原样不篡改，并渲染点阵参考网格
    const initialTransforms = wrapper.findAll('.wf-node').map((n) => n.attributes('transform'))
    expect(initialTransforms).toEqual([
      'translate(80 180)',
      'translate(185 180)',
      'translate(290 180)',
      'translate(395 180)'
    ])
    expect(wrapper.find('pattern circle.canvas-grid-dot').exists()).toBe(true)
    expect(wrapper.find('rect.canvas-grid-bg').exists()).toBe(true)

    // 2. 右上角缩放/居中复位控制条
    expect(wrapper.find('.canvas-zoom-label').text()).toBe('100%')
    const zoomInBtn = wrapper.find('button[aria-label="放大画布"]')
    const zoomOutBtn = wrapper.find('button[aria-label="缩小画布"]')
    const resetBtn = wrapper.find('button[aria-label="居中复位"]')
    await zoomInBtn.trigger('click')
    expect(wrapper.find('.canvas-zoom-label').text()).toBe('110%')
    await zoomOutBtn.trigger('click')
    await zoomOutBtn.trigger('click')
    expect(wrapper.find('.canvas-zoom-label').text()).toBe('90%')
    await resetBtn.trigger('click')
    expect(wrapper.find('.canvas-zoom-label').text()).toBe('100%')

    // 3. 点击「一键整理布局」仅更新内存坐标，绝不自动发起保存请求
    const layoutBtn = wrapper
      .findAll('.designer-actions button')
      .find((b) => b.text().includes('一键整理布局'))
    expect(layoutBtn).toBeDefined()
    await layoutBtn!.trigger('click')
    await flushPromises()

    expect(engineApi.saveProcModDetailApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith(expect.stringContaining('整理布局'))
    const laidOutTransforms = wrapper.findAll('.wf-node').map((n) => n.attributes('transform'))
    expect(laidOutTransforms).not.toEqual(initialTransforms)

    // 4. 用户主动点击保存后才落库提交新坐标
    const saveBtn = wrapper
      .findAll('.designer-actions button')
      .find((b) => b.text().includes('保存流程设计图'))!
    await saveBtn.trigger('click')
    await flushPromises()
    expect(engineApi.saveProcModDetailApi).toHaveBeenCalledTimes(1)
  })

  it('WfDiagramPreview 同步渲染点阵底纹、自适应节点与缩放控制条', async () => {
    const wrapper = mount(WfDiagramPreview, {
      props: { modId: 20001, wfName: '存量紧凑模板' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('rect.preview-grid-bg').exists()).toBe(true)
    expect(wrapper.find('.preview-zoom-label').text()).toBe('100%')
    await wrapper.find('button[aria-label="放大画布"]').trigger('click')
    expect(wrapper.find('.preview-zoom-label').text()).toBe('110%')
    await wrapper.find('button[aria-label="居中复位"]').trigger('click')
    expect(wrapper.find('.preview-zoom-label').text()).toBe('100%')
  })

  it('左侧调色板样式回归：宽 152px 防折行、显式 var(--card) 背景与 var(--line-strong) 描边防分支隐身', () => {
    const scss = readFileSync(
      resolve(process.cwd(), 'src/modules/flow/engine-manage/components/wf-diagram-designer.scss'),
      'utf8'
    )
    expect(scss).toMatch(/\.designer-palette[\s\S]*flex:\s*0\s+0\s+152px;/)
    expect(scss).toMatch(/\.palette-item[\s\S]*background:\s*var\(--card\);/)
    expect(scss).toMatch(/\.palette-swatch[\s\S]*border:\s*1px\s+solid\s+var\(--line-strong\);/)
  })
})
