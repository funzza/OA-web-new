/**
 * 请假余额与机构/员工休假资格加载子状态
 */

import { reactive, ref } from 'vue'
import {
  getAnnualVacationResidueApi,
  getAwardVacationResidueApi,
  getExpatriateVacationResidueApi,
  getMonthlyVacationResidueApi,
  getOrgInfoApi,
  getStaffInfoDetailApi,
  getWorkVacationResidueApi
} from '@/api'
import type { VacationResidues } from '../types'

export function useHolidayResidues() {
  const residues = reactive<VacationResidues>({
    annual: 0,
    award: 0,
    work: 0,
    expatriate: 0,
    monthly: 0
  })
  const haveAnnualVacation = ref<number | string>(1)
  const orgType = ref<number | string | null>(null)

  function resetResidues() {
    haveAnnualVacation.value = 1
    orgType.value = null
    Object.assign(residues, { annual: 0, award: 0, work: 0, expatriate: 0, monthly: 0 })
  }

  async function loadResiduesAndOrg(params: {
    wfInstId?: string | number | null
    orgId?: string | number
    staffId?: string | number
  }) {
    if (params.orgId) {
      getOrgInfoApi(params.orgId)
        .then((r) => {
          orgType.value = (r as { type?: number | string })?.type ?? null
        })
        .catch(() => {})
    }
    if (params.staffId) {
      getStaffInfoDetailApi({ staffId: params.staffId })
        .then((r) => {
          haveAnnualVacation.value =
            r?.haveAnnualVacation !== '' && r?.haveAnnualVacation != null ? r.haveAnnualVacation : 1
        })
        .catch(() => {})
    }

    try {
      const q = { wfInstId: params.wfInstId }
      const [ann, awd, wrk, exp, mon] = await Promise.all([
        getAnnualVacationResidueApi(q).catch(() => 0),
        getAwardVacationResidueApi(q).catch(() => 0),
        getWorkVacationResidueApi(q).catch(() => 0),
        getExpatriateVacationResidueApi(q).catch(() => 0),
        getMonthlyVacationResidueApi(q).catch(() => 0)
      ])
      Object.assign(residues, {
        annual: Number(ann) || 0,
        award: Number(awd) || 0,
        work: Number(wrk) || 0,
        expatriate: Number(exp) || 0,
        monthly: Number(mon) || 0
      })
    } catch {
      // 余额拉取失败保持默认 0
    }
  }

  return {
    residues,
    haveAnnualVacation,
    orgType,
    resetResidues,
    loadResiduesAndOrg
  }
}
