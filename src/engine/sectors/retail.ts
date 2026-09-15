import { calendarMonth } from '../calendar'
import { BUSINESSES, LOCATIONS, PRICE_RATIO_MAX, PRICE_RATIO_MIN, QUALITY, RETAIL, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import type { Modifiers } from '../events'
import { clamp } from '../rules'
import type { SectorRules } from '../sector'
import type { Decision, GameSettings, Quality, StockLot, TeamState } from '../types'

/** Procura do calendário (1 = mês normal) de um negócio num mês do ano (1 a 12). */
export function seasonIndex(biz: BusinessConfig, month: number): number {
  return biz.season?.[month - 1] ?? 1
}

/** Parte da mercadoria comprada no mês que dá para vender no mês: prateleira vazia não vende. */
export function sellThrough(biz: BusinessConfig): number {
  return biz.sellThrough ?? 1
}

/** Parte do estoque que sobrou do mês passado que dá para vender: metade do ritmo, mais a liquidação. */
export function leftoverSellThrough(biz: BusinessConfig, promo: number): number {
  return sellThrough(biz) * Math.min(1, RETAIL.leftoverPace + promo)
}

/** Vendas possíveis no mês com o estoque que sobrou e a compra do mês. */
export function sellableUnits(biz: BusinessConfig, leftover: number, bought: number, promo: number): number {
  return Math.floor(leftover * leftoverSellThrough(biz, promo)) + Math.floor(bought * sellThrough(biz))
}

/** Compra de mercadoria para vender `sales` unidades no mês, contando o que o estoque que sobrou ainda vende. */
export function purchaseToSell(biz: BusinessConfig, sales: number, leftover: number, promo: number): number {
  const fromLeftover = Math.floor(leftover * leftoverSellThrough(biz, promo))
  return Math.max(0, Math.ceil((sales - fromLeftover) / sellThrough(biz)))
}

/** Mercadoria nova que a loja precisa ter para vender `sales` unidades no mês. */
export function stockToSell(biz: BusinessConfig, sales: number): number {
  return Math.ceil(Math.max(0, sales) / sellThrough(biz))
}

/** Custo da mercadoria pela qualidade: entre marcas, a diferença de custo é menor que nos outros modos. */
export function retailCostMult(quality: Quality, mods: Pick<Modifiers, 'cost'>, green: boolean): number {
  return (1 + (QUALITY[quality].costMult - 1) * RETAIL.qualityCost) * mods.cost * (green ? GREEN.costMult : 1)
}

/** Parte da loja em liquidação: o estoque que sobrou do mês passado sobre toda a mercadoria do mês. */
export function clearanceShare(leftover: number, bought: number): number {
  const available = leftover + bought
  return available > 0 ? leftover / available : 0
}

/** Lotes do estoque no começo do mês, do mais antigo para o mais novo. */
export function stockLotsOf(
  team: Pick<TeamState, 'stockUnits' | 'stockCost' | 'stockLots'> | null,
  biz: BusinessConfig,
): StockLot[] {
  if (!team) return []
  if (team.stockLots) return team.stockLots.map((lot) => ({ ...lot }))
  return team.stockUnits > 0
    ? [{ units: team.stockUnits, cost: team.stockCost ?? team.stockUnits * biz.unitCost, age: 1 }]
    : []
}

const unitsOf = (lots: StockLot[]) => lots.reduce((sum, lot) => sum + lot.units, 0)
const valueOf = (lots: StockLot[]) => lots.reduce((sum, lot) => sum + lot.cost, 0)

/** Tira unidades dos lotes, do mais antigo para o mais novo, e devolve o custo do que saiu. */
function takeOldestFirst(lots: StockLot[], units: number): number {
  let left = units
  let cost = 0
  for (const lot of lots) {
    if (left <= 0) break
    const take = Math.min(lot.units, left)
    const part = lot.units > 0 ? (lot.cost * take) / lot.units : 0
    lot.units -= take
    lot.cost -= part
    cost += part
    left -= take
  }
  return cost
}

/** Furto e apreensão tiram unidades de todos os lotes na mesma proporção. */
function scaleLots(lots: StockLot[], units: number): StockLot[] {
  const total = unitsOf(lots)
  if (total <= 0 || units <= 0) return []
  if (units >= total) return lots
  const factor = units / total
  const scaled = lots.map((lot) => ({ units: Math.floor(lot.units * factor), cost: lot.cost * factor, age: lot.age }))
  let missing = units - unitsOf(scaled)
  for (let i = scaled.length - 1; missing > 0 && i >= 0; i--) {
    const add = Math.min(missing, lots[i].units - scaled[i].units)
    scaled[i].units += add
    missing -= add
  }
  return scaled.filter((lot) => lot.units > 0)
}

/** O que a equipe vê no formulário: calendário, estoque que sobrou, vendas possíveis e a liquidação. */
export interface RetailPreview {
  month: number
  season: number
  nextMonth: number
  nextSeason: number
  promo: number
  /** Estoque que sobrou do mês passado: unidades e valor pelo custo. */
  stockUnits: number
  stockValue: number
  /** Quanto esse estoque perde se continuar parado até o fim do mês. */
  agingRisk: number
  purchase: number
  /** Custo de cada unidade comprada no mês. */
  unitCost: number
  /** Parte da compra do mês que dá para vender e parte do estoque que sobrou (com a liquidação). */
  sellThrough: number
  leftoverSellThrough: number
  /** Vendas possíveis: do estoque que sobrou e no total. */
  leftoverSellable: number
  sellable: number
  /** Parte da loja em liquidação (0 sem liquidação). */
  clearance: number
}

export function retailPreview(
  team: TeamState | null,
  decision: Decision,
  round: number,
  settings: Pick<GameSettings, 'startMonth'>,
  mods: Pick<Modifiers, 'cost'>,
  green: boolean,
): RetailPreview {
  const biz = BUSINESSES[decision.business]
  const lots = stockLotsOf(team, biz)
  const stockUnits = unitsOf(lots)
  const month = calendarMonth(settings, round)
  const nextMonth = calendarMonth(settings, round + 1)
  const costMult = retailCostMult(decision.quality, mods, green)
  return {
    month,
    season: seasonIndex(biz, month),
    nextMonth,
    nextSeason: seasonIndex(biz, nextMonth),
    promo: decision.promo,
    stockUnits,
    stockValue: Math.round(valueOf(lots)),
    agingRisk: Math.round(valueOf(lots) * (1 - biz.stockLoss) * (biz.agingLoss ?? 0)),
    purchase: Math.round(decision.stock * biz.unitCost * costMult),
    unitCost: Math.round(biz.unitCost * costMult * 100) / 100,
    sellThrough: sellThrough(biz),
    leftoverSellThrough: leftoverSellThrough(biz, decision.promo),
    leftoverSellable: Math.floor(stockUnits * leftoverSellThrough(biz, decision.promo)),
    sellable: sellableUnits(biz, stockUnits, decision.stock, decision.promo),
    clearance: decision.promo > 0 ? clearanceShare(stockUnits, decision.stock) : 0,
  }
}

/**
 * Modo Varejo: a procura segue o calendário de cada negócio, a loja só vende parte da mercadoria que tem, o que
 * sobrou do mês passado vende primeiro mas na metade do ritmo, o que fica parado um mês inteiro perde valor e a
 * liquidação dá desconto no estoque que sobrou para ele voltar a vender.
 */
export const RETAIL_RULES: SectorRules = {
  prepare(p, month) {
    const biz = BUSINESSES[p.decision.business]
    const loc = LOCATIONS[p.decision.location]
    p.base *= seasonIndex(biz, calendarMonth(month.state.settings, month.round))
    // Liquidação: quanto mais da loja estiver em liquidação, mais o preço médio cai e mais clientes ela atrai.
    const share = p.decision.promo > 0 ? clearanceShare(p.prev?.stockUnits ?? 0, p.decision.stock) : 0
    if (share > 0) {
      const ratio = clamp(
        (p.decision.price * (1 - p.decision.promo * share)) / biz.refPrice,
        PRICE_RATIO_MIN,
        PRICE_RATIO_MAX,
      )
      p.attr.price = Math.pow(
        ratio,
        -loc.priceSensitivity * (biz.priceSensitivity ?? 1) * p.mods.elasticity * month.pace.elasticity,
      )
      p.attraction = p.attr.price * p.attr.quality * p.attr.marketing * p.attr.reputation
    }
  },

  settle(ctx) {
    const { p, month, d, biz, start, strike, numbers, rawDemand, accepted } = ctx
    const green = accepted('sustentavel')
    const costMult = retailCostMult(d.quality, p.mods, green)
    const calendar = calendarMonth(month.state.settings, month.round)

    // Estoque: os lotes que sobraram do mês passado vêm antes; a compra do mês entra como o lote mais novo
    const lots = stockLotsOf(start, biz)
    const startUnits = unitsOf(lots)
    const startValue = valueOf(lots)
    const purchase = Math.round(d.stock * biz.unitCost * costMult)
    const bought: StockLot = { units: d.stock, cost: purchase, age: 0 }
    if (d.stock > 0) lots.push(bought)

    // Vendas: até a procura, o atendimento e o que dá para vender. O que sobrou vende primeiro, na metade do ritmo
    // (a liquidação acelera); a compra do mês vende no ritmo normal.
    const staff = p.luck.sick ? d.employees - 1 : d.employees
    const capacity = Math.floor(
      staff *
        biz.capacityPerEmployee *
        QUALITY[d.quality].capacityMult *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1),
    )
    const demand = Math.round(rawDemand)
    const available = startUnits + d.stock
    const leftoverSellable = Math.floor(startUnits * leftoverSellThrough(biz, d.promo))
    const sellable = leftoverSellable + Math.floor(d.stock * sellThrough(biz))
    const served = Math.floor(Math.min(demand, capacity, sellable))
    const fromLeftover = Math.min(served, leftoverSellable)
    let soldCost = takeOldestFirst(lots.slice(0, lots.length - (d.stock > 0 ? 1 : 0)), fromLeftover)
    soldCost += takeOldestFirst([bought], served - fromLeftover)
    const delivered = accepted('pedido')
      ? Math.floor(Math.min(numbers.lote, Math.max(0, capacity - served), Math.max(0, available - served)))
      : 0
    soldCost += takeOldestFirst(lots, delivered)

    // Liquidação: desconto só nas vendas do estoque que sobrou do mês passado
    const promoUnits = d.promo > 0 ? fromLeftover : 0
    const promoCost = promoUnits * d.price * d.promo

    // Perda do mês (validade e quebra) e estoque parado: do que já estava na loja e continua sem vender, uma parte
    // sai de moda, vence ou estraga e vai para o lixo.
    let lostUnits = 0
    let lostCost = 0
    let oldUnits = 0
    let staleUnits = 0
    let writeDown = 0
    for (const lot of lots) {
      if (lot.units <= 0) continue
      const kept = Math.round(lot.units * (1 - biz.stockLoss))
      const lostPart = (lot.cost * (lot.units - kept)) / lot.units
      lostUnits += lot.units - kept
      lostCost += lostPart
      lot.cost -= lostPart
      lot.units = kept
      if (lot.age >= 1 && kept > 0) {
        const stale = Math.round(kept * (biz.agingLoss ?? 0))
        const stalePart = (lot.cost * stale) / kept
        staleUnits += stale
        writeDown += stalePart
        lot.cost -= stalePart
        lot.units = kept - stale
        oldUnits += lot.units
      }
    }
    const remaining = lots.filter((lot) => lot.units > 0).map((lot) => ({ ...lot, age: lot.age + 1 }))
    const stockLeft = unitsOf(remaining)
    const stockValue = valueOf(remaining)
    const goods = Math.round(soldCost + lostCost + writeDown)

    return {
      op: {
        subscription: false,
        subscribersStart: 0,
        churn: 0,
        retained: 0,
        returning: 0,
        staff,
        capacity,
        demand,
        costMult,
        available,
        served,
        unserved: Math.max(0, demand - served),
        delivered,
        leftover: available - served - delivered,
        stockLeft,
        goods,
        revenue: Math.round((served * d.price - promoCost) * (accepted('promocao') ? PROMO.priceMult : 1)),
        extraRevenue: Math.round(delivered * numbers.pedidoPrice),
        appFee: 0,
        sectorCosts: 0,
        // A mercadoria sai do caixa na compra, mas só vira despesa quando é vendida, se perde ou fica parada.
        capex: purchase - goods,
        stockUnitValue: stockLeft > 0 ? stockValue / stockLeft : 0,
      },
      finish: (finance) => {
        const kept = scaleLots(remaining, finance.stockLeft)
        const value = valueOf(kept)
        const averageStock = (startValue + value) / 2
        const sold = served + delivered
        return {
          team: {
            stockLots: kept.map((lot) => ({ units: lot.units, cost: Math.round(lot.cost * 100) / 100, age: lot.age })),
            stockCost: Math.round(value),
          },
          result: {
            retail: {
              month: calendar,
              season: seasonIndex(biz, calendar),
              promo: d.promo,
              startUnits,
              bought: d.stock,
              purchase,
              sellable,
              sold,
              soldCost: Math.round(soldCost),
              promoUnits,
              promoCost: Math.round(promoCost),
              lostUnits,
              lostCost: Math.round(lostCost),
              oldUnits,
              staleUnits,
              writeDown: Math.round(writeDown),
              stockUnits: finance.stockLeft,
              stockValue: Math.round(value),
              turnover: averageStock > 0 ? Math.round((soldCost / averageStock) * 100) / 100 : 0,
              daysOfStock:
                sold > 0
                  ? Math.min(RETAIL.maxDays, Math.round((finance.stockLeft * 30) / sold))
                  : finance.stockLeft > 0
                    ? RETAIL.maxDays
                    : 0,
            },
          },
        }
      },
    }
  },
}
