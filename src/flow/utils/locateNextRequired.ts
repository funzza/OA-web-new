/**
 * 流程表单「定位下一项必填」DOM 查找与平滑滚入定位纯工具（T-0104 / D28）
 * 覆盖两类流程字段结构：
 * 1. FlowFieldGrid 渲染的 `.field`（含 `label .required` 且非 `.field-readonly`）；
 * 2. 手写 `<el-form-item class="is-required">` 或带 `aria-required="true"` / `[required]` 的可见输入项。
 */

function isElementHidden(el: HTMLElement): boolean {
  if (el.closest('[hidden], .no-print#section-opinion')) return true
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return true
  }
  return false
}

function isControlEmpty(container: HTMLElement): boolean {
  // 若已带显式校验报错态，直接视为未完成项
  if (container.classList.contains('is-invalid') || container.classList.contains('is-error')) {
    return true
  }

  const inputs = Array.from(
    container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      'input:not([type="hidden"]), textarea, select'
    )
  ).filter((ctrl) => !ctrl.disabled)

  if (inputs.length > 0) {
    const checkboxesOrRadios = inputs.filter(
      (ctrl) =>
        ctrl instanceof HTMLInputElement && (ctrl.type === 'checkbox' || ctrl.type === 'radio')
    ) as HTMLInputElement[]
    if (checkboxesOrRadios.length === inputs.length) {
      return !checkboxesOrRadios.some((ctrl) => ctrl.checked)
    }

    const hasValue = inputs.some((ctrl) => {
      if (ctrl instanceof HTMLInputElement && (ctrl.type === 'checkbox' || ctrl.type === 'radio')) {
        return ctrl.checked
      }
      return ctrl.value.trim().length > 0
    })
    if (hasValue) return false

    // 兼容 Element Plus el-select（选中值渲染在 .el-select__selected-item 而非原生 input.value）
    const selectedEl = container.querySelector<HTMLElement>(
      '.el-select__selected-item:not(.el-select__placeholder):not(.el-select__input-wrapper)'
    )
    if (selectedEl && selectedEl.textContent && selectedEl.textContent.trim().length > 0) {
      return false
    }
    return true
  }

  // 兼容纯自定义插槽（如选人胶囊/芯片单选组/上传列表）
  const checkedAria = container.querySelector('[aria-checked="true"], .is-checked, .is-selected')
  if (checkedAria) return false
  const selectedTag = container.querySelector('.el-tag, .oa-file-item')
  if (selectedTag) return false

  return true
}

function findFocusableControl(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(
    'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )
}

function scrollIntoViewSafely(target: HTMLElement): void {
  if (typeof target.scrollIntoView !== 'function') return
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
}

function focusSafely(target: HTMLElement): void {
  if (typeof target.focus !== 'function') return
  try {
    target.focus({ preventScroll: true })
  } catch {
    target.focus()
  }
}

/**
 * 查找当前流程表单中第一个未填的必填字段并平滑滚入视口与尝试聚焦。
 * 返回定位到的字段容器或控件；若全部必填项均已填写，返回 null。
 */
export function locateNextRequiredField(root?: ParentNode | null): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const scope: ParentNode =
    root ??
    document.querySelector('.flow-shell .leave-form') ??
    document.querySelector('.flow-shell') ??
    document

  const candidates: HTMLElement[] = []
  const seen = new Set<HTMLElement>()

  // 1. FlowFieldGrid 字段项与 Element Plus 必填表单项
  const containerNodes = scope.querySelectorAll<HTMLElement>(
    '.field:not(.field-readonly), .el-form-item.is-required'
  )
  for (const node of containerNodes) {
    if (seen.has(node) || isElementHidden(node)) continue
    const isFieldRequired =
      node.classList.contains('is-required') ||
      Boolean(node.querySelector('label .required, [aria-required="true"], [required]'))
    if (!isFieldRequired) continue
    seen.add(node)
    candidates.push(node)
  }

  // 2. 兜底独立带 required / aria-required 的输入控件
  const directInputs = scope.querySelectorAll<HTMLElement>(
    'input[required]:not([disabled]), textarea[required]:not([disabled]), [aria-required="true"]'
  )
  for (const input of directInputs) {
    const parentField = input.closest<HTMLElement>('.field, .el-form-item')
    if (parentField && seen.has(parentField)) continue
    if (seen.has(input) || isElementHidden(input)) continue
    seen.add(input)
    candidates.push(input)
  }

  for (const candidate of candidates) {
    const isControlSelf =
      candidate instanceof HTMLInputElement ||
      candidate instanceof HTMLTextAreaElement ||
      candidate instanceof HTMLSelectElement

    const empty = isControlSelf ? candidate.value.trim().length === 0 : isControlEmpty(candidate)
    if (!empty) continue

    scrollIntoViewSafely(candidate)
    const focusTarget = isControlSelf ? candidate : findFocusableControl(candidate)
    if (focusTarget) {
      focusSafely(focusTarget)
    }
    return candidate
  }

  return null
}
