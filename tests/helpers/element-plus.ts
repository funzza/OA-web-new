/**
 * Element Plus 全局反馈服务与高频表单/表格/树/上传组件实例强类型测试桩工厂
 */

import { vi, type MockInstance } from 'vitest'
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type MessageBoxData,
  type MessageHandler,
  type TableInstance,
  type TreeInstance,
  type UploadFile,
  type UploadRawFile,
  type UploadStatus
} from 'element-plus'

export interface ElMessageSpies {
  success: MockInstance<(...args: unknown[]) => MessageHandler>
  warning: MockInstance<(...args: unknown[]) => MessageHandler>
  error: MockInstance<(...args: unknown[]) => MessageHandler>
  info: MockInstance<(...args: unknown[]) => MessageHandler>
}

function createMessageHandlerStub(): MessageHandler {
  return {
    close: vi.fn()
  }
}

function createConfirmMessageBoxData(): MessageBoxData {
  return Object.assign('confirm' as const, {
    value: '',
    action: 'confirm' as const
  })
}

/** 统一拦截 ElMessage 四通道并返回标准 MessageHandler（{ close: vi.fn() }） */
export function mockElMessage(): ElMessageSpies {
  return {
    success: vi.spyOn(ElMessage, 'success').mockImplementation(() => createMessageHandlerStub()),
    warning: vi.spyOn(ElMessage, 'warning').mockImplementation(() => createMessageHandlerStub()),
    error: vi.spyOn(ElMessage, 'error').mockImplementation(() => createMessageHandlerStub()),
    info: vi.spyOn(ElMessage, 'info').mockImplementation(() => createMessageHandlerStub())
  }
}

/**
 * 统一拦截 ElMessageBox.confirm：
 * - mode='confirm'（默认）时 resolve 合法 MessageBoxData
 * - mode='cancel' 时以 'cancel' reject（覆盖用户取消分支）
 */
export function mockElMessageBoxConfirm(
  mode: 'confirm' | 'cancel' = 'confirm'
): MockInstance<(...args: unknown[]) => Promise<MessageBoxData>> {
  return vi.spyOn(ElMessageBox, 'confirm').mockImplementation(() => {
    if (mode === 'cancel') {
      return Promise.reject('cancel')
    }
    return Promise.resolve(createConfirmMessageBoxData())
  })
}

/** 统一拦截 ElMessageBox.alert 并 resolve 合法 MessageBoxData */
export function mockElMessageBoxAlert(): MockInstance<
  (...args: unknown[]) => Promise<MessageBoxData>
> {
  return vi
    .spyOn(ElMessageBox, 'alert')
    .mockImplementation(() => Promise.resolve(createConfirmMessageBoxData()))
}

/** 构造强类型 FormInstance 桩（默认 validate resolve true，支持自定义 valid 与方法覆盖） */
export function createFormInstanceStub(options?: {
  valid?: boolean
  overrides?: Partial<
    Pick<
      FormInstance,
      'validate' | 'validateField' | 'resetFields' | 'clearValidate' | 'scrollToField'
    >
  >
}): Pick<
  FormInstance,
  'validate' | 'validateField' | 'resetFields' | 'clearValidate' | 'scrollToField'
> {
  const isValid = options?.valid ?? true
  return {
    validate: vi.fn(async (callback) => {
      await callback?.(isValid)
      if (!isValid && !callback) {
        return Promise.reject(false)
      }
      return isValid
    }),
    validateField: vi.fn(async (_props, callback) => {
      await callback?.(isValid)
      return isValid
    }),
    resetFields: vi.fn(),
    clearValidate: vi.fn(),
    scrollToField: vi.fn(),
    ...options?.overrides
  }
}

/** 构造强类型 TableInstance 桩（覆盖多选 clearSelection / toggleRowSelection / getSelectionRows） */
export function createTableInstanceStub<TRow extends object = object>(
  selectedRows: TRow[] = []
): Pick<
  TableInstance,
  | 'clearSelection'
  | 'getSelectionRows'
  | 'toggleRowSelection'
  | 'toggleAllSelection'
  | 'clearSort'
  | 'doLayout'
> {
  const selection: TRow[] = [...selectedRows]
  return {
    clearSelection: vi.fn(() => {
      selection.length = 0
    }),
    getSelectionRows: vi.fn(() => [...selection]),
    toggleRowSelection: vi.fn((row: TRow, selected?: boolean) => {
      const idx = selection.indexOf(row)
      const shouldSelect = selected ?? idx === -1
      if (shouldSelect && idx === -1) {
        selection.push(row)
      } else if (!shouldSelect && idx !== -1) {
        selection.splice(idx, 1)
      }
    }),
    toggleAllSelection: vi.fn(),
    clearSort: vi.fn(),
    doLayout: vi.fn()
  }
}

/** 构造强类型 TreeInstance 桩（覆盖勾选节点与键读取、设置及过滤） */
export function createTreeInstanceStub<TNode extends object = object>(options?: {
  checkedNodes?: TNode[]
  halfCheckedNodes?: TNode[]
  checkedKeys?: Array<string | number>
  halfCheckedKeys?: Array<string | number>
}): Pick<
  TreeInstance,
  | 'getCheckedNodes'
  | 'getHalfCheckedNodes'
  | 'getCheckedKeys'
  | 'getHalfCheckedKeys'
  | 'setCheckedKeys'
  | 'filter'
> {
  const checkedNodes = [...(options?.checkedNodes ?? [])]
  const halfCheckedNodes = [...(options?.halfCheckedNodes ?? [])]
  let checkedKeys = [...(options?.checkedKeys ?? [])]
  const halfCheckedKeys = [...(options?.halfCheckedKeys ?? [])]

  return {
    getCheckedNodes: vi.fn(() => [...checkedNodes]),
    getHalfCheckedNodes: vi.fn(() => [...halfCheckedNodes]),
    getCheckedKeys: vi.fn(() => [...checkedKeys]),
    getHalfCheckedKeys: vi.fn(() => [...halfCheckedKeys]),
    setCheckedKeys: vi.fn((keys: Array<string | number>) => {
      checkedKeys = [...keys]
    }),
    filter: vi.fn()
  }
}

/** 基于原生 File + Object.assign({ uid }) 零强转构造 UploadRawFile */
export function createUploadRawFileStub(options?: {
  name?: string
  content?: BlobPart[]
  mimeType?: string
  uid?: number
}): UploadRawFile {
  const name = options?.name ?? 'sample.pdf'
  const content = options?.content ?? ['mock-file-content']
  const mimeType = options?.mimeType ?? 'application/pdf'
  const uid = options?.uid ?? 1
  const rawFile = new File(content, name, { type: mimeType })
  return Object.assign(rawFile, { uid })
}

/** 构造完整合法的 Element Plus UploadFile 夹具 */
export function createUploadFileStub(options?: {
  name?: string
  status?: UploadStatus
  uid?: number
  percentage?: number
  includeRaw?: boolean
  response?: unknown
}): UploadFile {
  const name = options?.name ?? 'sample.pdf'
  const uid = options?.uid ?? 1
  const status = options?.status ?? 'ready'
  const includeRaw = options?.includeRaw ?? true
  const raw = includeRaw ? createUploadRawFileStub({ name, uid }) : undefined

  return {
    name,
    status,
    uid,
    percentage: options?.percentage ?? (status === 'success' ? 100 : 0),
    size: raw?.size,
    raw,
    ...(options?.response !== undefined ? { response: options.response } : {})
  }
}
