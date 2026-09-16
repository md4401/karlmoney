import { BUSINESSES, ECONOMY, QUALITY, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import { chainCapacity, chainInputUnits, clamp } from '../rules'
import type { Month, Prepared, SectorRules } from '../sector'
import type { Decision, ProductId, ProductTrade, TeamState } from '../types'

/** Produto que a empresa vende no mercado entre equipes (undefined nas lojas, que vendem para os clientes). */
export function productOf(biz: BusinessConfig): ProductId | undefined {
  return biz.chainOutput
}

/** Preços do fornecedor e do comprador de fora, sempre disponíveis como reserva. */
export function externalPrices(product: ProductId): { buy: number; sell: number } {
  const reference = ECONOMY.reference[product]
  return {
    buy: Math.round(reference * ECONOMY.externalBuy * 100) / 100,
    sell: Math.round(reference * ECONOMY.externalSell * 100) / 100,
  }
}

/** Insumo com que a empresa nova começa (o custo dele está no investimento inicial). */
export function startingInput(biz: BusinessConfig): { units: number; cost: number; arrived: number } {
  const units = biz.chainInput ? (biz.startInput ?? 0) : 0
  return { units, cost: Math.round(units * (biz.chainInput ? ECONOMY.reference[biz.chainInput] : 0)), arrived: 0 }
}

/** Insumo que a equipe tem no começo do mês, com o que chega da compra do mês passado. */
export function inputAvailable(team: TeamState | null, biz: BusinessConfig): { units: number; cost: number; arrived: number } {
  if (!biz.chainInput) return { units: 0, cost: 0, arrived: 0 }
  if (!team) return startingInput(biz)
  return {
    units: chainInputUnits(team),
    cost: (team.inputCost ?? 0) + (team.incoming?.cost ?? 0),
    arrived: team.incoming?.units ?? 0,
  }
}

/** Quanto a equipe consegue ofertar: o que ela produz no mês (a fábrica só produz com insumo). */
export function offerLimit(team: TeamState | null, biz: BusinessConfig, employees: number, quality: Decision['quality']): number {
  if (!biz.chainOutput) return 0
  const capacity = chainCapacity(biz, employees, quality)
  return biz.chainInput ? Math.min(capacity, inputAvailable(team, biz).units) : capacity
}

/** O que a equipe vê no formulário: produção, insumo e os preços do mercado e dos parceiros de fora. */
export interface EconomyPreview {
  /** Produto que a empresa vende no mercado entre equipes e insumo que ela compra (com os nomes das telas). */
  product?: ProductId
  input?: ProductId
  productLabel?: string
  inputLabel?: string
  consumer: boolean
  /** Produção (ou atendimento) do mês e quanto dá para ofertar: a fábrica só produz com insumo. */
  capacity: number
  canOffer: number
  /** Insumo em estoque, o que chegou agora da compra do mês passado e quanto custou cada unidade. */
  inputUnits: number
  arrived: number
  inputAvgCost: number
  /** Preço de referência do produto e do insumo, e os preços de fora (venda e compra). */
  reference: number
  inputReference: number
  sellExternal: number
  buyExternal: number
  /** Quanto a compra deste mês pode custar (tudo pelo preço máximo). */
  purchaseMax: number
}

/** Prévia do mês para o formulário da equipe. */
export function economyPreview(team: TeamState | null, decision: Decision, raise = false): EconomyPreview {
  const biz = BUSINESSES[decision.business]
  const capacity = chainCapacity(biz, decision.employees, decision.quality, raise ? RAISE.capacityMult : 1)
  const stock = inputAvailable(team, biz)
  const product = biz.chainOutput
  const input = biz.chainInput
  return {
    product,
    input,
    productLabel: product ? ECONOMY.label[product] : undefined,
    inputLabel: input ? ECONOMY.label[input] : undefined,
    consumer: biz.consumer === true,
    capacity,
    canOffer: product ? (input ? Math.min(capacity, stock.units) : capacity) : 0,
    inputUnits: stock.units,
    arrived: stock.arrived,
    inputAvgCost: stock.units > 0 ? Math.round((stock.cost / stock.units) * 100) / 100 : 0,
    reference: product ? ECONOMY.reference[product] : 0,
    inputReference: input ? ECONOMY.reference[input] : 0,
    sellExternal: product ? externalPrices(product).sell : 0,
    buyExternal: input ? externalPrices(input).buy : 0,
    purchaseMax: Math.round(decision.order * decision.maxPrice),
  }
}

/** O que cada equipe negociou no mês (guardado na etapa de mercado e usado no fechamento dela). */
interface TeamTrade {
  capacity: number
  offered: number
  soldTeams: number
  soldExternal: number
  revenue: number
  ordered: number
  boughtTeams: number
  boughtExternal: number
  cost: number
}

const TRADES = new WeakMap<Month, Record<string, TeamTrade>>()

const empty = (capacity: number): TeamTrade => ({
  capacity,
  offered: 0,
  soldTeams: 0,
  soldExternal: 0,
  revenue: 0,
  ordered: 0,
  boughtTeams: 0,
  boughtExternal: 0,
  cost: 0,
})

/** Preço que a equipe pede (ou paga), sempre dentro dos limites do produto. */
function limitPrice(price: number, product: ProductId): number {
  const reference = ECONOMY.reference[product]
  return clamp(price, reference * ECONOMY.minPriceRatio, reference * ECONOMY.maxPriceRatio)
}

/**
 * Modo Economia completa: as equipes compram e vendem umas das outras. Quem oferta mais barato vende primeiro, quem
 * paga mais compra primeiro, o negócio sai pelo preço de quem vende, o que sobra vai para o comprador de fora e o que
 * falta vem do fornecedor de fora. A compra chega no mês seguinte.
 */
export const ECONOMY_RULES: SectorRules = {
  market(month, prepared) {
    const trades: Record<string, TeamTrade> = {}
    const summary: Partial<Record<ProductId, ProductTrade>> = {}

    for (const p of prepared) {
      const biz = BUSINESSES[p.decision.business]
      const staff = Math.max(1, p.luck.sick ? p.decision.employees - 1 : p.decision.employees)
      // A mesma capacidade que o fechamento vai usar: doente, aumento aceito e greve de quem recusou.
      const raise = month.dilemma === 'aumento' && p.accepted ? RAISE.capacityMult : 1
      const strike =
        month.dilemma === 'aumento' && !p.accepted && p.dilemmaRoll < RAISE.strikeChance ? RAISE.strikeCapacity : 1
      trades[p.ref.id] = empty(chainCapacity(biz, staff, p.decision.quality, raise * strike))
    }

    for (const product of Object.keys(ECONOMY.reference) as ProductId[]) {
      const external = externalPrices(product)
      // Quem vende mais barato vende primeiro; quem paga mais compra primeiro (empate: pela ordem das equipes).
      const sellers = prepared
        .filter((p) => BUSINESSES[p.decision.business].chainOutput === product && p.decision.offer > 0)
        .map((p) => ({ p, left: sellable(p, trades), price: limitPrice(p.decision.minPrice, product) }))
        .filter((s) => s.left > 0)
        .sort((a, b) => a.price - b.price || a.p.ref.id.localeCompare(b.p.ref.id))
      const buyers = prepared
        .filter((p) => BUSINESSES[p.decision.business].chainInput === product && p.decision.order > 0)
        .map((p) => ({ p, left: p.decision.order, price: limitPrice(p.decision.maxPrice, product) }))
        .sort((a, b) => b.price - a.price || a.p.ref.id.localeCompare(b.p.ref.id))
      for (const s of sellers) trades[s.p.ref.id].offered = s.left
      for (const b of buyers) trades[b.p.ref.id].ordered = b.left

      const offered = sellers.reduce((sum, s) => sum + s.left, 0)
      const ordered = buyers.reduce((sum, b) => sum + b.left, 0)
      let traded = 0
      let paid = 0

      for (const buyer of buyers) {
        for (const seller of sellers) {
          if (buyer.left <= 0) break
          if (seller.left <= 0 || seller.price > buyer.price) continue
          const units = Math.min(buyer.left, seller.left)
          const value = Math.round(units * seller.price)
          buyer.left -= units
          seller.left -= units
          traded += units
          paid += value
          const sell = trades[seller.p.ref.id]
          sell.soldTeams += units
          sell.revenue += value
          const buy = trades[buyer.p.ref.id]
          buy.boughtTeams += units
          buy.cost += value
        }
      }

      // O que sobrou vai para o comprador de fora; o que faltou vem do fornecedor de fora (se o preço couber).
      let toExternal = 0
      let fromExternal = 0
      for (const seller of sellers) {
        if (seller.left <= 0) continue
        const t = trades[seller.p.ref.id]
        toExternal += seller.left
        t.soldExternal += seller.left
        t.revenue += Math.round(seller.left * external.sell)
      }
      for (const buyer of buyers) {
        // O fornecedor de fora só entra se a equipe aceitar pagar o preço dele.
        if (buyer.left <= 0 || buyer.price < external.buy) continue
        const t = trades[buyer.p.ref.id]
        fromExternal += buyer.left
        t.boughtExternal += buyer.left
        t.cost += Math.round(buyer.left * external.buy)
      }

      if (offered > 0 || ordered > 0) {
        summary[product] = {
          offered,
          ordered,
          traded,
          price: traded > 0 ? Math.round((paid / traded) * 100) / 100 : ECONOMY.reference[product],
          toExternal,
          fromExternal,
          externalBuy: external.buy,
          externalSell: external.sell,
        }
      }
    }

    TRADES.set(month, trades)
    month.market.trades = summary
  },

  settle(ctx) {
    const { p, month, d, biz, start, numbers, rawDemand, accepted } = ctx
    const trade = TRADES.get(month)?.[p.ref.id] ?? empty(chainCapacity(biz, d.employees, d.quality))
    const green = accepted('sustentavel')
    const costMult = QUALITY[d.quality].costMult * p.mods.cost * (green ? GREEN.costMult : 1)
    const staff = p.luck.sick ? d.employees - 1 : d.employees

    // Insumo: a empresa nova começa com o estoque do negócio; depois entra o que chegou da compra do mês passado.
    const stock = p.prev === null ? startingInput(biz) : inputAvailable(start, biz)
    const avgCost = stock.units > 0 ? stock.cost / stock.units : ECONOMY.reference[biz.chainInput ?? 'graos']

    // Compra do mês: sai do caixa agora e chega no mês seguinte.
    const bought = trade.boughtTeams + trade.boughtExternal
    const incoming = { units: bought, cost: trade.cost }

    const sold = trade.soldTeams + trade.soldExternal
    const consumer = biz.consumer === true
    const capacity = trade.capacity
    // A loja vende para os clientes da cidade; a fazenda e a fábrica vendem o que ofertaram no mercado.
    const demand = consumer ? Math.round(rawDemand) : sold
    const served = consumer ? Math.min(demand, capacity, stock.units) : sold
    const produced = consumer ? 0 : sold
    const used = consumer ? served : biz.chainInput ? produced : 0
    const inputUsed = Math.round(used * avgCost)
    const remaining = Math.max(0, stock.units - used)
    const left = Math.floor(remaining * (1 - ECONOMY.inputLoss))
    const inputLost = Math.round((remaining - left) * avgCost)
    const inputLeftCost = Math.round(left * avgCost)

    const priceMult = accepted('promocao') ? PROMO.priceMult : 1
    const delivered = consumer && accepted('pedido') ? Math.min(numbers.lote, Math.max(0, Math.min(capacity, stock.units) - served)) : 0
    const deliveredCost = Math.round(delivered * avgCost)
    // Produção e operação: a fazenda paga o custo do que produz; a loja, o custo de cada unidade vendida.
    const running = Math.round((consumer ? served + delivered : produced) * biz.unitCost * costMult)
    const revenue = consumer ? Math.round(served * d.price * priceMult) : trade.revenue

    return {
      op: {
        subscription: false,
        subscribersStart: 0,
        churn: 0,
        retained: 0,
        returning: 0,
        staff,
        capacity: consumer ? Math.min(capacity, stock.units) : capacity,
        demand,
        costMult,
        available: consumer ? stock.units : capacity,
        served,
        unserved: Math.max(0, demand - served),
        delivered,
        leftover: 0,
        stockLeft: 0,
        goods: inputUsed + deliveredCost + inputLost + running,
        revenue,
        extraRevenue: Math.round(delivered * numbers.pedidoPrice),
        appFee: 0,
        sectorCosts: 0,
        // A compra do mês sai do caixa agora, mesmo chegando só no mês seguinte; o insumo usado já saiu do caixa
        // quando foi comprado, então volta aqui para não ser descontado duas vezes.
        capex: trade.cost - inputUsed - deliveredCost - inputLost,
        stockUnitValue: 0,
      },
      finish: () => ({
        // Fazenda e fábrica não atendem clientes: a reputação delas vem de vender para as outras equipes.
        serviceReputation: consumer,
        reputation: consumer ? 0 : reputationFromMarket(trade),
        assets: inputLeftCost + incoming.cost,
        team: {
          inputUnits: left,
          inputCost: inputLeftCost,
          incoming,
        },
        result: {
          economy: {
            product: biz.chainOutput,
            input: biz.chainInput,
            offered: trade.offered,
            soldTeams: trade.soldTeams,
            soldExternal: trade.soldExternal,
            marketRevenue: trade.revenue,
            marketPrice: sold > 0 ? Math.round((trade.revenue / sold) * 100) / 100 : 0,
            ordered: trade.ordered,
            boughtTeams: trade.boughtTeams,
            boughtExternal: trade.boughtExternal,
            purchaseCost: trade.cost,
            arriving: bought,
            arrived: stock.arrived,
            inputUsed: used,
            inputLost: remaining - left,
            inputLeft: left,
            produced,
            capacity,
          },
        },
      }),
    }
  },
}

/** Quanto a equipe ainda pode ofertar: o que ela produz no mês (a fábrica, só com insumo). */
function sellable(p: Prepared, trades: Record<string, TeamTrade>): number {
  const biz = BUSINESSES[p.decision.business]
  const capacity = trades[p.ref.id]?.capacity ?? 0
  const limit = biz.chainInput ? Math.min(capacity, inputAvailable(p.prev, biz).units) : capacity
  return Math.max(0, Math.min(p.decision.offer, limit))
}

/** Vender tudo para as outras equipes dá reputação; ter que entregar para o comprador de fora tira. */
function reputationFromMarket(trade: TeamTrade): number {
  const sold = trade.soldTeams + trade.soldExternal
  if (sold <= 0) return 0
  if (trade.soldExternal === 0) return 2
  return trade.soldExternal > trade.soldTeams ? -2 : 0
}
