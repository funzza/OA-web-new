/**
 * 流程图设计器交互逻辑 composable 与 SVG 几何纯函数（LI-081 核心）
 * 彻底去除旧实现对全局 go.js / FlowDesigner / FlowDisplay / layer.msg / jQuery $ 的依赖，
 * 改为原生 Vue 3 响应式状态 + SVG/DOM 交互；设计器全部基于共享基座
 * composables/wfDiagramPure.ts 的纯函数，不重复实现模型解析、序列化与拓扑校验。
 *
 * 依据：
 * - 旧 static/js/workflow/flow-desinger.js:4-28（WfConstants 步骤类型）、:106-343（checkData 拓扑校验）、:415-421（GUID 格式）
 *
 * stepType 运行时取值契约说明（任务卡 §4.2.2 与 LI-081 的“开始 1/工作 2/分支 3/聚合 4/结束 5”
 * 编号与运行时契约冲突，按“接口契约零改动”以旧契约为准，四方一致）：
 *   开始 = 0（WfConstants.ACT_TYPE_START）
 *   结束 = 1（ACT_TYPE_END）
 *   工作环节 = 2（ACT_TYPE_TASK）
 *   分支 = 4（ACT_TYPE_BRANCH）
 *   聚合 = 5（ACT_TYPE_MERGE）
 * 佐证：旧 flow-desinger.js:6-11、后端 workflow-engine Activity 常量（javap 实测
 * TYPE_START=0/TYPE_END=1/TYPE_HUMAN=2/TYPE_BRANCH=4/TYPE_MERGE=5）、
 * stage 2 src/flow/diagram/types.ts:11-25。
 */
