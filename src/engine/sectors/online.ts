import { BUSINESSES, ONLINE, START_REPUTATION, type BusinessConfig } from '../config'
import { operate } from '../operation'
import { clamp, marketingAttraction } from '../rules'
import type { SectorRules } from '../sector'
import type { Quality, TeamState } from '../types'

/** Preço dos anúncios no mês (1 = normal), pelo gasto médio das empresas com anúncios. */
export function adIndex(averageSpend: number): number {
  return clamp(Math.sqrt(Math.max(0, averageSpend) / ONLINE.refAdSpend), ONLINE.minAdIndex, ONLINE.maxAdIndex)
}

/** Parte dos atendidos do mês anterior que volta a comprar sem anúncio. */
export function returnRate(biz: BusinessConfig, reputation: number, quality: Quality): number {
  if (!biz.repeatRate) return 0
  return clamp(biz.repeatRate * (0.8 + reputation / 250) * ONLINE.qualityReturn[quality], 0, ONLINE.maxReturnRate)
}

/** Clientes do mês anterior que devem voltar neste mês. */
export function returningCustomers(
  biz: BusinessConfig,
  team: Pick<TeamState, 'customers' | 'reputation'> | null,
  quality: Quality,
): number {
  return Math.round((team?.customers ?? 0) * returnRate(biz, team?.reputation ?? START_REPUTATION, quality))
}

/** Parte das vendas que fica com a plataforma, com os eventos. */
export function platformFeeRate(biz: BusinessConfig, feeAdd = 0): number {
  return biz.platformFee === undefined ? 0 : clamp(biz.platformFee + feeAdd, 0, 0.9)
}

/**
 * Modo Online: os anúncios ficam mais caros quando todas as empresas anunciam, lojas diferentes disputam os mesmos
 * compradores, parte dos clientes volta sem anúncio e a plataforma fica com parte das vendas.
 */
export const ONLINE_RULES: SectorRules = {
  market(month, prepared) {
    const spend = prepared.length ? prepared.reduce((sum, p) => sum + p.decision.marketing, 0) / prepared.length : 0
    const index = adIndex(spend)
    month.market.adSpend = spend
    month.market.adIndex = index
    for (const p of prepared) {
      const biz = BUSINESSES[p.decision.business]
      p.attr.marketing = marketingAttraction(
        true,
        p.mktEffective / (index * p.mods.adPrice),
        p.mods.marketing,
        biz.organicReach,
      )
      p.attraction = p.attr.price * p.attr.quality * p.attr.marketing * p.attr.reputation
    }
  },

  group: (p) => BUSINESSES[p.decision.business].market ?? p.decision.business,

  settle(ctx) {
    const { p, d, biz, start, month } = ctx
    const returning = returningCustomers(biz, start, d.quality)
    const op = operate(ctx, returning)
    const platformFee = Math.round(op.revenue * platformFeeRate(biz, p.mods.platformFeeAdd))
    const adRevenue = Math.round(op.served * (biz.adRevenue ?? 0) * p.mods.adRevenue)
    op.sectorCosts += platformFee
    op.extraRevenue += adRevenue
    return {
      op,
      finish: () => {
        const returned = Math.min(returning, op.served)
        const newCustomers = op.served - returned
        return {
          reputation: biz.slowDelivery && d.quality !== 'premium' && op.served > 0 ? ONLINE.slowDeliveryRating : 0,
          team: { customers: op.served },
          result: {
            online: {
              returning: returned,
              newCustomers,
              costPerCustomer: newCustomers > 0 ? Math.round((100 * d.marketing) / newCustomers) / 100 : 0,
              adIndex: (month.market.adIndex ?? 1) * p.mods.adPrice,
              adSpend: Math.round(month.market.adSpend ?? 0),
              platformFee,
              adRevenue,
            },
          },
        }
      },
    }
  },
}
