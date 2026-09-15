import { CRIME, DELIVERY_APPS, QUALITY } from './config'
import { GREEN, PROMO, RAISE } from './dilemmas'
import { churnRate } from './rules'
import type { Operation, SettleContext } from './sector'

/**
 * Atendimento, estoque e receita do mês pelas regras gerais. `returning` são clientes que já eram da equipe e
 * voltam sem disputar a concorrência (entram na procura).
 */
export function operate(ctx: SettleContext, returning = 0): Operation {
  const { p, month, d, biz, start, strike, numbers, rawDemand, accepted } = ctx
  const { state } = month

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
    (strike ? RAISE.strikeCapacity : 1) *
    (p.raid ? CRIME.raidCapacity : 1)
  const capacity = Math.floor(staff * biz.capacityPerEmployee * capacityMult)
  const demand = Math.round(rawDemand) + retained + returning
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
  const available = biz.hasStock ? start.stockUnits + d.stock : Infinity
  const served = Math.floor(Math.min(demand, capacity, available))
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
  const stockLeft = biz.hasStock ? Math.floor(leftover * (1 - (month.mechanics.spoilage ? 1 : biz.stockLoss))) : 0
  const goods = biz.hasStock
    ? Math.round(d.stock * biz.unitCost * costMult)
    : Math.round((served + delivered) * biz.unitCost * costMult)
  const revenue = Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1))
  const extraRevenue = Math.round(delivered * numbers.pedidoPrice)
  const appFee = Math.round(revenue * p.appShare * Math.max(0, DELIVERY_APPS.fee + p.mods.appFeeAdd))

  return {
    subscription,
    subscribersStart,
    churn,
    retained,
    returning,
    staff,
    capacity,
    demand,
    costMult,
    available,
    served,
    unserved,
    delivered,
    leftover,
    stockLeft,
    goods,
    revenue,
    extraRevenue,
    appFee,
    sectorCosts: 0,
    capex: 0,
  }
}
