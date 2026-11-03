import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getOrgTreeApi, getOrgInfoApi, normalizeOrgTreeNode } from '@/api/sys/org'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'

describe('组织机构接口与数据归一化单测 (org-api.spec.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('normalizeOrgTreeNode 归一化逻辑', () => {
    it('递归把非数组 subOrgs (""、null) 归一为 [] 并同步至 children', () => {
      const rawNode = {
        orgId: 101,
        shortName: '江西宏发',
        fullName: '江西省宏发路桥工程有限公司',
        orgType: 1,
        state: 1,
        subOrgs: '', // 模拟后端返回空字符串
        children: null
      }

      const normalized = normalizeOrgTreeNode(rawNode)
      expect(normalized.orgId).toBe(101)
      expect(normalized.displayName).toBe('江西宏发')
      expect(normalized.title).toBe('江西宏发')
      expect(normalized.subOrgs).toEqual([])
      expect(normalized.children).toEqual([])
      expect(normalized.orgType).toBe(1)
      expect(normalized.state).toBe(1)
    })

    it('当 shortName 为空时回退 fullName，再回退 orgName', () => {
      const raw1 = { orgId: 1, fullName: '工程管理中心', shortName: '' }
      expect(normalizeOrgTreeNode(raw1).displayName).toBe('工程管理中心')

      const raw2 = { orgId: 2, orgName: '物资采购部' }
      expect(normalizeOrgTreeNode(raw2).displayName).toBe('物资采购部')
    })

    it('多层嵌套子节点递归正常归一化', () => {
      const rawTree = {
        orgId: 1,
        fullName: '总公司',
        subOrgs: [
          {
            orgId: 2,
            fullName: '分公司 A',
            subOrgs: [
              {
                orgId: 3,
                fullName: '项目部 1',
                subOrgs: '' // 脏数据
              }
            ]
          }
        ]
      }

      const res = normalizeOrgTreeNode(rawTree)
      expect(res.subOrgs?.length).toBe(1)
      expect(res.subOrgs![0].displayName).toBe('分公司 A')
      expect(res.subOrgs![0].subOrgs?.length).toBe(1)
      expect(res.subOrgs![0].subOrgs![0].subOrgs).toEqual([])
    })
  })

  describe('getOrgTreeApi 接口调用与格式兼容', () => {
    it('后端返回单根对象时自动归一为数组', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        expect(config.url).toBe('/sm/org/tree')
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: {
              orgId: 1,
              fullName: '总公司',
              subOrgs: []
            }
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const tree = await getOrgTreeApi({ state: 1, excludeVirtual: true })
      expect(Array.isArray(tree)).toBe(true)
      expect(tree.length).toBe(1)
      expect(tree[0].orgId).toBe(1)
      expect(tree[0].displayName).toBe('总公司')
    })

    it('后端返回数组时保持数组并逐项归一化', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [
              { orgId: 10, shortName: '总部' },
              { orgId: 20, shortName: '分部' }
            ]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const tree = await getOrgTreeApi()
      expect(tree.length).toBe(2)
      expect(tree[0].displayName).toBe('总部')
      expect(tree[1].displayName).toBe('分部')
    })
  })

  describe('getOrgInfoApi 接口调用', () => {
    it('以 query 形式传递 orgId 获取机构详情', async () => {
      let capturedConfig: InternalAxiosRequestConfig | undefined

      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capturedConfig = config
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: { orgId: 88, shortName: '财务部' }
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const info = await getOrgInfoApi(88)
      expect(capturedConfig?.url).toBe('/sm/org/info')
      expect(capturedConfig?.params).toEqual({ orgId: 88 })
      expect(info.shortName).toBe('财务部')
    })
  })
})
