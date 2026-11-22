import { describe, it, expect } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  buildInfoListQuery,
  buildOfficialWordPayload,
  buildOfficialWordQuery,
  buildOrgSelectOptions,
  canSaveInfoMod,
  formatBigCateTitle,
  formatImportance,
  formatInfoDate,
  formatOrgNames,
  formatReceivesInfo,
  formatSelectedOrgs,
  normalizeQueryId,
  pickNonEmpty,
  resetInfoListQuery,
  resolveInfoDetailMode,
  resolveOfficialWordOrgName,
  toNumberOrZero,
  toTimeStamp,
  validateInfoUpdateForm,
  validateOfficialWordForm,
  buildInfoUpdatePayload
} from '@/modules/info/composables/infoPure'
import {
  buildCommMsgQuery,
  buildFlowMsgJumpLocation,
  buildFlowMsgJumpUrl,
  buildReadAllParams,
  buildSendMsgPayload,
  buildStaffQuery,
  buildUnreadMsgParams,
  canSendMsg,
  extractStaffIds,
  filterUnreadByType,
  isAllReceiversSelected,
  mergeReceivers,
  normalizeMsgDateValue
} from '@/modules/info/composables/infoCommPure'
import {
  quillHtmlToWangEditorHtml,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'
import { DEFAULT_INFO_LIST_QUERY, DEFAULT_INFO_MANAGE_QUERY } from '@/modules/info/types'

describe('T-0020 纯函数：信息查询参数构造（buildInfoListQuery）', () => {
  it('index 模式：startTime/endTime 传毫秒时间戳且固定 finishState=1', () => {
    const query = buildInfoListQuery(
      {
        ...DEFAULT_INFO_LIST_QUERY,
        startTime: '2026-01-01 00:00:00',
        endTime: '2026-01-31 23:59:59'
      },
      'index'
    )
    expect(query.finishState).toBe(1)
    expect(typeof query.startTime).toBe('number')
    expect(typeof query.endTime).toBe('number')
    expect(query.startTime).toBe(new Date('2026/01/01 00:00:00').getTime())
  })

  it('index 模式：时间为空时传空串', () => {
    const query = buildInfoListQuery({ ...DEFAULT_INFO_LIST_QUERY }, 'index')
    expect(query.startTime).toBe('')
    expect(query.endTime).toBe('')
  })

  it('manage 模式：startTime/endTime 传 YYYY-MM-DD 且不传 finishState', () => {
    const query = buildInfoListQuery(
      { ...DEFAULT_INFO_MANAGE_QUERY, startTime: '2026-01-01 00:00:00' },
      'manage'
    )
    expect(query.startTime).toBe('2026-01-01')
    expect('finishState' in query).toBe(false)
  })

  it('冗余查询参数原样透传（接口契约零改动）', () => {
    const query = buildInfoListQuery({ ...DEFAULT_INFO_LIST_QUERY, issueManName: '张三' }, 'index')
    expect(query.issueManName).toBe('张三')
    expect(query.pageNo).toBe(1)
    expect(query.pageSize).toBe(10)
  })
})

describe('T-0020 纯函数：重置保留路由 bigCate（LI-087）', () => {
  it('路由携带 bigCate 时重置后保留该值', () => {
    const query = resetInfoListQuery({ ...DEFAULT_INFO_LIST_QUERY }, '2')
    expect(query.bigCate).toBe('2')
    expect(query.pageNo).toBe(1)
  })

  it('路由无 bigCate 时重置为空串', () => {
    const query = resetInfoListQuery({ ...DEFAULT_INFO_LIST_QUERY }, undefined)
    expect(query.bigCate).toBe('')
  })

  it('重置不影响其他默认值', () => {
    const query = resetInfoListQuery({ ...DEFAULT_INFO_LIST_QUERY }, '')
    expect(query.importance).toBe('')
    expect(query.infoTitle).toBe('')
    expect(query.pageSize).toBe(10)
  })
})

describe('T-0062 纯函数：后端 null -> "" 空串陷阱防御（pickNonEmpty）', () => {
  it('空串、null、undefined 一律回退 fallback', () => {
    expect(pickNonEmpty('', '1')).toBe('1')
    expect(pickNonEmpty(null, '1')).toBe('1')
    expect(pickNonEmpty(undefined, '1')).toBe('1')
  })

  it('有效值（含数字 0）原样返回，严禁被空串守卫误判', () => {
    expect(pickNonEmpty('2', '1')).toBe('2')
    // 显式标注联合类型：数字有效值 + 字符串兜底的混合场景（后端字段常为 number | string）
    expect(pickNonEmpty<number | string>(3, '1')).toBe(3)
    expect(pickNonEmpty(0, 1)).toBe(0)
  })

  it('数字 0 与空串语义区分（Number("") === 0 陷阱不复现）', () => {
    expect(pickNonEmpty('', 0)).toBe(0)
    expect(pickNonEmpty(0, 9)).toBe(0)
  })

  it('toNumberOrZero：空串/null/undefined/非法串归零，数字与数字串正确转换', () => {
    expect(toNumberOrZero('')).toBe(0)
    expect(toNumberOrZero(null)).toBe(0)
    expect(toNumberOrZero(undefined)).toBe(0)
    expect(toNumberOrZero('abc')).toBe(0)
    expect(toNumberOrZero(0)).toBe(0)
    expect(toNumberOrZero('12')).toBe(12)
    expect(toNumberOrZero(12)).toBe(12)
  })
})

describe('T-0020 纯函数：三合一详情模式解析（LI-087）', () => {
  it('msgId 优先', () => {
    expect(resolveInfoDetailMode({ wfInstId: '5', infoModId: '6', msgId: '7' })).toEqual({
      mode: 'msg',
      id: 7
    })
  })

  it('infoModId 次之', () => {
    expect(resolveInfoDetailMode({ wfInstId: '5', infoModId: '6' })).toEqual({ mode: 'mod', id: 6 })
  })

  it('wfInstId 兜底', () => {
    expect(resolveInfoDetailMode({ wfInstId: '5' })).toEqual({ mode: 'info', id: 5 })
  })

  it('三个参数均缺失或为 0 时返回 none', () => {
    expect(resolveInfoDetailMode({}).mode).toBe('none')
    expect(resolveInfoDetailMode({ wfInstId: 0, infoModId: '', msgId: null }).mode).toBe('none')
    expect(resolveInfoDetailMode({ wfInstId: 'abc' }).mode).toBe('none')
  })

  it('normalizeQueryId 归一化非法值', () => {
    expect(normalizeQueryId('12')).toBe(12)
    expect(normalizeQueryId(null)).toBe(0)
    expect(normalizeQueryId('x')).toBe(0)
  })
})

describe('T-0020 纯函数：重要程度与日期格式化', () => {
  it('重要程度文案映射', () => {
    expect(formatImportance(1)).toBe('正常')
    expect(formatImportance('2')).toBe('重要')
    expect(formatImportance(3)).toBe('紧急')
    expect(formatImportance(9)).toBe('')
    expect(formatImportance(undefined)).toBe('')
  })

  it('信息列表日期格式化为 yyyy-MM-dd', () => {
    expect(formatInfoDate('2026-01-02 09:30:00')).toBe('2026-01-02')
    expect(formatInfoDate(new Date(2026, 0, 3, 12, 0, 0))).toBe('2026-01-03')
    expect(formatInfoDate(1767225600000)).toBe('2026-01-01')
  })

  it('空值与非法值兜底', () => {
    expect(formatInfoDate('')).toBe('')
    expect(formatInfoDate(null)).toBe('')
    expect(formatInfoDate('非法日期')).toBe('非法日期')
  })

  it('toTimeStamp 空值返回空串', () => {
    expect(toTimeStamp('')).toBe('')
    expect(toTimeStamp(undefined)).toBe('')
    expect(toTimeStamp('2026-01-01 00:00:00')).toBe(new Date('2026/01/01 00:00:00').getTime())
  })
})

describe('T-0020 纯函数：列表标题与展示串', () => {
  const dictItems = [
    { keyValue: '1', valueName: '公司新闻' },
    { keyValue: '2', valueName: '通知公告' }
  ]

  it('标题按分类字典取值，未命中回退「信息列表」', () => {
    expect(formatBigCateTitle('1', dictItems)).toBe('公司新闻')
    expect(formatBigCateTitle('9', dictItems)).toBe('信息列表')
    expect(formatBigCateTitle('', dictItems)).toBe('信息列表')
  })

  it('已选部门、部门列表与接收人展示串', () => {
    expect(formatSelectedOrgs([{ orgName: '综合部' }, { orgName: '财务部' }])).toBe(
      '【综合部】【财务部】'
    )
    expect(formatOrgNames([{ orgName: '综合部' }, { orgName: '财务部' }])).toBe('综合部，财务部')
    expect(formatReceivesInfo([{ staffName: '张三' }, { staffName: '李四' }])).toBe('张三，李四')
    expect(formatOrgNames([])).toBe('')
  })
})

describe('T-0020 纯函数：信息修改载荷与必填校验（LI-087）', () => {
  const baseForm = {
    applyManName: '张三',
    applyDate: '2026-01-01 09:00:00',
    infoTitle: '关于春节安排的通知',
    showSelOrgs: '【综合部】',
    importance: '1',
    bigCate: '1',
    bigCateName: '公司新闻',
    infoDetail: '<p>正文</p>',
    fileInfos: [],
    orgs: [{ orgId: 10, orgName: '综合部' }],
    infoId: 100,
    wfInstId: 200,
    entId: 1,
    wfId: 300,
    wfTitle: '',
    nextStaffId: '',
    finishState: 1
  }

  it('wfTitle 以 infoTitle 回填（修复旧代码 this.defWfTitle 未定义）', () => {
    const payload = buildInfoUpdatePayload(baseForm, '')
    expect(payload.wfBaseMsg?.wfTitle).toBe('关于春节安排的通知')
  })

  it('标题为空时保留原 wfTitle', () => {
    const payload = buildInfoUpdatePayload({ ...baseForm, infoTitle: '' }, '原标题')
    expect(payload.wfBaseMsg?.wfTitle).toBe('原标题')
  })

  it('载荷结构与旧 getUploadData 完全一致', () => {
    const payload = buildInfoUpdatePayload(baseForm, '原标题')
    expect(Object.keys(payload).sort()).toEqual(['fileInfos', 'info', 'orgs', 'wfBaseMsg'])
    expect(Object.keys(payload.wfBaseMsg ?? {}).sort()).toEqual([
      'importance',
      'nextStaffId',
      'wfId',
      'wfInstId',
      'wfTitle'
    ])
    expect(Object.keys(payload.info ?? {}).sort()).toEqual([
      'bigCate',
      'entId',
      'finishState',
      'importance',
      'infoDetail',
      'infoId',
      'infoTitle',
      'wfInstId'
    ])
    expect(payload.orgs).toEqual([{ orgId: 10, orgName: '综合部' }])
  })

  it('标题为空时校验拦截', () => {
    const result = validateInfoUpdateForm({ ...baseForm, infoTitle: '  ' })
    expect(result.isOk).toBe(false)
    expect(result.message).toBe('信息标题不能为空')
  })

  it('信息类别为空时校验拦截', () => {
    const result = validateInfoUpdateForm({ ...baseForm, bigCate: '' })
    expect(result.isOk).toBe(false)
    expect(result.message).toBe('请选择信息类别')
  })

  it('查看部门为空时校验拦截', () => {
    const result = validateInfoUpdateForm({ ...baseForm, orgs: [] })
    expect(result.isOk).toBe(false)
    expect(result.message).toBe('请选择部门')
  })

  it('三项齐备时校验通过', () => {
    expect(validateInfoUpdateForm(baseForm).isOk).toBe(true)
  })
})

describe('T-0020 纯函数：发文字号校验与企业名称兜底（LI-088）', () => {
  it('部门缺失时校验拦截', () => {
    expect(validateOfficialWordForm({ orgId: '', word: '宏发' }).message).toBe('请选择部门')
  })

  it('代字缺失时校验拦截', () => {
    expect(validateOfficialWordForm({ orgId: 1, word: '' }).message).toBe('请填写代字')
  })

  it('两项齐备时校验通过', () => {
    expect(validateOfficialWordForm({ orgId: 1, word: '宏发' }).isOk).toBe(true)
  })

  it('orgId == 0 时展示企业名称兜底', () => {
    expect(resolveOfficialWordOrgName(0, '')).toBe('江西省宏发路桥建筑工程有限公司')
    expect(resolveOfficialWordOrgName(0, null)).toBe('江西省宏发路桥建筑工程有限公司')
  })

  it('orgId 为空串/null/undefined 时严禁误判为企业名（铁律④：Number("") === 0 陷阱）', () => {
    // 后端 Jackson2Object 全局把 null 序列化为 ""：无部门记录的空 orgId 不得走 Number() 比较
    expect(resolveOfficialWordOrgName('', '综合部')).toBe('综合部')
    expect(resolveOfficialWordOrgName(null, '综合部')).toBe('综合部')
    expect(resolveOfficialWordOrgName(undefined, '综合部')).toBe('综合部')
    // 部门名同样为空时回落空串，同样严禁误判为企业名
    expect(resolveOfficialWordOrgName('', '')).toBe('')
    expect(resolveOfficialWordOrgName(null, null)).toBe('')
    expect(resolveOfficialWordOrgName(undefined, undefined)).toBe('')
  })

  it('orgId 非 0 时展示后端返回名称', () => {
    expect(resolveOfficialWordOrgName(12, '综合部')).toBe('综合部')
  })

  it('载荷与查询参数组装', () => {
    expect(
      buildOfficialWordPayload({
        seqId: '',
        orgId: 12,
        orgName: '综合部',
        word: '宏发',
        serial: '5'
      })
    ).toEqual({ orgId: 12, word: '宏发', serial: '5', seqId: '' })
    expect(buildOfficialWordQuery({})).toEqual({ pageNo: 1, pageSize: 10 })
  })

  it('部门下拉选项取 subOrgs 的 fullName/orgId', () => {
    expect(
      buildOrgSelectOptions([
        { orgId: 1, fullName: '综合部' },
        { orgId: 2, fullName: '财务部' }
      ])
    ).toEqual([
      { value: 1, text: '综合部' },
      { value: 2, text: '财务部' }
    ])
  })

  it('模板保存门禁：名称/描述/正文齐备才可保存', () => {
    expect(canSaveInfoMod({ modName: 'a', modDesc: 'b', infoDetail: 'c' })).toBe(true)
    expect(canSaveInfoMod({ modName: 'a', modDesc: '', infoDetail: 'c' })).toBe(false)
    expect(canSaveInfoMod({ modName: '', modDesc: 'b', infoDetail: 'c' })).toBe(false)
    expect(canSaveInfoMod({ modName: 'a', modDesc: 'b', infoDetail: '' })).toBe(false)
  })
})

describe('T-0020 纯函数：消息查询参数构造', () => {
  it('buildCommMsgQuery 归一化起止日期为 YYYY-MM-DD', () => {
    const query = buildCommMsgQuery({
      msgTitle: '标题',
      msgState: '0',
      startTime: new Date(2026, 0, 2, 8, 0, 0),
      endTime: '2026-01-31'
    })
    expect(query.startTime).toBe('2026-01-02')
    expect(query.endTime).toBe('2026-01-31')
    expect(query.msgTitle).toBe('标题')
  })

  it('normalizeMsgDateValue 空值与空串兜底', () => {
    expect(normalizeMsgDateValue('')).toBe('')
    expect(normalizeMsgDateValue(null)).toBe('')
    expect(normalizeMsgDateValue('2026-01-01')).toBe('2026-01-01')
  })

  it('未读/已读参数映射', () => {
    expect(buildUnreadMsgParams(-1)).toBe('')
    expect(buildUnreadMsgParams(1)).toBe(1)
    expect(buildUnreadMsgParams(3)).toBe(3)
    expect(buildReadAllParams(-1)).toBe('')
    expect(buildReadAllParams(2)).toBe(2)
  })

  it('buildStaffQuery：isOnLine 为空时不传该参数（对齐旧 axios 对 null 的处理）', () => {
    const base = {
      pageSize: 200000,
      pageNo: 1,
      entId: '',
      orgId: '',
      loginName: '',
      state: 1,
      deleteMark: 0,
      valid: 1
    }
    expect(buildStaffQuery({ ...base, isOnLine: null })).toEqual(base)
    expect(buildStaffQuery({ ...base, isOnLine: '' })).toEqual(base)
    expect('isOnLine' in buildStaffQuery({ ...base, isOnLine: null })).toBe(false)
  })

  it('buildStaffQuery：isOnLine 为上线时透传，其余字段原样保留', () => {
    const query = buildStaffQuery({
      pageSize: 200000,
      pageNo: 1,
      entId: 1,
      orgId: 10,
      isOnLine: 1,
      loginName: 'zhang',
      state: 1,
      deleteMark: 0,
      valid: 1
    })
    expect(query).toEqual({
      pageSize: 200000,
      pageNo: 1,
      entId: 1,
      orgId: 10,
      isOnLine: 1,
      loginName: 'zhang',
      state: 1,
      deleteMark: 0,
      valid: 1
    })
  })

  it('未读列表按类型过滤', () => {
    const list = [
      { msgId: 1, msgType: 1 },
      { msgId: 2, msgType: 2 },
      { msgId: 3, msgType: 2 },
      { msgId: 4, msgType: 3 }
    ]
    expect(filterUnreadByType(list, 2).length).toBe(2)
    expect(filterUnreadByType(list, 3).length).toBe(1)
    expect(filterUnreadByType(null, 1)).toEqual([])
  })

  it('msgType 为空串/undefined/缺失的项不计入任何分类（铁律④：Number("") === 0 陷阱）', () => {
    const list: Array<{ msgId: number; msgType?: number | string }> = [
      { msgId: 1, msgType: 1 },
      { msgId: 2, msgType: '' },
      { msgId: 3, msgType: undefined },
      { msgId: 4 }
    ]
    // 空串严禁被 Number("") === 0 误判为「寻呼消息（0 号类型）」
    expect(filterUnreadByType(list, 0)).toEqual([])
    expect(filterUnreadByType(list, 1)).toEqual([{ msgId: 1, msgType: 1 }])
  })
})

describe('T-0020 纯函数：寻呼接收人全选与 staffIds（LI-088）', () => {
  const pageList = [
    { staffId: 1, staffName: '张三' },
    { staffId: 2, staffName: '李四' },
    { staffId: 3, staffName: '王五' }
  ]

  it('extractStaffIds 按 staffId 提取', () => {
    expect(extractStaffIds(pageList)).toEqual([1, 2, 3])
    expect(extractStaffIds([{ staffId: 1 }, {}])).toEqual([1])
    expect(extractStaffIds(null)).toEqual([])
  })

  it('全选：按 staffId 去重合并，不重复追加', () => {
    const first = mergeReceivers([{ staffId: 1, staffName: '张三' }], pageList, true)
    expect(first.map((item) => item.staffId)).toEqual([1, 2, 3])
    const second = mergeReceivers(first, pageList, true)
    expect(second.length).toBe(3)
  })

  it('取消全选：仅移除当前列表成员，保留其他接收人', () => {
    const current = [
      { staffId: 1, staffName: '张三' },
      { staffId: 2, staffName: '李四' },
      { staffId: 9, staffName: '赵六' }
    ]
    const next = mergeReceivers(current, pageList.slice(0, 2), false)
    expect(next.map((item) => item.staffId)).toEqual([9])
  })

  it('全选状态判定：列表为空或未全覆盖时为 false', () => {
    expect(isAllReceiversSelected(pageList, pageList)).toBe(true)
    expect(isAllReceiversSelected(pageList.slice(0, 2), pageList)).toBe(false)
    expect(isAllReceiversSelected(pageList, [])).toBe(false)
    expect(isAllReceiversSelected([], pageList)).toBe(false)
  })

  it('buildSendMsgPayload 输出 staffIds 且不含拼写错误的 stffIds', () => {
    const payload = buildSendMsgPayload({
      msgTitle: '主题',
      msgDetail: '内容',
      type: '1',
      attachs: [{ fileId: 5, fileName: '附件.pdf' }],
      receives: pageList
    })
    expect(payload.staffIds).toEqual([1, 2, 3])
    expect('stffIds' in payload).toBe(false)
    expect(Object.keys(payload).sort()).toEqual([
      'attachs',
      'msgDetail',
      'msgTitle',
      'receives',
      'staffIds',
      'type'
    ])
  })

  it('canSendMsg 四要素齐备才可发送', () => {
    expect(
      canSendMsg({ msgTitle: 'a', msgDetail: 'b', type: '1', receives: [{ staffId: 1 }] })
    ).toBe(true)
    expect(
      canSendMsg({ msgTitle: '', msgDetail: 'b', type: '1', receives: [{ staffId: 1 }] })
    ).toBe(false)
    expect(
      canSendMsg({ msgTitle: 'a', msgDetail: 'b', type: '', receives: [{ staffId: 1 }] })
    ).toBe(false)
    expect(canSendMsg({ msgTitle: 'a', msgDetail: 'b', type: '1', receives: [] })).toBe(false)
  })
})

describe('T-0020 纯函数：流程消息跳转地址拼接', () => {
  it('baseUrl 无查询串时用 ? 续接', () => {
    expect(
      buildFlowMsgJumpUrl({
        baseUrl: '/flow/holiday',
        wfInstId: 1,
        procInstId: 2,
        tacheCode: 'wfApply',
        taskId: 3,
        isH: '',
        userId: 4
      })
    ).toBe('/flow/holiday?wfInstId=1&procInstId=2&tacheCode=wfApply&taskId=3&isH=&userId=4')
  })

  it('baseUrl 已含查询串时用 & 续接', () => {
    expect(buildFlowMsgJumpUrl({ baseUrl: '/flow/holiday?x=1', wfInstId: 1 })).toBe(
      '/flow/holiday?x=1&wfInstId=1&procInstId=&tacheCode=&taskId=&isH=&userId='
    )
  })

  it('缺省字段补空串，baseUrl 为空返回 null', () => {
    expect(buildFlowMsgJumpUrl({ wfInstId: 1 })).toBeNull()
    expect(buildFlowMsgJumpUrl(null)).toBeNull()
  })

  it('buildFlowMsgJumpLocation 拆分为 { path, query } 并保留 baseUrl 自带查询参数（W3-01 P0-1）', async () => {
    const location = buildFlowMsgJumpLocation({
      baseUrl: '/flow/news?bigCate=1',
      wfInstId: 901,
      procInstId: 12,
      tacheCode: 'wfApply',
      taskId: 34,
      isH: 1,
      userId: 0
    })
    expect(location).toEqual({
      path: '/flow/news',
      query: {
        bigCate: '1',
        wfInstId: '901',
        procInstId: '12',
        tacheCode: 'wfApply',
        taskId: '34',
        isH: '1',
        userId: '0'
      }
    })

    // 使用真实 Vue Router 4 实例验证：push({ path, query }) 后全部查询参数完整落入 route.query，不退化为空白新建页
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/flow/news', component: { template: '<div />' } }
      ]
    })
    await router.push('/')
    await router.push(location!)
    expect(router.currentRoute.value.path).toBe('/flow/news')
    expect(router.currentRoute.value.query).toEqual({
      bigCate: '1',
      wfInstId: '901',
      procInstId: '12',
      tacheCode: 'wfApply',
      taskId: '34',
      isH: '1',
      userId: '0'
    })
  })

  it('buildFlowMsgJumpLocation 在 baseUrl 缺失或为空时返回 null', () => {
    expect(buildFlowMsgJumpLocation({ wfInstId: 1 })).toBeNull()
    expect(buildFlowMsgJumpLocation({ baseUrl: '   ', wfInstId: 1 })).toBeNull()
    expect(buildFlowMsgJumpLocation(null)).toBeNull()
  })
})

