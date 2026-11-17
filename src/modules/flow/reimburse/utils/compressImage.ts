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

  return new Promise((resolve, reject) => {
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
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        // Canvas toBlob 对 image/png 忽略质量参数 q，超限图片统一转 image/jpeg 有损压缩
        const mimeType = 'image/jpeg'

        const tryCompress = (q: number) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('发票图片压缩失败'))
                return
              }
              if (blob.size <= maxSize) {
                const targetName = file.name.replace(/\.(png|bmp|jpeg)$/i, '.jpg')
                const compressedFile = new File([blob], targetName, {
                  type: mimeType,
                  lastModified: Date.now()
                })
                resolve(compressedFile)
              } else if (q <= 0.3) {
                reject(new Error('发票图片压缩后仍超过大小限制'))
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
      img.onerror = () => reject(new Error('发票图片加载失败'))
      img.src = e.target?.result as string
    }
    reader.onerror = () => reject(new Error('发票图片读取失败'))
    reader.readAsDataURL(file)
  })
}
