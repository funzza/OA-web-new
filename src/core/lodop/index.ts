/**
 * 轻量打印双轨封装（兼容重导出层，T-0082）
 * 依据：docs/decisions.md (D6.5, D14) 及 docs/legacy-issues.md (LI-032)
 * 原实现已整体迁移至 src/core/platform/print.ts：自定义 PrintAdapter 优先于 isMobileDevice() 分发、
 * C-Lodop 端口探测默认关停（enableCLodopProbe=false，不再向 <head> 注入 localhost 脚本）。
 * 本文件保留原模块路径与既有导出名，32 处业务调用零改动无感升级。
 * 签名兼容说明：probeCLodop 由 (timeoutMs?: number) 升级为 (timeoutMs?: number | CLodopProbeOptions)
 * 联合入参，原数字调用方式向后兼容；printWithFallback 返回值新增 'adapter' 通道枚举，结构形状不变。
 */

export * from '../platform/print'
