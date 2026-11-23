import crypto from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { md5Hex } from '@/core/crypto/md5'
import { asDirtyBackendPayload } from '../../helpers'

describe('纯 TS MD5 摘要算法验证 (md5.spec.ts)', () => {
  it('应准确通过 RFC 1321 全部 7 组标准测试向量', () => {
    const rfcVectors: [string, string][] = [
      ['', 'd41d8cd98f00b204e9800998ecf8427e'],
      ['a', '0cc175b9c0f1b6a831c399e269772661'],
      ['abc', '900150983cd24fb0d6963f7d28e17f72'],
      ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
      ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
      [
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
        'd174ab98d277d9f5a5611c2c9f419d9f'
      ],
      [
        '12345678901234567890123456789012345678901234567890123456789012345678901234567890',
        '57edf4a22be3c955ac49da2e2107b67a'
      ]
    ]

    for (const [input, expected] of rfcVectors) {
      expect(md5Hex(input)).toBe(expected)
    }
  })

  it('常见密码与数字组合应与旧前端 blueimp-md5 逐字节一致', () => {
    // 123456 对应旧前端最常见测试密码
    expect(md5Hex('123456')).toBe('e10adc3949ba59abbe56e057f20f883e')
    expect(md5Hex('admin888')).toBe('7fef6171469e80d32c0559f88b377245')
    expect(md5Hex('password')).toBe('5f4dcc3b5aa765d61d8327deb882cf99')
  })

  it('中文多字节 UTF-8 字符摘要应与 Node.js 原生 crypto.createHash 结果一致', () => {
    const chineseSamples = [
      '宏发路桥',
      '协同办公平台',
      '管理员',
      '复杂中文字符串，包含标点符号：！@#￥%……&*（）——+【】{}',
      'emoji 😀 🎉 🚀 与中英文混合 Mixed content 2026'
    ]

    for (const text of chineseSamples) {
      const nodeHash = crypto.createHash('md5').update(text, 'utf8').digest('hex')
      expect(md5Hex(text)).toBe(nodeHash)
    }
  })

  it('异常与空输入安全容错', () => {
    expect(md5Hex('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5Hex(asDirtyBackendPayload<string>(null))).toBe('')
    expect(md5Hex(asDirtyBackendPayload<string>(undefined))).toBe('')
  })
})
