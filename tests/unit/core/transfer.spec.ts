import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  downloadBlob,
  downloadAndSaveBlob,
  httpClient,
  parseContentDispositionFilename,
  uploadFiles,
  BusinessError
} from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'

describe('文件上传与 Blob 下载导出验证 (transfer.spec.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('parseContentDispositionFilename 文件名解析', () => {
    it('标准 ASCII 文件名解析', () => {
      expect(parseContentDispositionFilename('attachment; filename="report-2026.xlsx"')).toBe(
        'report-2026.xlsx'
      )
      expect(parseContentDispositionFilename('attachment; filename=simple.csv')).toBe('simple.csv')
    })

    it("RFC 5987 / 6266 标准 UTF-8 编码解析 (filename*=UTF-8''...)", () => {
      const header = "attachment; filename*=UTF-8''%E5%AE%A1%E6%89%B9%E6%B5%81%E7%A8%8B.xlsx"
      expect(parseContentDispositionFilename(header)).toBe('审批流程.xlsx')

      const headerLower = "attachment; filename*=utf-8''%E9%A1%B9%E7%9B%AE%E5%8F%B0%E8%B4%A6.pdf"
      expect(parseContentDispositionFilename(headerLower)).toBe('项目台账.pdf')
    })

    it('老 POI 经 iso8859-1 传输的 GBK/GB2312 字节解析（LI-004 兼容）', () => {
      // 模拟后端 ExcelExportHelper.java:1255 new String(fileName.getBytes("gb2312"), "iso8859-1")
      const chineseText = '员工花名册.xls'
      // "员工花名册.xls" 对应的标准 GBK 字节序列
      const gbkBytes = [
        0xd4, 0xb1, 0xb9, 0xa4, 0xbb, 0xa8, 0xc3, 0xfb, 0xb2, 0xe1, 0x2e, 0x78, 0x6c, 0x73
      ]
      const latin1HeaderValue = gbkBytes.map((b) => String.fromCharCode(b)).join('')

      const disposition = `attachment; filename="${latin1HeaderValue}"`
      const parsed = parseContentDispositionFilename(disposition)
      expect(parsed).toBe(chineseText)
    })

    it('空值或无法提取时回退至默认名称', () => {
      expect(parseContentDispositionFilename(null, 'default.xlsx')).toBe('default.xlsx')
      expect(parseContentDispositionFilename('', 'fallback.bin')).toBe('fallback.bin')
      expect(parseContentDispositionFilename('attachment; invalid')).toBe('download')
    })
  })

  describe('uploadFiles 多文件上传', () => {
    it('必须使用固定字段名 file 提交 FormData，支持多文件与额外字段', async () => {
      let capturedFormData: FormData | undefined
      let progressReported = false

      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capturedFormData = config.data as FormData
        if (config.onUploadProgress) {
          config.onUploadProgress({
            loaded: 50,
            total: 100,
            bytes: 50,
            lengthComputable: true
          } as unknown as import('axios').AxiosProgressEvent)
        }
        return {
          data: { code: 0, msg: 'ok', data: { fileId: 'f-1001' } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const file1 = new File(['content-1'], 'f1.txt', { type: 'text/plain' })
      const file2 = new File(['content-2'], 'f2.txt', { type: 'text/plain' })

      const res = await uploadFiles<{ fileId: string }>(
        '/sys/file/upload',
        [file1, file2],
        { category: 'notice' },
        (percent) => {
          if (percent === 50) progressReported = true
        }
      )

      expect(res).toEqual({ fileId: 'f-1001' })
      expect(capturedFormData).toBeDefined()
      // 验证字段名为 'file'（对应后端 handleFileUpload: getFiles("file")）
      const files = capturedFormData!.getAll('file')
      expect(files.length).toBe(2)
      expect((files[0] as File).name).toBe('f1.txt')
      expect((files[1] as File).name).toBe('f2.txt')
      expect(capturedFormData!.get('category')).toBe('notice')
      expect(progressReported).toBe(true)
    })
  })

  describe('downloadBlob 文件流下载', () => {
    it('正常 Blob 响应：正确解析文件内容与文件名', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: new Blob(['sample-excel-binary']),
          status: 200,
          statusText: 'OK',
          headers: {
            'content-disposition': "attachment; filename*=UTF-8''%E5%AF%BC%E5%87%BA.xlsx",
            'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          },
          config
        } as AxiosResponse
      }

      const result = await downloadBlob('/export/excel')
      expect(result.filename).toBe('导出.xlsx')
      expect(result.blob.size).toBeGreaterThan(0)
    })

    it('识别 application/json 错误 Blob 并按 BusinessError 抛出异常', async () => {
      const errorJson = {
        code: 500,
        message: '数据量超过单次导出上限（5000条），请增加筛选条件'
      }

      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: new Blob([JSON.stringify(errorJson)], { type: 'application/json' }),
          status: 200,
          statusText: 'OK',
          headers: {
            'content-type': 'application/json;charset=UTF-8'
          },
          config
        } as AxiosResponse
      }

      try {
        await downloadBlob('/export/large-excel')
        expect.unreachable('应当抛出 BusinessError')
      } catch (err) {
        expect(err).toBeInstanceOf(BusinessError)
        const bErr = err as BusinessError
        expect(bErr.code).toBe(500)
        expect(bErr.message).toBe('数据量超过单次导出上限（5000条），请增加筛选条件')
      }
    })

    it('支持 POST 方法与 JSON 请求体导出（兼容旧 util.js:488 postDownload）', async () => {
      let capturedConfig: InternalAxiosRequestConfig | undefined

      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capturedConfig = config
        return {
          data: new Blob(['contract-binary']),
          status: 200,
          statusText: 'OK',
          headers: {
            'content-disposition':
              "attachment; filename*=UTF-8''%E5%8B%A4%E5%8A%A1%E5%90%88%E5%90%8C.pdf",
            'content-type': 'application/pdf'
          },
          config
        } as AxiosResponse
      }

      const postData = { contractId: 1001, scope: 'all' }
      const result = await downloadBlob('/contract/export', undefined, 'default.pdf', {
        method: 'POST',
        data: postData
      })

      expect(capturedConfig).toBeDefined()
      expect(capturedConfig!.method?.toUpperCase()).toBe('POST')
      const parsedData =
        typeof capturedConfig!.data === 'string'
          ? JSON.parse(capturedConfig!.data)
          : capturedConfig!.data
      expect(parsedData).toEqual(postData)
      expect(result.filename).toBe('勤务合同.pdf')
      expect(result.blob.size).toBeGreaterThan(0)
    })

    it('downloadAndSaveBlob 成功下载并触发浏览器另存为 saveBlobAsFile', async () => {
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/mock-uuid')
      const revokeObjectURLMock = vi.fn()
      window.URL.createObjectURL = createObjectURLMock
      window.URL.revokeObjectURL = revokeObjectURLMock

      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: new Blob(['auto-save-content']),
          status: 200,
          statusText: 'OK',
          headers: {
            'content-disposition': 'attachment; filename="autosave.txt"',
            'content-type': 'text/plain'
          },
          config
        } as AxiosResponse
      }

      const result = await downloadAndSaveBlob('/file/download-save')
      expect(result.filename).toBe('autosave.txt')
      expect(createObjectURLMock).toHaveBeenCalledTimes(1)
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/mock-uuid')
    })
  })
})
