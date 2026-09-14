import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  CITY_BASE_TEAMS,
  CROSS_TYPE_FLOOR,
  CROSS_TYPE_PENALTY,
  DEPRECIATION,
  EMERGENCY_RATE,
  FOOD_PAIR_PENALTY,
  LOCATIONS,
  MKT_CARRYOVER,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  REPUTATION_RULES,
  ROUNDS,
  SAME_TYPE_GROWTH,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
} from './config'
import { eventDemandMult, getEvent } from './events'
import { seededRandom } from './rng'
import { clamp, relocationFee, sanitizeDecision, spaceCost, stakeFor } from './rules'
import { buildRanking } from './score'
import type {
  BusinessId,
  Decision,
  EventChoice,
  GameState,
  MonthResult,
  RoundRecord,
  TeamRef,
  TeamState,
} from './types'

export interface CloseMonthInput {
  gameId: string
  round: number
  event: EventChoice
  state: GameState
  teams: TeamRef[]
  decisions: Record<string, Partial<Decision> | undefined>
  /** false desliga o ruído aleatório (usado nos testes). */
  randomness?: boolean
}

interface Prepared {
  ref: TeamRef
  prev: TeamState | null
  decision: Decision
  submitted: boolean
  base: number
  attraction: number
  mktEffective: number
  priceRatio: number
}

const FOOD = new Set<BusinessId>(['cafeteria', 'food_truck'])

function pairPenalty(a: BusinessId, b: BusinessId): number {
  return FOOD.has(a) && FOOD.has(b) ? FOOD_PAIR_PENALTY : CROSS_TYPE_PENALTY
}

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0
}

export function marketingAttraction(online: boolean, mktEffective: number): number {
  return online
    ? 0.3 + 0.6 * Math.log(1 + mktEffective / 1500)
    : 1 + 0.35 * Math.log(1 + mktEffective / 2000)
}

function newTeamState(ref: TeamRef, decision: Decision): TeamState {
  return {
    id: ref.id,
    name: ref.name,
    business: decision.business,
    location: decision.location,
    cash: START_CASH,
    bankDebt: 0,
    emergencyDebt: 0,
    equipment: 0,
    stockUnits: 0,
    reputation: START_REPUTATION,
    investorStake: 0,
    mktEffective: 0,
    lastDecision: decision,
    revenueHistory: [],
    profitHistory: [],
    valuation: START_CASH,
  }
}

function prepare(input: CloseMonthInput, ref: TeamRef): Prepared | null {
  const { gameId, round, state } = input
  const ev = getEvent(input.event)
  const prev = state.teams[ref.id] ?? null
  const raw = input.decisions[ref.id]
  if (!prev && !raw) return null

  // Quem não enviou repete a decisão anterior, sem financiamento nem troca de local.
  const repeated = prev ? { ...prev.lastDecision, location: prev.location, loan: 0, investment: 0 } : {}
  const decision = sanitizeDecision(raw ?? repeated, prev, round)
  const biz = BUSINESSES[decision.business]
  const loc = LOCATIONS[decision.location]

  const priceRatio = clamp(decision.price / biz.refPrice, PRICE_RATIO_MIN, PRICE_RATIO_MAX)
  const attrPrice = Math.pow(priceRatio, -loc.priceSensitivity * (ev?.elasticityMult ?? 1))
  const attrQuality = 1 + (QUALITY[decision.quality].attraction - 1) * loc.qualitySensitivity
  const mktEffective = decision.marketing + MKT_CARRYOVER * (prev?.mktEffective ?? 0)
  const attrMarketing = marketingAttraction(loc.online, mktEffective)
  const reputation = prev?.reputation ?? START_REPUTATION
  const attrReputation = Math.max(0.3, 1 + ((reputation - 50) / 100) * loc.loyalty)

  const volatility = biz.volatility + loc.volatility
  const noise =
    input.randomness === false ? 1 : 1 + (seededRandom(`${gameId}:${round}:${ref.id}`)() * 2 - 1) * volatility
  const ramp = biz.ramp[Math.min(round, biz.ramp.length) - 1]
  const base =
    biz.baseDemand *
    loc.movement *
    (AFFINITY[biz.id][loc.id] ?? 0) *
    ramp *
    eventDemandMult(ev, biz.id, loc.id) *
    noise

  return {
    ref,
    prev,
    decision,
    submitted: Boolean(raw),
    base,
    attraction: attrPrice * attrQuality * attrMarketing * attrReputation,
    mktEffective,
    priceRatio,
  }
}