describe('T-0020 纯函数：Quill 双向适配层（D6.1 / LI-034）', () => {
  it('加载方向：ql-align-* 转为内联 text-align', () => {
    const result = quillHtmlToWangEditorHtml('<p class="ql-align-center">居中</p>')
    expect(result).toContain('text-align: center')
    expect(result).toContain('ql-align-center')
  })

  it('加载方向：ql-indent-N 转为内联 padding-left', () => {
    const result = quillHtmlToWangEditorHtml('<p class="ql-indent-2">缩进</p>')
    expect(result).toContain('padding-left: 6em')
  })

  it('加载方向：ql-size-* 与 ql-font-* 转为内联样式', () => {
    expect(quillHtmlToWangEditorHtml('<span class="ql-size-large">大</span>')).toContain(
      'font-size: 1.5em'
    )
    expect(quillHtmlToWangEditorHtml('<span class="ql-font-monospace">等宽</span>')).toContain(
      'font-family: Monaco, Courier New, monospace'
    )
  })

  it('加载方向：保留既有内联颜色样式与其他属性', () => {
    const html = '<span style="color:#e60000;" class="ql-align-center">红字</span>'
    const result = quillHtmlToWangEditorHtml(html)
    expect(result).toContain('color: #e60000')
    expect(result).toContain('text-align: center')
  })

  it('保存方向：内联 text-align 回写 ql-align-*', () => {
    const result = wangEditorToQuillHtml('<p style="text-align: center;">居中</p>')
    expect(result).toContain('ql-align-center')
  })

  it('保存方向：内联 padding-left 回写 ql-indent-N', () => {
    expect(wangEditorToQuillHtml('<p style="padding-left: 9em;">缩进</p>')).toContain('ql-indent-3')
    expect(wangEditorToQuillHtml('<p style="padding-left: 10em;">非整数级</p>')).not.toContain(
      'ql-indent'
    )
  })

  it('保存方向：字号与字体回写 ql-size-* / ql-font-*', () => {
    expect(wangEditorToQuillHtml('<span style="font-size: 2.5em;">特大</span>')).toContain(
      'ql-size-huge'
    )
    expect(
      wangEditorToQuillHtml('<span style="font-family: Georgia, serif;">衬线</span>')
    ).toContain('ql-font-serif')
  })

  it('保存方向：清理 wangEditor 内部属性 data-href=""', () => {
    const result = wangEditorToQuillHtml('<a href="/x" data-href="">链接</a>')
    expect(result).not.toContain('data-href')
    expect(result).toContain('href="/x"')
  })

  it('往返转换保持格式标记不丢失', () => {
    const original =
      '<h2 class="ql-align-center">标题</h2><p class="ql-indent-1 ql-size-large">正文</p>'
    const roundTrip = wangEditorToQuillHtml(quillHtmlToWangEditorHtml(original))
    expect(roundTrip).toContain('ql-align-center')
    expect(roundTrip).toContain('ql-indent-1')
    expect(roundTrip).toContain('ql-size-large')
  })

  it('普通 HTML 不受影响', () => {
    const html = '<p>普通段落</p><img src="/a.png" alt="图">'
    expect(quillHtmlToWangEditorHtml(html)).toBe(html)
    expect(wangEditorToQuillHtml(html)).toBe(html)
  })
})
