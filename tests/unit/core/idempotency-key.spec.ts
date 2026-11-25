import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateIdempotencyKey } from '@/core/utils/idempotencyKey'
import { generateV2IdempotencyKey } from '@/api/performance-v1/v2-settings'
import { generateIdempotencyKey as settingsGenerateIdempotencyKey } from '@/api/performance-v2-settings/idempotencyKey'
import { generateIdempotencyKey as evalGenerateIdempotencyKey } from '@/api/performance-v2-eval/idempotencyKey'
import { generateDepartmentReplaceIdempotencyKey } from '@/api/performance-v2-hr/department-replace'
import { generateEmployeeReplaceIdempotencyKey } from '@/api/performance-v2-hr/employee-replace'
import { generateProgressIdempotencyKey } from '@/api/performance-v2-hr/progress'
import { generatePublicationIdempotencyKey } from '@/api/performance-v2-hr/publication'
import { generateScoreWithdrawIdempotencyKey } from '@/api/performance-v2-hr/score-withdraw'

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('core/utils/idempotencyKey', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses crypto.randomUUID as tier 1 when available', () => {
    const fixedUuid = '123e4567-e89b-42d3-a456-426614174000'
    const randomUUID = vi.fn(() => fixedUuid)
    vi.stubGlobal('crypto', { randomUUID })

    expect(generateIdempotencyKey()).toBe(fixedUuid)
    expect(randomUUID).toHaveBeenCalledTimes(1)
  })

  it('falls back to crypto.getRandomValues as tier 2 and sets RFC 4122 v4 bits', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (arr: Uint8Array) => {
        arr.fill(0x00)
        return arr
      }
    })
    const zeroKey = generateIdempotencyKey()
    expect(zeroKey).toBe('00000000-0000-4000-8000-000000000000')
    expect(zeroKey).toMatch(UUID_V4_RE)

    vi.stubGlobal('crypto', {
      getRandomValues: (arr: Uint8Array) => {
        arr.fill(0xff)
        return arr
      }
    })
    const maxKey = generateIdempotencyKey()
    expect(maxKey).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
    expect(maxKey).toMatch(UUID_V4_RE)
  })

  it('falls back to Math.random template as tier 3 when crypto is unavailable', () => {
    vi.stubGlobal('crypto', undefined)

    const keys = new Set<string>()
    for (let i = 0; i < 20; i += 1) {
      const key = generateIdempotencyKey()
      expect(key).toHaveLength(36)
      expect(key).toMatch(UUID_V4_RE)
      keys.add(key)
    }
    expect(keys.size).toBe(20)
  })

  it('delegates all 8 consolidated performance API wrappers to the shared generator', () => {
    const fixedUuid = 'aaaaaaaa-bbbb-4ccc-9ddd-eeeeeeeeeeee'
    vi.stubGlobal('crypto', { randomUUID: () => fixedUuid })

    expect(settingsGenerateIdempotencyKey).toBe(generateIdempotencyKey)
    expect(evalGenerateIdempotencyKey).toBe(generateIdempotencyKey)
    expect(generateV2IdempotencyKey()).toBe(fixedUuid)
    expect(generateDepartmentReplaceIdempotencyKey()).toBe(fixedUuid)
    expect(generateEmployeeReplaceIdempotencyKey()).toBe(fixedUuid)
    expect(generateProgressIdempotencyKey()).toBe(fixedUuid)
    expect(generatePublicationIdempotencyKey()).toBe(fixedUuid)
    expect(generateScoreWithdrawIdempotencyKey()).toBe(fixedUuid)
  })
})