import { onBeforeUnmount, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { SelectedTache } from '@/modules/flow/engine-manage/components/TacheSelectorDialog.vue'
import {
  getProcModDetailApi,
  saveProcModDetailApi,
  type ModFlowLink,
  type ModFlowNode
} from '@/api/flow/engineManage'
import {
  checkFlowDiagramData,
  createDiagramLineId,
  createDiagramNode,
  formatNodeLoc,
  normalizeStepType,
  parseGraphLinksModel,
  parseNodeLoc,
  serializeGraphLinksModel,
  WfStepType
} from './wfDiagramPure'
import {
  DIAGRAM_CANVAS_HEIGHT,
  DIAGRAM_CANVAS_WIDTH,
  NODE_CIRCLE_RADIUS,
  NODE_DIAMOND_RX,
  NODE_DIAMOND_RY,
  NODE_RECT_HEIGHT,
  NODE_RECT_MAX_WIDTH,
  NODE_RECT_MIN_WIDTH,
  NODE_RECT_WIDTH,
  formatNodeDisplayText,
  getDefaultNodeLoc,
  getLinkEndpoints,
  getLinkRenderGeometry,
  getLinkTextPoint,
  getNodeBorderPoint,
  getNodeCenter,
  getNodeFillVar,
  getNodeHalfSize,
  getNodeRectWidth,
  getNodeShapePath,
  getNodeTextAttr,
  type DiagramHalfSize,
  type DiagramPoint
} from './wfDiagramGeometry'
import {
  DIAGRAM_ZOOM_MAX,
  DIAGRAM_ZOOM_MIN,
  DIAGRAM_ZOOM_STEP,
  clampDiagramZoom,
  computeAutoLayoutLocs,
  computeDiagramBounds,
  type DiagramViewportBounds
} from './wfDiagramLayout'

export {
  DIAGRAM_CANVAS_HEIGHT,
  DIAGRAM_CANVAS_WIDTH,
  DIAGRAM_ZOOM_MAX,
  DIAGRAM_ZOOM_MIN,
  DIAGRAM_ZOOM_STEP,
  NODE_CIRCLE_RADIUS,
  NODE_DIAMOND_RX,
  NODE_DIAMOND_RY,
  NODE_RECT_HEIGHT,
  NODE_RECT_MAX_WIDTH,
  NODE_RECT_MIN_WIDTH,
  NODE_RECT_WIDTH,
  clampDiagramZoom,
  computeAutoLayoutLocs,
  computeDiagramBounds,
  formatNodeDisplayText,
  getDefaultNodeLoc,
  getLinkEndpoints,
  getLinkRenderGeometry,
  getLinkTextPoint,
  getNodeBorderPoint,
  getNodeCenter,
  getNodeFillVar,
  getNodeHalfSize,
  getNodeRectWidth,
  getNodeShapePath,
  getNodeTextAttr,
  type DiagramHalfSize,
  type DiagramPoint,
  type DiagramViewportBounds
}

/** 拖拽状态（鼠标事件，兼容性好且可在 jsdom 下单测；x/y 为节点原始 loc） */
let dragState: {
  key: string
  startX: number
  startY: number
  x: number
  y: number
  scale: number
} | null = null

/**
 * 流程图设计器状态与交互
 * 交互模型：点击左侧调色板添加节点 → 鼠标拖拽移动 → 点击选中 →
 * 工具栏「连线」开关进入连线模式（点源节点再点目标节点）→
 * 双击工作节点绑环节 / 双击连线编辑条件 → 删除选中或 Delete 键删除 →
 * 保存前 checkFlowDiagramData 拓扑校验。
 */
export function useWfDiagram() {
  const nodes = ref<ModFlowNode[]>([])
  const links = ref<ModFlowLink[]>([])
  const selectedNodeKey = ref('')
  const selectedLinkId = ref('')
  const linkSourceKey = ref('')
  const linking = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const tacheSelectorVisible = ref(false)
  const editingNode = ref<ModFlowNode | null>(null)

  function findNode(key: string): ModFlowNode | null {
    return nodes.value.find((item) => item.key === key) ?? null
  }

  function findLink(lineId: string): ModFlowLink | null {
    return links.value.find((item) => item.lineId === lineId) ?? null
  }

  function clearSelection() {
    selectedNodeKey.value = ''
    selectedLinkId.value = ''
    linkSourceKey.value = ''
  }

  /** 添加节点（调色板按钮） */
  function addNode(stepType: string): ModFlowNode {
    const node = createDiagramNode(stepType, getDefaultNodeLoc(stepType, nodes.value))
    nodes.value.push(node)
    selectedNodeKey.value = node.key
    selectedLinkId.value = ''
    return node
  }

  /** 节点点击：普通模式选中，连线模式作为连线起点/终点 */
  function handleNodeClick(key: string) {
    if (linking.value) {
      handleLinkEndpointClick(key)
      return
    }
    selectedNodeKey.value = key
    selectedLinkId.value = ''
  }

  /** 连线模式下点击节点 */
  function handleLinkEndpointClick(key: string) {
    if (!linkSourceKey.value) {
      linkSourceKey.value = key
      selectedNodeKey.value = key
      selectedLinkId.value = ''
      return
    }
    if (linkSourceKey.value === key) {
      // 再次点击起点视为取消本次连线
      linkSourceKey.value = ''
      return
    }
    createLink(linkSourceKey.value, key)
    linkSourceKey.value = ''
  }

  /** 建立连线（lineId 由共享基座 createDiagramLineId 生成） */
  function createLink(from: string, to: string): ModFlowLink | null {
    const exists = links.value.some((item) => item.from === from && item.to === to)
    if (exists) {
      ElMessage.warning('节点间已存在相同连线，无需重复添加。')
      return null
    }
    const link: ModFlowLink = { lineId: createDiagramLineId(), from, to }
    links.value.push(link)
    selectedLinkId.value = link.lineId
    selectedNodeKey.value = ''
    return link
  }

  /** 连线开关 */
  function toggleLinking() {
    linking.value = !linking.value
    linkSourceKey.value = ''
    if (linking.value) {
      selectedNodeKey.value = ''
      selectedLinkId.value = ''
    }
  }

  /** 连线点击选中 */
  function handleLinkClick(lineId: string) {
    selectedLinkId.value = lineId
    selectedNodeKey.value = ''
  }

  /** 删除选中（工具栏删除按钮与 Delete 键共用） */
  function removeSelected() {
    if (selectedLinkId.value) return removeLink(selectedLinkId.value)
    if (selectedNodeKey.value) return removeNode(selectedNodeKey.value)
    ElMessage.warning('请先选择要删除的节点或连线。')
  }

  /** 删除节点（同步清理其关联连线） */
  function removeNode(key: string) {
    nodes.value = nodes.value.filter((item) => item.key !== key)
    links.value = links.value.filter((item) => item.from !== key && item.to !== key)
    clearSelection()
  }

  /** 删除连线 */
  function removeLink(lineId: string) {
    links.value = links.value.filter((item) => item.lineId !== lineId)
    clearSelection()
  }

  /** 节点按下：选中并启动拖拽（支持当前缩放比换算，默认 1:1） */
  function handleNodeMouseDown(key: string, event: MouseEvent, scale = 1) {
    if (linking.value) return handleLinkEndpointClick(key)
    const node = findNode(key)
    if (!node) return

    selectedNodeKey.value = key
    selectedLinkId.value = ''
    const { x, y } = parseNodeLoc(node.loc)
    dragState = {
      key,
      startX: Number(event.clientX) || 0,
      startY: Number(event.clientY) || 0,
      x,
      y,
      scale: Number.isFinite(scale) && scale > 0 ? scale : 1
    }
    window.addEventListener('mousemove', onDragMove)
    window.addEventListener('mouseup', onDragEnd)
  }

  function onDragMove(event: MouseEvent) {
    if (!dragState) return
    const node = findNode(dragState.key)
    if (!node) return
    const offsetX = ((Number(event.clientX) || 0) - dragState.startX) / dragState.scale
    const offsetY = ((Number(event.clientY) || 0) - dragState.startY) / dragState.scale
    const x = Math.max(0, dragState.x + offsetX)
    const y = Math.max(0, dragState.y + offsetY)
    node.loc = formatNodeLoc(x, y)
  }

  function onDragEnd() {
    dragState = null
    detachDragListeners()
  }

  function detachDragListeners() {
    window.removeEventListener('mousemove', onDragMove)
    window.removeEventListener('mouseup', onDragEnd)
  }

  /** 节点双击：工作节点打开环节选择器，其余类型按旧口径提示不可编辑 */
  function handleNodeDblClick(key: string) {
    const node = findNode(key)
    if (!node) return
    const stepType = normalizeStepType(node.stepType)

    if (stepType === WfStepType.START || stepType === WfStepType.END) {
      ElMessage.warning('开始和结束节点不可编辑。')
      return
    }
    if (stepType === WfStepType.BRANCH || stepType === WfStepType.MERGE) {
      ElMessage.warning('分支和汇聚节点不可编辑。')
      return
    }
    editingNode.value = node
    tacheSelectorVisible.value = true
  }

  /** 环节选择器确认：回填 tacheId 与 text */
  function handleTacheSelected(tache: SelectedTache | null) {
    const node = editingNode.value
    if (!node) {
      ElMessage.warning('请选择流程节点')
      return
    }
    if (!tache || !tache.tacheId) {
      ElMessage.warning('请选择流程环节')
      return
    }
    node.text = tache.tacheName ?? node.text
    node.tacheId = String(tache.tacheId)
    closeTacheSelector()
  }

  /** 关闭环节选择器 */
  function closeTacheSelector() {
    tacheSelectorVisible.value = false
    editingNode.value = null
  }

  /**
   * 连线双击：编辑连线条件（text 与 condition）
   * 旧版 doLineEdit 仅提示“暂不支持连线条件编辑”，
   * 按 LI-081 裁定改进为可编辑；两字段同步写入，避免旧版展示与引擎条件不一致。
   */
  async function handleLinkDblClick(lineId: string) {
    const link = findLink(lineId)
    if (!link) return
    selectedLinkId.value = lineId
    selectedNodeKey.value = ''

    try {
      const { value } = await ElMessageBox.prompt(
        '请输入连线条件文本（分支出口建议填写判断条件）',
        '连线条件编辑',
        {
          inputValue: link.text ?? link.condition ?? '',
          inputType: 'textarea',
          confirmButtonText: '确定',
          cancelButtonText: '取消'
        }
      )
      const text = String(value ?? '').trim()
      link.text = text
      link.condition = text
    } catch {
      // 用户取消编辑，保持原值
    }
  }

  /** 画布空白点击：取消选中 */
  function handleCanvasClick() {
    if (linking.value && linkSourceKey.value) {
      linkSourceKey.value = ''
      return
    }
    clearSelection()
  }

  /** 非破坏性一键整理布局：仅更新当前画布内存坐标，不自动发起保存请求 */
  function autoLayout(): boolean {
    if (nodes.value.length === 0) {
      ElMessage.warning('当前画布暂无可整理的节点。')
      return false
    }
    const nextLocs = computeAutoLayoutLocs(nodes.value, links.value)
    for (const node of nodes.value) {
      const nextLoc = nextLocs.get(String(node.key))
      if (nextLoc) {
        node.loc = nextLoc
      }
    }
    ElMessage.success('已按流程走向整理布局，点击「保存流程设计图」后生效。')
    return true
  }

  /** 重置画布数据与选中态 */
  function resetDiagram() {
    nodes.value = []
    links.value = []
    clearSelection()
  }

  /** 加载流程模板详情并解析为节点/连线模型 */
  async function loadDiagram(modId: number | string | null | undefined) {
    if (modId === undefined || modId === null || modId === '') {
      ElMessage.error('未找到您所配置的流程模板')
      resetDiagram()
      return
    }

    loading.value = true
    try {
      const detail = await getProcModDetailApi(modId)
      const model = parseGraphLinksModel(detail)
      nodes.value = model.nodes
      links.value = model.links
      clearSelection()
    } catch {
      resetDiagram()
      ElMessage.error('加载流程模板数据失败，请重试。')
    } finally {
      loading.value = false
    }
  }

  /**
   * 保存流程设计图
   * 1. 校验模板关联（对齐旧 WfDraw.vue:299-301 提示）；
   * 2. checkFlowDiagramData 拓扑校验，不通过则警告且不发起请求；
   * 3. serializeGraphLinksModel 生成五字段载荷调用 saveProcModDetailApi。
   */
  async function saveDiagram(modId: number | string | null | undefined): Promise<boolean> {
    if (modId === undefined || modId === null || modId === '' || Number(modId) <= 0) {
      ElMessage.error('未获取到流程关联的模板信息，请检查。')
      return false
    }

    const errMsg = checkFlowDiagramData(nodes.value, links.value)
    if (errMsg) {
      ElMessage.warning(errMsg)
      return false
    }

    saving.value = true
    try {
      await saveProcModDetailApi(serializeGraphLinksModel(nodes.value, links.value, modId))
      ElMessage.success('保存成功！')
      return true
    } catch {
      // 失败提示由 HTTP 统一拦截层输出
      return false
    } finally {
      saving.value = false
    }
  }

  onBeforeUnmount(() => {
    detachDragListeners()
  })

  // 以 reactive 包装返回，模板中可直接 diagram.xxx 访问（自动解包 ref）
  return reactive({
    nodes,
    links,
    loading,
    saving,
    linking,
    selectedNodeKey,
    selectedLinkId,
    linkSourceKey,
    tacheSelectorVisible,
    addNode,
    handleNodeClick,
    handleLinkClick,
    handleNodeDblClick,
    handleLinkDblClick,
    handleNodeMouseDown,
    handleCanvasClick,
    toggleLinking,
    removeSelected,
    autoLayout,
    createLink,
    handleTacheSelected,
    closeTacheSelector,
    loadDiagram,
    saveDiagram
  })
}
