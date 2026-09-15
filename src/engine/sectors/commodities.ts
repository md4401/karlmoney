import { BUSINESSES, COMMODITY, INSURANCE_COVERAGE, LOCATIONS, type BusinessConfig } from '../config'
import { GREEN, RAISE } from '../dilemmas'
import { activeEvents, modifiersFor } from '../events'
import type { MonthContext } from '../game'
import { MODES } from '../modes'
import { monthRandom, type MonthSeed } from '../rng'
import { allowedLocations, clamp, harvestLag, productionCapacity } from '../rules'
import type { Month, SectorRules } from '../sector'
import type { BusinessId, Decision, EventChoice, GameState, MarketQuote, Quote, TeamState } from '../types'

/** O que chega, é entregue e é vendido por uma equipe no mês (calculado antes da cotação de fechamento). */
interface Flow {
  /** Produção que ficou pronta, antes e depois do clima, e o que o clima levou. */
  arriving: number
  harvested: number
  lost: number
  available: number
  /** Venda antecipada do mês anterior: a entregar e entregue. */
  due: number
  forwardDelivered: number
  sold: number
}

const NO_FLOW: Flow = { arriving: 0, harvested: 0, lost: 0, available: 0, due: 0, forwardDelivered: 0, sold: 0 }

/** Fluxos de cada equipe no mês que está sendo fechado. */
const FLOWS = new WeakMap<Month, Record<string, Flow>>()

const cents = (value: number) => Math.round(value * 100) / 100

/** Produção que fica pronta no mês. */
function arrivingIn(team: Pick<TeamState, 'pipeline'> | null, round: number): number {
  return (team?.pipeline ?? []).filter((h) => h.ready === round).reduce((sum, h) => sum + h.units, 0)
}

/**
 * Propriedade comprada em funcionamento: no mês 1 já há um mês de produção normal no estoque para vender (o preço
 * está no investimento inicial). A produção da equipe só fica pronta depois da colheita.
 */
export function startingHoldings(biz: BusinessConfig): Pick<TeamState, 'stockUnits' | 'stockCost' | 'pipeline'> {
  return { stockUnits: biz.baseDemand, stockCost: biz.baseDemand * biz.unitCost, pipeline: [] }
}

/** Para onde a cotação é puxada no mês: referência × eventos em andamento. */
function quoteTarget(state: GameState, events: Record<string, EventChoice>, round: number, business: BusinessId): number {
  const mods = modifiersFor(
    activeEvents(events, round).map((a) => a.event),
    business,
    allowedLocations(business)[0],
    'padrao',
    state.settings.intensity,
  )
  return BUSINESSES[business].refPrice * mods.quote
}

/** Sorteio da cotação (0,5 = sem oscilação quando os sorteios estão desligados). */
function draw(seed: MonthSeed, stream: string): number {
  return seed.randomness === false && !seed.random ? 0.5 : monthRandom(seed, stream)()
}

/**
 * Cotações na abertura do mês. Cada produto anda metade do caminho entre o fechamento anterior e o alvo
 * (referência × eventos) e ainda oscila com a volatilidade dele. A previsão do mês seguinte usa a mesma regra
 * com os eventos que continuam, e erra até metade da volatilidade.
 */
export function openQuotes(
  seed: MonthSeed,
  state: GameState,
  round: number,
  events: Record<string, EventChoice> = state.events,
): Partial<Record<BusinessId, Quote>> {
  const previous = state.history.find((h) => h.round === round - 1)?.market?.quotes
  const quotes: Partial<Record<BusinessId, Quote>> = {}
  for (const business of MODES[state.settings.mode].businesses) {
    const biz = BUSINESSES[business]
    const min = biz.refPrice * COMMODITY.minQuote
    const target = quoteTarget(state, events, round, business)
    const shock = (draw(seed, `cotacao:${business}`) * 2 - 1) * biz.volatility
    const last = previous?.[business]?.close
    const raw =
      last === undefined ? target * (1 + shock / 2) : last + COMMODITY.reversion * (target - last) + shock * biz.refPrice
    const open = cents(clamp(raw, min, biz.refPrice * COMMODITY.maxQuote))
    const next = open + COMMODITY.reversion * (quoteTarget(state, events, round + 1, business) - open)
    const error = (draw(seed, `previsao:${business}`) * 2 - 1) * COMMODITY.forecastError * biz.volatility
    quotes[business] = { open, forecast: cents(Math.max(min, next * (1 + error))) }
  }
  return quotes
}

