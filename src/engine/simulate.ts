import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  CITY_BASE_TEAMS,
  CROSS_TYPE_FLOOR,
  CROSS_TYPE_PENALTY,
  DELIVERY_APPS,
  DEPRECIATION,
  EMERGENCY_RATE,
  FOOD_PAIR_PENALTY,
  INTENSITY,
  LOCATIONS,
  MAX_BONUS_ATTRACTION,
  MAX_INVESTOR_STAKE,
  MIN_INTEREST_RATE,
  MKT_CARRYOVER,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  REPUTATION_RULES,
  SAME_TYPE_GROWTH,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
  TECH,
} from './config'
import {
  FUND,
  GREEN,
  INFLUENCER,
  PEDIDO,
  PROMO,
  RAISE,
  REFORM,
  describeDilemma,
  dilemmaNumbers,
} from './dilemmas'
import { activeEvents, modifiersFor, type ActiveEvent, type Modifiers } from './events'
import { normalizeState } from './game'
import { MODES, type ModeMechanics } from './modes'
import { paceFor, type Pace } from './pace'
import {
  NO_LUCK,
  NO_LUCK_EFFECTS,
  VIRAL_BOOST,
  phase1Outcomes,
  rollLuckPhase1,
  rollLuckPhase2,
  type LuckPhase1,
} from './luck'
import { seededRandom } from './rng'
import {
  churnRate,
  clamp,
  defaultBusiness,
  defaultDecision,
  deliveryApps,
  devEffortFor,
  insurancePremium,
  isDeveloping,
  monthsUntilEnd,
  rampAt,
  relocationFee,
  sanitizeDecision,
  spaceCost,
  stakeFor,
} from './rules'
import { buildRanking } from './score'
import type {
  BusinessId,
  Decision,
  DilemmaChoice,
  DilemmaId,
  EventChoice,
  FoodResult,
  GameState,
  MonthResult,
  RoundRecord,
  TeamRef,
  TechResult,
  TeamState,
} from './types'

export interface CloseMonthInput {
  gameId: string
  round: number
  state: GameState
  teams: TeamRef[]
  decisions: Record<string, Partial<Decision> | undefined>
  /** Evento que começa neste mês. Padrão: o que está em `state.events`. */
  event?: EventChoice
  /** Dilema do mês. Padrão: o que está em `state.dilemmas`. */
  dilemma?: DilemmaChoice
  /** false desliga os sorteios: sem oscilação da procura, sem imprevistos e dilemas sem sorte. */
  randomness?: boolean
  /** Substitui os sorteios (usado nos testes). */
  random?: (stream: string) => () => number
}

interface Month {
  input: CloseMonthInput
  state: GameState
  round: number
  active: ActiveEvent[]
  dilemma: DilemmaId | null
  k: number
  /** Ritmo pela duração da partida. */
  pace: Pace
  /** Regras especiais do modo de jogo. */
  mechanics: ModeMechanics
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
  mods: Modifiers
  luck: LuckPhase1
  accepted: boolean
  dilemmaRoll: number
  /** Parte dos atendidos que vem pelos apps de entrega (Alimentação). */
  appShare: number
  /** Tecnologia: o produto ainda não está pronto (não vende). */
  developing: boolean
}

const FOOD = new Set<BusinessId>(['cafeteria', 'food_truck'])

function pairPenalty(a: BusinessId, b: BusinessId): number {
  return FOOD.has(a) && FOOD.has(b) ? FOOD_PAIR_PENALTY : CROSS_TYPE_PENALTY
}

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0
}

function rng(input: CloseMonthInput, stream: string): () => number {
  if (input.random) return input.random(stream)
  if (input.randomness === false) return () => 0.99
  return seededRandom(`${input.gameId}:${input.round}:${stream}`)
}

export function marketingAttraction(online: boolean, mktEffective: number, efficiency = 1): number {
  return online
    ? 0.3 + 0.6 * Math.log(1 + mktEffective / 1500) * efficiency
    : 1 + 0.35 * Math.log(1 + mktEffective / 2000) * efficiency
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
    bonusAttraction: 1,
    lastDecision: decision,
    revenueHistory: [],
    profitHistory: [],
    valuation: START_CASH,
  }
}