function demandFor(p: Prepared, all: Prepared[]): number {
  const { location, business } = p.decision
  const group = all.filter((q) => q.decision.location === location && q.decision.business === business)
  const totalAttraction = group.reduce((sum, q) => sum + q.attraction, 0)
  const meanPull = mean(group.map((q) => q.base * q.attraction))
  const cityScale = Math.max(1, Math.sqrt(all.length / CITY_BASE_TEAMS))
  let demand = (cityScale * (1 + SAME_TYPE_GROWTH * (group.length - 1)) * meanPull * p.attraction) / totalAttraction

  if (!LOCATIONS[location].online) {
    let penalty = 1
    for (const q of all) {
      if (q.decision.location === location && q.decision.business !== business) {
        penalty *= pairPenalty(business, q.decision.business)
      }
    }
    demand *= Math.max(CROSS_TYPE_FLOOR, penalty)
  }
  return demand
}

function settle(p: Prepared, rawDemand: number, input: CloseMonthInput): { team: TeamState; result: MonthResult } {
  const { round } = input
  const ev = getEvent(input.event)
  const d = p.decision
  const biz = BUSINESSES[d.business]
  const loc = LOCATIONS[d.location]
  const start = p.prev ?? newTeamState(p.ref, d)

  // Atendimento e estoque
  const capacity = Math.floor(d.employees * biz.capacityPerEmployee * QUALITY[d.quality].capacityMult)
  const demand = Math.round(rawDemand)
  const costMult = QUALITY[d.quality].costMult * (ev?.costMult ?? 1)
  let served: number
  let stockLeft = 0
  let goods: number
  if (biz.hasStock) {
    const available = start.stockUnits + d.stock
    served = Math.floor(Math.min(rawDemand, capacity, available))
    stockLeft = Math.floor((available - served) * (1 - biz.stockLoss))
    goods = Math.round(d.stock * biz.unitCost * costMult)
  } else {
    served = Math.floor(Math.min(rawDemand, capacity))
    goods = Math.round(served * biz.unitCost * costMult)
  }
  const unserved = Math.max(0, demand - served)

  // DRE
  const revenue = Math.round(served * d.price)
  const taxes = Math.round(revenue * TAX_RATE)
  const rent = spaceCost(biz, loc)
  const salaries = Math.round(d.employees * biz.salary * (ev?.salaryMult ?? 1))
  const marketing = d.marketing
  const interest = Math.round(start.bankDebt * BANK_RATE + start.emergencyDebt * EMERGENCY_RATE)
  const fee = relocationFee(p.prev, d.location)
  const profit = revenue - taxes - rent - salaries - goods - marketing - interest - fee

  // Caixa e dívidas
  const monthsLeft = ROUNDS + 1 - round
  const bankAmortization = Math.round(start.bankDebt / monthsLeft)
  const emergencyAmortization = Math.round(start.emergencyDebt / monthsLeft)
  const setupCost = p.prev ? 0 : biz.setupCost
  const investorStakeAdded = stakeFor(d.investment, p.prev)

  let cash =
    start.cash + d.loan + d.investment - setupCost + profit - bankAmortization - emergencyAmortization
  const bankDebt = start.bankDebt - bankAmortization + d.loan
  let emergencyDebt = start.emergencyDebt - emergencyAmortization
  let emergencyLoan = 0
  if (cash < 0) {
    emergencyLoan = -cash
    emergencyDebt += emergencyLoan
    cash = 0
  }
  const equipment = Math.round((p.prev ? start.equipment : biz.setupCost) * (1 - DEPRECIATION))

  // Reputação
  let reputationDelta = 0
  if (demand > 0) {
    reputationDelta +=
      unserved === 0
        ? REPUTATION_RULES.fullService
        : -Math.round((REPUTATION_RULES.unservedScale * unserved) / demand)
  }
  reputationDelta += QUALITY[d.quality].reputation
  if (p.priceRatio > QUALITY[d.quality].priceLimit) reputationDelta += REPUTATION_RULES.abusivePrice
  if (emergencyLoan > 0) reputationDelta += REPUTATION_RULES.emergencyLoan
  if (ev?.reputation?.businesses.includes(biz.id)) {
    reputationDelta += ev.reputation.byQuality[d.quality] ?? 0
  }
  const reputation = clamp(start.reputation + reputationDelta, 0, 100)

  // Valuation
  const revenueHistory = [...start.revenueHistory, revenue]
  const profitHistory = [...start.profitHistory, profit]
  const avgRevenue = mean(revenueHistory.slice(-3))
  const avgProfit = mean(profitHistory.slice(-3))
  const operating = Math.max(0, 12 * (biz.revenueMultiple * avgRevenue + biz.profitMultiple * avgProfit))
  const stockValue = stockLeft * biz.unitCost * QUALITY[d.quality].costMult
  const debt = bankDebt + emergencyDebt
  const valuation = Math.max(
    0,
    Math.round(
      cash - debt + equipment + stockValue + operating * (0.5 + reputation / 100) * (ev?.valuationMult?.[biz.id] ?? 1),
    ),
  )
  const valuationBefore = start.valuation
  const investorStake = Math.round((start.investorStake + investorStakeAdded) * 10_000) / 10_000

  const team: TeamState = {
    ...start,
    location: d.location,
    cash,
    bankDebt,
    emergencyDebt,
    equipment,
    stockUnits: stockLeft,
    reputation,
    investorStake,
    mktEffective: p.mktEffective,
    lastDecision: d,
    revenueHistory,
    profitHistory,
    valuation,
  }

  const result: MonthResult = {
    teamId: p.ref.id,
    name: p.ref.name,
    round,
    submitted: p.submitted,
    business: d.business,
    location: d.location,
    decision: d,
    demand,
    capacity,
    served,
    unserved,
    revenue,
    taxes,
    rent,
    salaries,
    goods,
    marketing,
    interest,
    relocationFee: fee,
    profit,
    setupCost,
    amortization: bankAmortization + emergencyAmortization,
    loanReceived: d.loan,
    investmentReceived: d.investment,
    investorStakeAdded,
    emergencyLoan,
    cash,
    debt,
    stockLeft,
    reputation,
    reputationDelta: reputation - start.reputation,
    valuation,
    valuationChangePct: valuationBefore > 0 ? ((valuation - valuationBefore) / valuationBefore) * 100 : 0,
    teamShare: 1 - investorStake,
  }

  return { team, result }
}

/** Calcula o mês e devolve o novo estado do jogo, com o registro do mês no histórico. */
export function closeMonth(input: CloseMonthInput): GameState {
  const { round, state } = input
  const prepared = input.teams.map((ref) => prepare(input, ref)).filter((p): p is Prepared => p !== null)

  const teams: Record<string, TeamState> = {}
  const results: Record<string, MonthResult> = {}
  for (const p of prepared) {
    const { team, result } = settle(p, demandFor(p, prepared), input)
    teams[team.id] = team
    results[team.id] = result
  }

  const record: RoundRecord = {
    round,
    event: input.event,
    before: state.teams,
    results,
    ranking: buildRanking(Object.values(teams), results),
  }

  return {
    version: 1,
    events: { ...state.events, [round]: input.event },
    teams,
    // Só o último mês guarda o estado anterior (usado para reabrir); isso mantém o estado pequeno
    // mesmo com muitas equipes.
    history: [...state.history.filter((h) => h.round !== round).map((h) => ({ ...h, before: {} })), record],
  }
}