/** O que a equipe vê no formulário: cotação, produção a caminho e o que dá para vender. */
export interface CommodityPreview {
  open: number
  forecast: number
  /** Estoque, produção que fica pronta neste mês (antes do clima) e venda antecipada a entregar. */
  stock: number
  arriving: number
  forwardDue: number
  forwardPrice: number
  /** Estoque + produção pronta − venda antecipada. */
  sellable: number
  lag: number
  readyRound: number
  storageCost: number
  freightRate: number
  /** Produção a caminho, a partir deste mês. */
  pipeline: { ready: number; units: number }[]
}

export function commodityPreview(
  team: TeamState | null,
  decision: Decision,
  round: number,
  ctx: MonthContext,
): CommodityPreview {
  const biz = BUSINESSES[decision.business]
  const quote = ctx.quotes?.[biz.id]
  const holdings = team ?? startingHoldings(biz)
  const stock = holdings.stockUnits
  const arriving = arrivingIn(holdings, round)
  const forwardDue = team?.forwardUnits ?? 0
  const lag = harvestLag(biz, ctx.settings.rounds)
  return {
    open: quote?.open ?? biz.refPrice,
    forecast: quote?.forecast ?? biz.refPrice,
    stock,
    arriving,
    forwardDue,
    forwardPrice: team?.forwardPrice ?? 0,
    sellable: Math.max(0, stock + arriving - forwardDue),
    lag,
    readyRound: round + lag,
    storageCost: biz.storageCost ?? 0,
    freightRate: LOCATIONS[decision.location].freightRate ?? 0,
    pipeline: (holdings.pipeline ?? []).filter((h) => h.ready >= round),
  }
}

/**
 * Modo Matéria-prima: o preço é a cotação do mercado, a produção leva meses para ficar pronta, o clima muda a
 * colheita, o estoque paga armazenagem e dá para vender antecipado. Vender muito no mesmo mês derruba a cotação.
 */