function prepare(month: Month, ref: TeamRef): Prepared | null {
  const { input, state, round } = month
  const prev = state.teams[ref.id] ?? null
  const raw = input.decisions[ref.id]
  if (!prev && !raw && round > 1) return null

  // Quem não enviou repete a decisão anterior, sem financiamento, troca de local ou dilema.
  // No mês 1 não há decisão anterior: a equipe entra com a empresa padrão.
  const repeated: Partial<Decision> = prev
    ? { ...prev.lastDecision, location: prev.location, loan: 0, investment: 0, dilemma: 'decline' }
    : defaultDecision(defaultBusiness(state.settings.mode))
  const decision = sanitizeDecision(raw ?? repeated, prev, round, state.settings.rounds, state.settings.mode)
  const biz = BUSINESSES[decision.business]
  const loc = LOCATIONS[decision.location]
  const mods = modifiersFor(
    month.active.map((a) => a.event),
    biz.id,
    loc.id,
    decision.quality,
    state.settings.intensity,
  )

  const priceRatio = clamp(decision.price / biz.refPrice, PRICE_RATIO_MIN, PRICE_RATIO_MAX)
  const attrPrice = Math.pow(priceRatio, -loc.priceSensitivity * mods.elasticity * month.pace.elasticity)
  const attrQuality = 1 + (QUALITY[decision.quality].attraction - 1) * loc.qualitySensitivity
  const mktEffective = decision.marketing + MKT_CARRYOVER * (prev?.mktEffective ?? 0)
  const attrMarketing = marketingAttraction(loc.online, mktEffective, mods.marketing)
  const reputation = prev?.reputation ?? START_REPUTATION
  const reputationWeight = month.mechanics.reputationWeight ?? 1
  const attrReputation = Math.max(0.3, 1 + ((reputation - 50) / 100) * loc.loyalty * reputationWeight)

  const luck = state.settings.luck
    ? rollLuckPhase1(
        { employees: decision.employees, mktEffective },
        month.k,
        rng(input, `${ref.id}:sorte1`),
        month.pace,
      )
    : NO_LUCK
  const accepted = month.dilemma !== null && decision.dilemma === 'accept'
  const dilemmaRoll = rng(input, `${ref.id}:dilema`)()
  let dilemmaDemand = 1
  if (accepted && month.dilemma === 'influenciador' && dilemmaRoll < INFLUENCER.chance) dilemmaDemand = INFLUENCER.boost
  if (accepted && month.dilemma === 'promocao') dilemmaDemand = PROMO.demandMult
  const apps = deliveryApps(state.settings.mode, biz, decision, reputation, mods.appDemand)
  // Tecnologia: produto em desenvolvimento não vende; o primeiro mês de vendas tem procura extra.
  const developing = isDeveloping(prev, biz, state.settings.rounds, state.settings.mode)
  const launch = biz.launchBoost && prev?.launchRound === round ? 1 + biz.launchBoost : 1
  // Assinaturas: quanto mais perto do tamanho do mercado, menos assinantes novos.
  const saturation =
    month.mechanics.subscriptions && biz.marketSize ? Math.max(0, 1 - (prev?.subscribers ?? 0) / biz.marketSize) : 1

  const volatility = biz.volatility + loc.volatility
  const noise = input.randomness === false ? 1 : 1 + (rng(input, ref.id)() * 2 - 1) * volatility
  const ramp = rampAt(biz.ramp, round, state.settings.rounds)
  const base =
    biz.baseDemand *
    loc.movement *
    (AFFINITY[biz.id][loc.id] ?? 0) *
    ramp *
    mods.demand *
    month.pace.demand *
    noise *
    (prev?.bonusAttraction ?? 1) *
    (luck.viral ? 1 + VIRAL_BOOST * month.k : 1) *
    dilemmaDemand *
    apps.boost *
    launch *
    saturation *
    (developing ? 0 : 1)

  return {
    ref,
    prev,
    decision,
    submitted: Boolean(raw),
    base,
    attraction: attrPrice * attrQuality * attrMarketing * attrReputation,
    mktEffective,
    priceRatio,
    mods,
    luck,
    accepted,
    dilemmaRoll,
    appShare: apps.share,
    developing,
  }
}

