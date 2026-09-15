import { BUSINESSES, INDUSTRY, LOCATIONS, QUALITY, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import type { Modifiers } from '../events'
import { bulkDiscount, factoryCapacity, spaceCost } from '../rules'
import type { SectorRules } from '../sector'
import type { Decision, TeamState } from '../types'

/** Preço da matéria-prima por unidade: qualidade, eventos, local, dilema e desconto da compra grande. */
export function rawPrice(
  decision: Decision,
  mods: Pick<Modifiers, 'cost'>,
  green: boolean,
): { price: number; discount: number } {
  const biz = BUSINESSES[decision.business]
  const discount = bulkDiscount(biz, decision.stock)
  const price =
    (biz.rawCost ?? 0) *
    QUALITY[decision.quality].costMult *
    mods.cost *
    (LOCATIONS[decision.location].inputCost ?? 1) *
    (green ? GREEN.costMult : 1) *
    (1 - discount)
  return { price, discount }
}

/** Máquinas do mês: compra pelo preço do mês e venda de usadas pela metade do preço de uma nova. */
export function machineTrade(biz: BusinessConfig, before: number, after: number, priceMult = 1) {
  const price = Math.round((biz.machinePrice ?? 0) * priceMult)
  const bought = Math.max(0, after - before)
  const sold = Math.max(0, before - after)
  return { price, bought, sold, cash: bought * price - Math.round(sold * (biz.machinePrice ?? 0) * INDUSTRY.resale) }
}

/** O que a equipe vê no formulário: máquinas, capacidade, matéria-prima e energia. */
export interface IndustryPreview {
  machinesBefore: number
  machines: number
  machinePrice: number
  /** Dinheiro das máquinas no mês (positivo: compra; negativo: venda). */
  machineSpend: number
  workerCapacity: number
  machineCapacity: number
  capacity: number
  rawStock: number
  rawAvailable: number
  bulkDiscount: number
  rawPrice: number
  rawPurchase: number
  /** Próxima faixa de desconto da compra grande (null se já está na maior). */
  nextTier: { units: number; discount: number } | null
  finishedStock: number
  produced: number
  energy: number
}

export function industryPreview(
  team: TeamState | null,
  decision: Decision,
  mods: Modifiers,
  dilemma: { raise: boolean; green: boolean },
): IndustryPreview {
  const biz = BUSINESSES[decision.business]
  const machinesBefore = team?.machines ?? biz.startMachines ?? 0
  const trade = machineTrade(biz, machinesBefore, decision.machines, mods.machinePrice)
  const cap = factoryCapacity(biz, decision.employees, decision.machines, decision.quality)
  const workerCapacity = Math.floor(cap.workers * (dilemma.raise ? RAISE.capacityMult : 1) * mods.production)
  const machineCapacity = Math.floor(cap.machines * mods.production)
  const capacity = Math.min(workerCapacity, machineCapacity)
  const { price, discount } = rawPrice(decision, mods, dilemma.green)
  const rawStock = team?.rawUnits ?? 0
  const rawAvailable = rawStock + decision.stock
  const produced = Math.min(decision.produce, capacity, rawAvailable)
  const next = [...INDUSTRY.bulkTiers].reverse().find((t) => decision.stock < t.from * biz.baseDemand)
  return {
    machinesBefore,
    machines: decision.machines,
    machinePrice: trade.price,
    machineSpend: trade.cash,
    workerCapacity,
    machineCapacity,
    capacity,
    rawStock,
    rawAvailable,
    bulkDiscount: discount,
    rawPrice: price,
    rawPurchase: Math.round(decision.stock * price),
    nextTier: next ? { units: next.from * biz.baseDemand, discount: next.discount } : null,
    finishedStock: team?.stockUnits ?? 0,
    produced,
    energy: Math.round(produced * biz.unitCost * mods.energy * (dilemma.green ? GREEN.costMult : 1)),
  }
}

/**
 * Modo Indústria: a fábrica compra matéria-prima (com desconto em compra grande), produz até o que funcionários e
 * máquinas conseguem e vende no atacado. O desconto por volume traz pedidos grandes, que pagam menos por unidade.
 */
export const INDUSTRY_RULES: SectorRules = {
  settle(ctx) {
    const { p, month, d, biz, loc, start, accepted, strike, numbers, rawDemand } = ctx
    const green = accepted('sustentavel')

    // Máquinas (a fábrica nova já começa com as máquinas do negócio)
    const before = start.machines ?? biz.startMachines ?? 0
    const trade = machineTrade(biz, before, d.machines, p.mods.machinePrice)
    const book = start.machineValue ?? before * (biz.machinePrice ?? 0)
    const soldBook = before > 0 ? (book * trade.sold) / before : 0
    const wear = (book - soldBook) * INDUSTRY.machineDepreciation
    const machineValue = Math.round(book - soldBook - wear + trade.bought * trade.price)

    // Matéria-prima: o custo entra no estoque e vira despesa quando é usada (ou se perde)
    const raw = rawPrice(d, p.mods, green)
    const purchase = Math.round(d.stock * raw.price)
    const rawBefore = start.rawUnits ?? 0
    const rawAvailable = rawBefore + d.stock
    const rawBase = (start.rawCost ?? rawBefore * (biz.rawCost ?? 0)) + purchase
    const rawAvg = rawAvailable > 0 ? rawBase / rawAvailable : 0

    // Produção: o menor valor entre funcionários e máquinas, até a matéria-prima que houver
    const staff = p.luck.sick ? d.employees - 1 : d.employees
    const cap = factoryCapacity(biz, staff, d.machines, d.quality)
    const workerCapacity = Math.floor(
      cap.workers *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1) *
        p.mods.production,
    )
    const machineCapacity = Math.floor(cap.machines * p.mods.production)
    const capacity = Math.min(workerCapacity, machineCapacity)
    const produced = Math.min(d.produce, capacity, rawAvailable)
    const energy = Math.round(produced * biz.unitCost * p.mods.energy * (green ? GREEN.costMult : 1))
    const rawUsed = Math.round(produced * rawAvg)
    const rawRemaining = rawAvailable - produced
    const rawLeft = Math.floor(rawRemaining * (1 - (biz.rawLoss ?? 0)))
    const rawLost = Math.round((rawRemaining - rawLeft) * rawAvg)

    // Vendas no atacado: pedidos normais e pedidos grandes com o desconto por volume
    const regular = Math.round(rawDemand)
    const big = Math.round(regular * d.volumeDiscount * INDUSTRY.bigBuyers)
    const demand = regular + big
    const available = start.stockUnits + produced
    const served = Math.floor(Math.min(demand, available))
    const bigServed = demand > 0 ? Math.round((served * big) / demand) : 0
    const priceMult = accepted('promocao') ? PROMO.priceMult : 1
    const revenue =
      Math.round((served - bigServed) * d.price * priceMult) +
      Math.round(bigServed * d.price * priceMult * (1 - d.volumeDiscount))
    const delivered = accepted('pedido') ? Math.floor(Math.min(numbers.lote, available - served)) : 0
    const stockLeft = Math.floor((available - served - delivered) * (1 - biz.stockLoss))
    const goods = rawUsed + rawLost + energy

    // Custo de cada unidade produzida (só para o relatório)
    const salaries =
      d.employees * biz.salary * p.mods.salary * month.pace.cost * (accepted('aumento') ? RAISE.salaryMult : 1)
    const rent = spaceCost(biz, loc) * p.mods.rent * month.pace.cost
    const unitCost = produced > 0 ? Math.round(((rawUsed + energy + salaries + rent + wear) / produced) * 100) / 100 : 0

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
        costMult: QUALITY[d.quality].costMult * p.mods.cost * (green ? GREEN.costMult : 1),
        available,
        served,
        unserved: demand - served,
        delivered,
        leftover: 0,
        stockLeft,
        goods,
        revenue,
        extraRevenue: Math.round(delivered * numbers.pedidoPrice),
        appFee: 0,
        sectorCosts: 0,
        capex: purchase - rawUsed - rawLost + trade.cash,
        stockUnitValue: rawAvg + biz.unitCost,
      },
      finish: () => ({
        assets: machineValue + Math.round(rawLeft * rawAvg),
        team: { machines: d.machines, machineValue, rawUnits: rawLeft, rawCost: Math.round(rawLeft * rawAvg) },
        result: {
          industry: {
            machines: d.machines,
            machinesBought: trade.bought,
            machinesSold: trade.sold,
            machineCash: trade.cash,
            machineValue,
            workerCapacity,
            machineCapacity,
            rawBought: d.stock,
            bulkDiscount: raw.discount,
            rawPrice: Math.round(raw.price * 100) / 100,
            rawUsed: produced,
            rawLeft,
            produced,
            energy,
            unitCost,
            volumeDiscount: d.volumeDiscount,
            bigDemand: big,
            bigServed,
          },
        },
      }),
    }
  },
}
