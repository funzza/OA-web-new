import { describe, it, expect, beforeEach } from 'vitest'
import { createApp, h } from 'vue'
import {
  DIAGNOSTIC_ERROR_BUFFER_CAPACITY,
  FEEDBACK_BUG_TAGS,
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_PREFIX_BUG,
  FEEDBACK_PREFIX_SUGGESTION,
  REDACTED_TEXT,
  buildFeedbackPayload,
  clearDiagnosticErrors,
  formatFlowContextSummary,
  getRecentDiagnosticErrors,
  installGlobalErrorCapture,
  isFeedbackEndpoint,
  parseUserAgentBrief,
  recordDiagnosticError,
  sanitizeDiagnosticText,
  stripUrlQuery,
  truncateUtf16Safe
} from '@/core/feedback'

describe('反馈核心：脱敏、环形缓存、1800字裁剪与全局异常捕获 (feedback-core.spec.ts)', () => {
  beforeEach(() => {
    clearDiagnosticErrors()
  })

  describe('脱敏与路径清洗 (sanitizer)', () => {
    it('对 JSON / query / key=value / header 各类敏感键名统一替换为 [已脱敏]', () => {
      const jsonText =
        '{"password":"MyPwd123","pwd":"456","token":"tok_abc","secret":"sec_99","openId":"oX9_123","sessionKey":"sk_888","access_token":"at_11","refresh_token":"rt_22"}'
      const sanitizedJson = sanitizeDiagnosticText(jsonText)
      expect(sanitizedJson).not.toContain('MyPwd123')
      expect(sanitizedJson).not.toContain('456')
      expect(sanitizedJson).not.toContain('tok_abc')
      expect(sanitizedJson).not.toContain('sec_99')
      expect(sanitizedJson).not.toContain('oX9_123')
      expect(sanitizedJson).not.toContain('sk_888')
      expect(sanitizedJson).not.toContain('at_11')
      expect(sanitizedJson).not.toContain('rt_22')
      expect(sanitizedJson.split(REDACTED_TEXT).length - 1).toBe(8)

      const queryText =
        'GET /oa/auth/login?pwd=abc123&token=t999&openId=o777&sessionKey=s666&access_token=a1&refresh_token=r2'
      const sanitizedQuery = sanitizeDiagnosticText(queryText)
      expect(sanitizedQuery).not.toContain('abc123')
      expect(sanitizedQuery).not.toContain('t999')
      expect(sanitizedQuery).not.toContain('o777')
      expect(sanitizedQuery).not.toContain('s666')
      expect(sanitizedQuery).toContain(`pwd=${REDACTED_TEXT}`)
      expect(sanitizedQuery).toContain(`token=${REDACTED_TEXT}`)

      const headerText = 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload12345.sig123456789'
      const sanitizedHeader = sanitizeDiagnosticText(headerText)
      expect(sanitizedHeader).toBe(`Authorization: ${REDACTED_TEXT}`)

      // 兼容旧 OA 认证头（Authorization: token xxx）与 Basic/Digest 等方案
      const oaTokenHeader = sanitizeDiagnosticText('Authorization: token my_real_token_123')
      expect(oaTokenHeader).toBe(`Authorization: ${REDACTED_TEXT}`)
      expect(oaTokenHeader).not.toContain('my_real_token_123')

      const basicHeader = sanitizeDiagnosticText('Authorization: Basic dXNlcjpwYXNz')
      expect(basicHeader).toBe(`Authorization: ${REDACTED_TEXT}`)
      expect(basicHeader).not.toContain('dXNlcjpwYXNz')

      // 复合驼峰与连字符敏感键名（不误伤普通业务字段 userName）
      const compoundJson =
        '{"userPassword": "MySecret123", "x-auth-token": "hdr_tok_99", "wxOpenId": "oX_11", "userSessionKey": "sk_22", "userName": "张三"}'
      const sanitizedCompound = sanitizeDiagnosticText(compoundJson)
      expect(sanitizedCompound).not.toContain('MySecret123')
      expect(sanitizedCompound).not.toContain('hdr_tok_99')
      expect(sanitizedCompound).not.toContain('oX_11')
      expect(sanitizedCompound).not.toContain('sk_22')
      expect(sanitizedCompound).toContain('"userName": "张三"')

      const compoundHeaderAndQuery = sanitizeDiagnosticText(
        'x-auth-token: hdr_tok_99; GET /api/x?userPassword=abc&x-auth-token=def'
      )
      expect(compoundHeaderAndQuery).not.toContain('hdr_tok_99')
      expect(compoundHeaderAndQuery).not.toContain('abc')
      expect(compoundHeaderAndQuery).not.toContain('def')

      // UTF-16 安全截断：maxLength 落在代理对中间时不切出孤立高代理码元
      expect(sanitizeDiagnosticText('abc😀def', 4)).toBe('abc')

      // 幂等验证：二次脱敏不破坏 [已脱敏] 标记
      expect(sanitizeDiagnosticText(sanitizedHeader)).toBe(sanitizedHeader)
      expect(sanitizeDiagnosticText(oaTokenHeader)).toBe(oaTokenHeader)
      expect(sanitizeDiagnosticText(sanitizedCompound)).toBe(sanitizedCompound)
      expect(sanitizeDiagnosticText(sanitizedJson)).toBe(sanitizedJson)
      expect(sanitizeDiagnosticText(sanitizedQuery)).toBe(sanitizedQuery)
    })

    it('对任意 32+ 位十六进制串统一脱敏，且不误伤 18~19 位雪花 ID', () => {
      const md5 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'
      const sha1 = '0123456789abcdef0123456789abcdef01234567'
      const snowflakeId = '1849302948573829123'
      const raw = `wfInstId=${snowflakeId}, hash=${md5}, digest=${sha1}`

      const sanitized = sanitizeDiagnosticText(raw)
      expect(sanitized).toContain(`wfInstId=${snowflakeId}`)
      expect(sanitized).not.toContain(md5)
      expect(sanitized).not.toContain(sha1)
      expect(sanitized).toContain(`hash=${REDACTED_TEXT}`)
      expect(sanitized).toContain(`digest=${REDACTED_TEXT}`)
    })

    it('stripUrlQuery 剥离 query 与 hash，仅保留脱敏 pathname', () => {
      expect(stripUrlQuery('/oa/busi/leave/info?token=secret123&id=5#top')).toBe(
        '/oa/busi/leave/info'
      )
      expect(stripUrlQuery('https://oa.example.com/next/flow/detail?pwd=123')).toBe(
        '/next/flow/detail'
      )
      expect(stripUrlQuery('/file/a1b2c3d4e5f60718293a4b5c6d7e8f90/download?token=abc')).toBe(
        `/file/${REDACTED_TEXT}/download`
      )
    })
  })

  describe('纯内存环形缓存 (errorBuffer)', () => {
    it('固定容量 5 条，超出后按 FIFO 覆盖最旧记录', () => {
      for (let i = 1; i <= 7; i++) {
        recordDiagnosticError({
          source: 'http',
          method: 'post',
          pathname: `/api/test/${i}?token=secret_${i}`,
          statusCode: 500,
          message: `错误消息-${i}`
        })
      }

      const list = getRecentDiagnosticErrors()
      expect(list.length).toBe(DIAGNOSTIC_ERROR_BUFFER_CAPACITY)
      expect(list.map((item) => item.message)).toEqual([
        '错误消息-3',
        '错误消息-4',
        '错误消息-5',
        '错误消息-6',
        '错误消息-7'
      ])
      expect(list[0].method).toBe('POST')
      expect(list[0].pathname).toBe('/api/test/3')
    })

    it('自动跳过 /msg/feedBack 接口自身，避免递归记录', () => {
      expect(isFeedbackEndpoint('/msg/feedBack')).toBe(true)
      expect(isFeedbackEndpoint('/oa/msg/feedBack?debug=1')).toBe(true)
      expect(isFeedbackEndpoint('/msg/listUnreadMsg')).toBe(false)

      const skipped = recordDiagnosticError({
        source: 'http',
        method: 'POST',
        pathname: '/msg/feedBack',
        statusCode: 500,
        message: '提交反馈失败'
      })
      expect(skipped).toBeNull()
      expect(getRecentDiagnosticErrors().length).toBe(0)
    })

    it('getRecentDiagnosticErrors 返回浅拷贝，防止外部修改污染缓存', () => {
      recordDiagnosticError({
        source: 'window',
        message: '原始异常'
      })
      const snapshot = getRecentDiagnosticErrors()
      snapshot[0].message = '被篡改'
      snapshot.push({
        source: 'window',
        timestamp: '2026-11-22 10:00:00',
        message: '注入异常'
      })

      const fresh = getRecentDiagnosticErrors()
      expect(fresh.length).toBe(1)
      expect(fresh[0].message).toBe('原始异常')
    })
  })

  describe('载荷构造与 1800 字符硬限裁剪器 (payloadBuilder)', () => {
    it('问题报错与优化建议前缀严格匹配规范，且标签数在 4~6 枚', () => {
      expect(FEEDBACK_BUG_TAGS.length).toBeGreaterThanOrEqual(4)
      expect(FEEDBACK_BUG_TAGS.length).toBeLessThanOrEqual(6)

      const bugPayload = buildFeedbackPayload({
        mode: 'bug',
        tags: ['页面报错/白屏', '提交/审批失败'],
        content: '',
        includeDiagnostics: true,
        environment: {
          routePath: '/flow/holiday',
          isGrayNext: true,
          viewport: '1440x900',
          userAgentBrief: 'Chrome 130 / Windows',
          flowContext: {
            flowTitle: '请假申请单',
            wfId: 12,
            wfInstId: '1849302948573829123',
            procInstId: '',
            taskId: null
          },
          recentErrors: []
        }
      })

      expect(bugPayload.startsWith(FEEDBACK_PREFIX_BUG)).toBe(true)
      expect(bugPayload).toContain('快捷标签: 页面报错/白屏、提交/审批失败')
      expect(bugPayload).toContain('灰度路径: 是 (/next/)')
      expect(bugPayload).toContain('流程=请假申请单, wfId=12, wfInstId=1849302948573829123')
      expect(bugPayload).not.toContain('procInstId=')
      expect(bugPayload).not.toContain('taskId=')

      const suggestionPayload = buildFeedbackPayload({
        mode: 'suggestion',
        tags: ['页面报错/白屏'],
        content: '希望审批按钮在窄屏时也能固定可见',
        includeDiagnostics: false,
        environment: {
          routePath: '/index/mfindex',
          isGrayNext: false,
          viewport: '1280x720',
          userAgentBrief: 'Edge 128 / Windows',
          recentErrors: [
            {
              source: 'http',
              timestamp: '2026-11-22 10:00:00',
              message: '不应附带'
            }
          ]
        }
      })

      expect(suggestionPayload.startsWith(FEEDBACK_PREFIX_SUGGESTION)).toBe(true)
      expect(suggestionPayload).toContain('建议内容: 希望审批按钮在窄屏时也能固定可见')
      expect(suggestionPayload).not.toContain('快捷标签')
      expect(suggestionPayload).not.toContain('现场诊断上下文')
      expect(suggestionPayload).not.toContain('不应附带')
    })

    it('超长诊断信息触发裁剪：严格 <= 1800 字符，完整保留前缀、标签与用户正文', () => {
      const userText = '点击提交按钮后一直转圈，表单数据没有保存成功。'.repeat(12)
      const hugeErrors = Array.from({ length: 5 }, (_, idx) => ({
        source: 'http' as const,
        timestamp: '2026-11-22 10:00:00',
        method: 'POST',
        pathname: `/oa/busi/very/long/endpoint/path/${idx}`,
        statusCode: 500,
        bizCode: 500,
        message: `后端异常堆栈摘要_${idx}_` + '异常明细内容'.repeat(60)
      }))

      const result = buildFeedbackPayload({
        mode: 'bug',
        tags: ['提交/审批失败', '按钮点不动/无响应'],
        content: userText,
        includeDiagnostics: true,
        environment: {
          routePath: '/flow/reimburse/edit',
          isGrayNext: false,
          viewport: '1920x1080',
          userAgentBrief: 'Chrome 130 / Windows',
          recentErrors: hugeErrors
        }
      })

      expect(result.length).toBeLessThanOrEqual(FEEDBACK_MAX_LENGTH)
      expect(result.startsWith(FEEDBACK_PREFIX_BUG)).toBe(true)
      expect(result).toContain('快捷标签: 提交/审批失败、按钮点不动/无响应')
      expect(result).toContain(userText)
      expect(result).toContain('...(诊断信息已截断)')
    })

    it('truncateUtf16Safe 在 UTF-16 代理对边界截断时不产生孤立高代理码元', () => {
      // '😀' 由两个 UTF-16 码元组成（length === 2）
      const str = 'abc😀def'
      const clipped = truncateUtf16Safe(str, 4)
      expect(clipped).toBe('abc')
      expect(clipped.length).toBeLessThanOrEqual(4)
    })

    it('formatFlowContextSummary 防御后端空串 "" 与 null，parseUserAgentBrief 正常提取摘要', () => {
      expect(
        formatFlowContextSummary({
          flowTitle: '',
          wfId: '',
          wfInstId: null,
          procInstId: undefined,
          taskId: 9001
        })
      ).toBe('taskId=9001')

      expect(
        parseUserAgentBrief(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
        )
      ).toBe('Edge 130.0 / Windows')
    })
  })

  describe('全局异常捕获钩子 (globalErrorHooks)', () => {
    it('捕获 Vue errorHandler、window error 与 unhandledrejection 并脱敏写入缓存，且链式保留原 handler', () => {
      const app = createApp({ render: () => h('div') })
      const prevCalls: string[] = []
      const originalHandler = (err: unknown, _instance: unknown, info: string) => {
        prevCalls.push(`${info}:${err instanceof Error ? err.message : String(err)}`)
      }
      app.config.errorHandler = originalHandler

      const cleanup = installGlobalErrorCapture(app)

      try {
        // 1. 触发 Vue errorHandler（应同时写入缓存并调用原有 handler）
        app.config.errorHandler?.(
          new Error('渲染出错 token=vue_secret_123'),
          null,
          'render function'
        )
        expect(prevCalls).toEqual(['render function:渲染出错 token=vue_secret_123'])

        // 2. 触发 window error 事件
        window.dispatchEvent(
          new ErrorEvent('error', {
            message: 'Script error pwd=win_secret_456'
          })
        )

        // 3. 触发 unhandledrejection 事件（jsdom 中使用 Event 模拟）
        const rejEvent = new Event('unhandledrejection') as PromiseRejectionEvent
        Object.defineProperty(rejEvent, 'reason', {
          value: new Error('Promise rejected openId=oid_secret_789')
        })
        window.dispatchEvent(rejEvent)

        const records = getRecentDiagnosticErrors()
        expect(records.length).toBe(3)
        expect(records[0].source).toBe('vue')
        expect(records[0].message).toContain(`token=${REDACTED_TEXT}`)
        expect(records[0].message).not.toContain('vue_secret_123')

        expect(records[1].source).toBe('window')
        expect(records[1].message).toContain(`pwd=${REDACTED_TEXT}`)
        expect(records[1].message).not.toContain('win_secret_456')

        expect(records[2].source).toBe('promise')
        expect(records[2].message).toContain(`openId=${REDACTED_TEXT}`)
        expect(records[2].message).not.toContain('oid_secret_789')
      } finally {
        cleanup()
      }

      // 卸载后恢复原有 Vue errorHandler
      expect(app.config.errorHandler).toBe(originalHandler)
    })

    it('window 监听按引用计数卸载：重复安装后卸载第二个不误拆第一个，全部卸载后停止捕获', () => {
      const cleanup1 = installGlobalErrorCapture()
      const cleanup2 = installGlobalErrorCapture()

      // 卸载第二个（且重复调用幂等）后，第一个监听仍正常工作
      cleanup2()
      cleanup2()

      window.dispatchEvent(new ErrorEvent('error', { message: '首次仍在监听' }))
      expect(getRecentDiagnosticErrors().length).toBe(1)
      expect(getRecentDiagnosticErrors()[0].message).toBe('首次仍在监听')

      // 卸载第一个后引用计数归零，停止监听
      cleanup1()
      clearDiagnosticErrors()
      window.dispatchEvent(new ErrorEvent('error', { message: '卸载后不应记录' }))
      expect(getRecentDiagnosticErrors().length).toBe(0)
    })
  })
})