function demandFor(p: Prepared, all: Prepared[]): number {
  if (p.developing) return 0
  const { location, business } = p.decision
  // Quem ainda está desenvolvendo o produto não disputa clientes.
  const group = all.filter(
    (q) => q.decision.location === location && q.decision.business === business && !q.developing,
  )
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

function settle(p: Prepared, rawDemand: number, month: Month): { team: TeamState; result: MonthResult } {
  const { input, state, round, k, pace } = month
  const d = p.decision
  const biz = BUSINESSES[d.business]
  const loc = LOCATIONS[d.location]
  const start = p.prev ?? newTeamState(p.ref, d)
  const accepted = (id: DilemmaId) => p.accepted && month.dilemma === id
  const strike = month.dilemma === 'aumento' && !p.accepted && p.dilemmaRoll < RAISE.strikeChance
  const numbers = dilemmaNumbers(biz, start.valuation)

  // Tecnologia: assinantes do mês anterior que continuam (os outros cancelam).
  const subscription = month.mechanics.subscriptions === true && Boolean(biz.churn)
  const subscribersStart = subscription ? (start.subscribers ?? 0) : 0
  const churn = churnRate(state.settings.mode, biz, d.quality, p.priceRatio, start.reputation, p.mods.churn)
  const retained = Math.round(subscribersStart * (1 - churn))

  // Atendimento e estoque
  const staff = p.luck.sick ? d.employees - 1 : d.employees
  const capacityMult =
    QUALITY[d.quality].capacityMult *
    (accepted('aumento') ? RAISE.capacityMult : 1) *
    (strike ? RAISE.strikeCapacity : 1)
  const capacity = Math.floor(staff * biz.capacityPerEmployee * capacityMult)
  const demand = Math.round(rawDemand) + retained
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
  const available = biz.hasStock ? start.stockUnits + d.stock : Infinity
  const served = Math.floor(Math.min(rawDemand + retained, capacity, available))
  const unserved = Math.max(0, demand - served)

  // Pedido grande: entrega com o que sobrou de capacidade e estoque
  const delivered =
    accepted('pedido') && !p.developing
      ? Math.floor(
          Math.min(
            numbers.lote,
            Math.max(0, capacity - served),
            biz.hasStock ? Math.max(0, available - served) : Infinity,
          ),
        )
      : 0
  // No modo Alimentação, a comida que sobra estraga no fim do mês.
  const leftover = biz.hasStock ? available - served - delivered : 0
  let stockLeft = biz.hasStock ? Math.floor(leftover * (1 - (month.mechanics.spoilage ? 1 : biz.stockLoss))) : 0
  let goods = biz.hasStock
    ? Math.round(d.stock * biz.unitCost * costMult)
    : Math.round((served + delivered) * biz.unitCost * costMult)
  const revenue = Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1))
  let extraRevenue = Math.round(delivered * numbers.pedidoPrice)
  const appFee = Math.round(revenue * p.appShare * Math.max(0, DELIVERY_APPS.fee + p.mods.appFeeAdd))

  // Imprevistos depois do atendimento
  const luck = state.settings.luck
    ? rollLuckPhase2(
        {
          hasStock: biz.hasStock,
          setupCost: biz.setupCost,
          quality: d.quality,
          overPriced: p.priceRatio > QUALITY[d.quality].priceLimit,
          demand,
          capacity,
          served,
          unserved,
          stockLeft,
          stockUnitValue: biz.unitCost * QUALITY[d.quality].costMult,
          revenue,
          goods,
          insured: d.insurance,
        },
        k,
        rng(input, `${p.ref.id}:sorte2`),
        p.luck.viral,
        p.luck.sick,
        pace,
        state.settings.mode,
      )
    : NO_LUCK_EFFECTS
  goods -= luck.goodsDiscount
  extraRevenue += luck.extraRevenue
  stockLeft = Math.max(0, stockLeft - luck.stockLostUnits)

  // DRE
  const taxes = Math.round((revenue + extraRevenue) * Math.max(0, TAX_RATE + p.mods.taxAdd))
  const rent = Math.round(spaceCost(biz, loc) * p.mods.rent * pace.cost)
  const salaries = Math.round(
    d.employees * biz.salary * p.mods.salary * pace.cost * (accepted('aumento') ? RAISE.salaryMult : 1),
  )
  const marketing = d.marketing
  const bankRate = Math.max(MIN_INTEREST_RATE, BANK_RATE + p.mods.bankRateAdd)
  const emergencyRate = Math.max(MIN_INTEREST_RATE, EMERGENCY_RATE + p.mods.bankRateAdd)
  const interest = Math.round(start.bankDebt * bankRate + start.emergencyDebt * emergencyRate)
  const fee = relocationFee(p.prev, d.location)
  const insuranceCost = state.settings.luck && d.insurance ? insurancePremium(biz) : 0
  const dilemmaCost =
    (accepted('influenciador') ? numbers.influencerFee : 0) +
    (accepted('pedido') ? Math.round((numbers.lote - delivered) * numbers.pedidoPenalty) : 0)
  const eventCosts = luck.cost - luck.covered + dilemmaCost
  const profit =
    revenue +
    extraRevenue -
    taxes -
    rent -
    salaries -
    goods -
    marketing -
    interest -
    fee -
    insuranceCost -
    eventCosts -
    appFee

  // Financiamento, fundo e reforma
  const investorStakeAdded = stakeFor(d.investment, p.prev)
  const fundAvailable =
    accepted('fundo') && start.investorStake + investorStakeAdded + FUND.stake <= MAX_INVESTOR_STAKE + 1e-9
  const fundCash = fundAvailable ? numbers.fundOffer : 0
  const reformCost = accepted('reforma') ? numbers.reformCost : 0

  // Caixa e dívidas
  const monthsLeft = monthsUntilEnd(round, state.settings.rounds)
  const bankAmortization = Math.round(start.bankDebt / monthsLeft)
  const emergencyAmortization = Math.round(start.emergencyDebt / monthsLeft)
  const setupCost = p.prev ? 0 : biz.setupCost

  let cash =
    start.cash +
    d.loan +
    d.investment +
    fundCash -
    setupCost -
    reformCost +
    profit -
    bankAmortization -
    emergencyAmortization
  const bankDebt = start.bankDebt - bankAmortization + d.loan
  let emergencyDebt = start.emergencyDebt - emergencyAmortization
  let emergencyLoan = 0
  if (cash < 0) {
    emergencyLoan = -cash
    emergencyDebt += emergencyLoan
    cash = 0
  }
  // Tecnologia: trabalho no produto; metade dos salários desse trabalho vira valor do produto.
  const effort = devEffortFor(biz, state.settings.rounds, state.settings.mode)
  const devWork = p.developing ? Math.max(0, Math.min(staff, effort - (start.devProgress ?? 0))) : 0
  const devProgress = Math.min(effort, (start.devProgress ?? 0) + devWork)
  const launchedNow = p.developing && devProgress >= effort
  const devAsset = Math.round(devWork * biz.salary * TECH.devCapitalized)
  const equipment =
    Math.round((p.prev ? start.equipment : biz.setupCost) * (1 - DEPRECIATION)) + reformCost + devAsset

  // Reputação
  let reputationDelta = 0
  if (demand > 0) {
    reputationDelta +=
      unserved === 0
        ? REPUTATION_RULES.fullService
        : -Math.round(((REPUTATION_RULES.unservedScale * unserved) / demand) * pace.unservedPenalty)
  }
  reputationDelta += QUALITY[d.quality].reputation
  if (p.priceRatio > QUALITY[d.quality].priceLimit) reputationDelta += REPUTATION_RULES.abusivePrice
  if (emergencyLoan > 0) reputationDelta += REPUTATION_RULES.emergencyLoan
  reputationDelta += p.mods.reputation + luck.reputation
  if (accepted('aumento')) reputationDelta += RAISE.reputation
  if (accepted('sustentavel')) reputationDelta += GREEN.reputation
  if (accepted('promocao')) reputationDelta += PROMO.reputation
  if (accepted('pedido') && delivered < numbers.lote) reputationDelta += PEDIDO.failReputation
  const reputation = clamp(start.reputation + reputationDelta, 0, 100)

  // Valuation
  const revenueHistory = [...start.revenueHistory, revenue + extraRevenue]
  const profitHistory = [...start.profitHistory, profit]
  const avgRevenue = mean(revenueHistory.slice(-3))
  const avgProfit = mean(profitHistory.slice(-3))
  const operating = Math.max(
    0,
    12 *
      (biz.revenueMultiple * pace.revenueMultiple * avgRevenue + biz.profitMultiple * pace.profitMultiple * avgProfit),
  )
  const stockValue = stockLeft * biz.unitCost * QUALITY[d.quality].costMult
  const debt = bankDebt + emergencyDebt
  const valuation = Math.max(
    0,
    Math.round(cash - debt + equipment + stockValue + operating * (0.5 + reputation / 100) * p.mods.valuation),
  )
  const investorStake =
    Math.round((start.investorStake + investorStakeAdded + (fundAvailable ? FUND.stake : 0)) * 10_000) / 10_000
  const bonusAttraction = Math.min(
    MAX_BONUS_ATTRACTION,
    (start.bonusAttraction ?? 1) * (accepted('reforma') ? REFORM.bonus : 1),
  )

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
    bonusAttraction,
    lastDecision: d,
    revenueHistory,
    profitHistory,
    valuation,
    ...(subscription && { subscribers: served }),
    ...(effort > 0 && { devProgress, launchRound: launchedNow ? round + 1 : start.launchRound }),
  }

  const keptOld = Math.min(retained, served)
  const tech: TechResult | null =
    effort > 0 || subscription
      ? {
          devEffort: effort,
          devProgress,
          developing: p.developing,
          launchedNow,
          subscribersStart,
          cancelled: subscribersStart - keptOld,
          newSubscribers: served - keptOld,
          subscribers: subscription ? served : 0,
          churnRate: churn,
        }
      : null

  const food: FoodResult | null =
    month.mechanics.deliveryApps || month.mechanics.spoilage
      ? {
          apps: p.appShare > 0,
          appOrders: Math.round(served * p.appShare),
          appFee,
          wasted: month.mechanics.spoilage ? leftover : 0,
          wasteCost: month.mechanics.spoilage ? Math.round(leftover * biz.unitCost * costMult) : 0,
        }
      : null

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
    extraRevenue,
    taxes,
    rent,
    salaries,
    goods,
    marketing,
    interest,
    relocationFee: fee,
    insuranceCost,
    eventCosts,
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
    valuationChangePct: start.valuation > 0 ? ((valuation - start.valuation) / start.valuation) * 100 : 0,
    teamShare: 1 - investorStake,
    activeEvents: month.active.map((a) => a.id),
    luck: [...phase1Outcomes(p.luck, k, state.settings.mode), ...luck.outcomes],
    dilemma: month.dilemma
      ? describeDilemma(month.dilemma, {
          accepted: p.accepted,
          delivered,
          numbers,
          influencerSuccess: p.dilemmaRoll < INFLUENCER.chance,
          strike,
          fundAvailable,
          unitLabel: biz.unitLabel,
          mode: state.settings.mode,
        })
      : null,
    ...(food && { food }),
    ...(tech && { tech }),
  }

  return { team, result }
}

