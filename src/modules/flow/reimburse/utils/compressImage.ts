/**
 * 原生 Canvas 发票图片压缩（落实 LI-062，零外部依赖）
 * 对照旧前端 ReimburseApply.vue:1714-1748
 */

export async function compressInvoiceImage(
  file: File,
  maxSize = 3 * 1024 * 1024,
  initialQuality = 0.85
): Promise<File> {
  if (file.size <= maxSize) {
    return file
  }

  // 浏览器环境检查（Node/Vitest 降级保护）
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file
  }

  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        let { width, height } = img
        const maxDimension = 1920
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(file)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)

        const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg'

        const tryCompress = (q: number) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file)
                return
              }
              if (blob.size <= maxSize || q <= 0.3) {
                const compressedFile = new File([blob], file.name, {
                  type: mimeType,
                  lastModified: Date.now()
                })
                resolve(compressedFile)
              } else {
                tryCompress(Math.round((q - 0.1) * 100) / 100)
              }
            },
            mimeType,
            q
          )
        }

        tryCompress(initialQuality)
      }
      img.onerror = () => resolve(file)
      img.src = e.target?.result as string
    }
    reader.onerror = () => resolve(file)
    reader.readAsDataURL(file)
  })
}
