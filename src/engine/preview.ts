import { BANK_RATE, BUSINESSES, EMERGENCY_RATE, LOCATIONS, QUALITY, ROUNDS, START_CASH } from './config'
import { getEvent } from './events'
import { maxInvestment, maxLoan, relocationFee, sanitizeDecision, spaceCost, stakeFor } from './rules'
import type { Decision, EventChoice, TeamState } from './types'

export interface MonthPreview {
  decision: Decision
  capacity: number
  stockAvailable: number
  rent: number
  salaries: number
  /** Compra de estoque (negócios com estoque). */
  goods: number
  /** Custo por cliente atendido (negócios sem estoque). */
  variableCostPerUnit: number
  marketing: number
  interest: number
  amortization: number
  relocationFee: number
  setupCost: number
  totalSpend: number
  cashNow: number
  inflow: number
  cashAfterSpend: number
  stakeAdded: number
  maxLoan: number
  maxInvestment: number
  debtNow: number
}

/** Gastos previstos do mês antes das vendas, para o formulário da equipe. */
export function previewMonth(
  team: TeamState | null,
  raw: Partial<Decision>,
  round: number,
  event: EventChoice | undefined,
): MonthPreview {
  const ev = getEvent(event)
  const decision = sanitizeDecision(raw, team, round)
  const biz = BUSINESSES[decision.business]
  const loc = LOCATIONS[decision.location]
  const costMult = QUALITY[decision.quality].costMult * (ev?.costMult ?? 1)
  const monthsLeft = ROUNDS + 1 - round

  const bankDebt = team?.bankDebt ?? 0
  const emergencyDebt = team?.emergencyDebt ?? 0
  const rent = spaceCost(biz, loc)
  const salaries = Math.round(decision.employees * biz.salary * (ev?.salaryMult ?? 1))
  const goods = biz.hasStock ? Math.round(decision.stock * biz.unitCost * costMult) : 0
  const interest = Math.round(bankDebt * BANK_RATE + emergencyDebt * EMERGENCY_RATE)
  const amortization = Math.round(bankDebt / monthsLeft) + Math.round(emergencyDebt / monthsLeft)
  const fee = relocationFee(team, decision.location)
  const setupCost = team ? 0 : biz.setupCost
  const totalSpend = rent + salaries + goods + decision.marketing + interest + amortization + fee + setupCost
  const cashNow = team?.cash ?? START_CASH
  const inflow = decision.loan + decision.investment

  return {
    decision,
    capacity: Math.floor(decision.employees * biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult),
    stockAvailable: biz.hasStock ? (team?.stockUnits ?? 0) + decision.stock : 0,
    rent,
    salaries,
    goods,
    variableCostPerUnit: biz.hasStock ? 0 : biz.unitCost * costMult,
    marketing: decision.marketing,
    interest,
    amortization,
    relocationFee: fee,
    setupCost,
    totalSpend,
    cashNow,
    inflow,
    cashAfterSpend: cashNow + inflow - totalSpend,
    stakeAdded: stakeFor(decision.investment, team),
    maxLoan: maxLoan(team, round),
    maxInvestment: maxInvestment(team, round),
    debtNow: bankDebt + emergencyDebt,
  }
}