/** Calcula o mês e devolve o novo estado do jogo, com o registro do mês no histórico. */
export function closeMonth(input: CloseMonthInput): GameState {
  const state = normalizeState(input.state)
  const { round } = input
  const event = input.event ?? state.events[round] ?? 'none'
  const dilemma = input.dilemma ?? state.dilemmas[round] ?? 'none'
  const events = { ...state.events, [round]: event }
  const month: Month = {
    input,
    state,
    round,
    active: activeEvents(events, round),
    dilemma: state.settings.dilemmas && dilemma !== 'none' ? dilemma : null,
    k: INTENSITY[state.settings.intensity].factor,
    pace: paceFor(state.settings, round),
    mechanics: MODES[state.settings.mode].mechanics,
  }

  const prepared = input.teams.map((ref) => prepare(month, ref)).filter((p): p is Prepared => p !== null)
  const teams: Record<string, TeamState> = {}
  const results: Record<string, MonthResult> = {}
  for (const p of prepared) {
    const { team, result } = settle(p, demandFor(p, prepared), month)
    teams[team.id] = team
    results[team.id] = result
  }

  const record: RoundRecord = {
    round,
    event,
    dilemma,
    activeEvents: month.active.map((a) => a.id),
    before: state.teams,
    results,
    ranking: buildRanking(Object.values(teams), results),
  }

  return {
    version: 1,
    settings: state.settings,
    events,
    dilemmas: { ...state.dilemmas, [round]: dilemma },
    teams,
    // Só o último mês guarda o estado anterior (usado para reabrir); isso mantém o estado pequeno
    // mesmo com muitas equipes.
    history: [...state.history.filter((h) => h.round !== round).map((h) => ({ ...h, before: {} })), record],
  }
}