export const COMMODITY_RULES: SectorRules = {
  market(month, prepared) {
    const { state, round, input } = month
    const quotes = state.quotes?.[round] ?? openQuotes(input, state, round, month.events)
    const flows: Record<string, Flow> = {}
    const volume: Partial<Record<BusinessId, { sold: number; sellers: number }>> = {}
    for (const p of prepared) {
      const start = p.prev ?? startingHoldings(BUSINESSES[p.decision.business])
      const arriving = arrivingIn(start, round)
      const noise =
        input.randomness === false
          ? 1
          : 1 + (monthRandom(input, `${p.ref.id}:colheita`)() * 2 - 1) * COMMODITY.harvestNoise
      const harvested = Math.floor(arriving * p.mods.yield * noise)
      const available = start.stockUnits + harvested
      const due = p.prev?.forwardUnits ?? 0
      const forwardDelivered = Math.min(due, available)
      const sold = Math.min(p.decision.sell, available - forwardDelivered)
      flows[p.ref.id] = {
        arriving,
        harvested,
        lost: Math.max(0, arriving - harvested),
        available,
        due,
        forwardDelivered,
        sold,
      }
      // Só entra na conta do normal quem tinha o que vender.
      if (available > 0 || due > 0) {
        const v = (volume[p.decision.business] ??= { sold: 0, sellers: 0 })
        v.sold += sold + forwardDelivered
        v.sellers++
      }
    }
    FLOWS.set(month, flows)

    const market: Partial<Record<BusinessId, MarketQuote>> = {}
    for (const business of MODES[state.settings.mode].businesses) {
      const quote = quotes[business]
      if (!quote) continue
      const v = volume[business]
      const expected = v ? v.sellers * BUSINESSES[business].baseDemand : 0
      const supplyFactor =
        v && expected > 0
          ? clamp(
              1 - COMMODITY.supplyImpact * (v.sold / expected - 1),
              COMMODITY.minSupplyFactor,
              COMMODITY.maxSupplyFactor,
            )
          : 1
      market[business] = {
        ...quote,
        close: cents(quote.open * supplyFactor),
        sold: v?.sold ?? 0,
        expected,
        supplyFactor,
      }
    }
    month.market.quotes = market
  },

  settle(ctx) {
    const { p, month, d, biz, loc, start, numbers, strike, accepted } = ctx
    const { round, state, k } = month
    const flow = FLOWS.get(month)?.[p.ref.id] ?? NO_FLOW
    const quote = month.market.quotes?.[biz.id] ?? {
      open: biz.refPrice,
      forecast: biz.refPrice,
      close: biz.refPrice,
      sold: 0,
      expected: 0,
      supplyFactor: 1,
    }

    // Produção: fica pronta depois da colheita
    const staff = p.luck.sick ? d.employees - 1 : d.employees
    const capacity = Math.floor(
      productionCapacity(biz, d.location, staff, start.bonusAttraction ?? 1) *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1),
    )
    const produced = Math.min(d.produce, capacity)
    const lag = harvestLag(biz, state.settings.rounds)
    const costMult = p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
    const inputs = Math.round(produced * biz.unitCost * costMult)

    // Vendas: primeiro a venda antecipada, depois o que a equipe pediu para vender e o lote do dilema
    const forwardPrice = start.forwardPrice ?? 0
    const premium = p.luck.viral ? 1 + COMMODITY.premiumSale * k : 1
    const revenue = Math.round(flow.sold * quote.close * premium) + Math.round(flow.forwardDelivered * forwardPrice)
    const left = flow.available - flow.forwardDelivered - flow.sold
    const delivered = accepted('pedido') ? Math.min(numbers.lote, left) : 0
    const indemnity =
      state.settings.luck && d.insurance ? Math.round(flow.lost * quote.open * INSURANCE_COVERAGE) : 0
    const stockLeft = Math.floor((left - delivered) * (1 - biz.stockLoss))
    const storage = Math.round(stockLeft * (biz.storageCost ?? 0))
    const freight = Math.round(
      (flow.sold + flow.forwardDelivered + delivered) * quote.close * (loc.freightRate ?? 0) * p.mods.freight,
    )
    const shortfall = flow.due - flow.forwardDelivered
    const forwardPenalty = Math.round(shortfall * forwardPrice * COMMODITY.forwardPenalty)

    // Os insumos saem do caixa quando a produção começa, mas só viram despesa quando ela é vendida ou se perde.
    const holdings = p.prev ?? startingHoldings(biz)
    const arrivingCost = (holdings.pipeline ?? [])
      .filter((h) => h.ready === round)
      .reduce((sum, h) => sum + (h.cost ?? h.units * biz.unitCost), 0)
    const costBase = (holdings.stockCost ?? holdings.stockUnits * biz.unitCost) + arrivingCost
    const unitBasis = flow.available > 0 ? costBase / flow.available : 0
    const kept = left - delivered
    const goods =
      flow.available > 0
        ? Math.round((flow.sold + flow.forwardDelivered + delivered + kept * biz.stockLoss) * unitBasis)
        : Math.round(costBase)

    return {
      op: {
        subscription: false,
        subscribersStart: 0,
        churn: 0,
        retained: 0,
        returning: 0,
        staff,
        capacity,
        demand: d.produce,
        costMult,
        available: flow.available,
        served: produced,
        unserved: Math.max(0, d.produce - produced),
        delivered,
        leftover: 0,
        stockLeft,
        goods,
        revenue,
        extraRevenue: Math.round(delivered * numbers.pedidoPrice) + indemnity,
        appFee: 0,
        sectorCosts: storage + freight + forwardPenalty,
        capex: inputs - goods,
        stockUnitValue: quote.close,
      },
      finish: (finance) => {
        const pipeline = [
          ...(start.pipeline ?? []).filter((h) => h.ready > round),
          ...(produced > 0 ? [{ ready: round + lag, units: produced, cost: inputs }] : []),
        ]
        const growing = pipeline.reduce((sum, h) => sum + (h.cost ?? h.units * biz.unitCost), 0)
        return {
          // Não há clientes: a reputação vem da venda antecipada entregue (ou não).
          serviceReputation: false,
          reputation: flow.due > 0 ? (shortfall > 0 ? COMMODITY.forwardFailReputation : COMMODITY.forwardReputation) : 0,
          assets: Math.round(growing + d.forward * (quote.open - quote.close)),
          team: {
            pipeline,
            stockCost: Math.round(finance.stockLeft * unitBasis),
            forwardUnits: d.forward,
            forwardPrice: d.forward > 0 ? quote.open : 0,
          },
          result: {
            commodity: {
              produced,
              inputs,
              readyRound: round + lag,
              harvested: flow.harvested,
              weatherLost: flow.lost,
              indemnity,
              forwardDue: flow.due,
              forwardDelivered: flow.forwardDelivered,
              forwardPrice,
              forwardPenalty,
              sold: flow.sold,
              premium: p.luck.viral,
              open: quote.open,
              close: quote.close,
              supplyFactor: quote.supplyFactor,
              storage,
              freight,
              forwardNew: d.forward,
            },
          },
        }
      },
    }
  },
}
