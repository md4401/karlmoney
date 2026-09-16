import { BUSINESSES, CONSTRUCTION, LOCATIONS, QUALITY, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import type { Modifiers } from '../events'
import { operate } from '../operation'
import {
  buildCapacity,
  buildLag,
  clamp,
  financingRate,
  propertyCount,
  propertyPriceNow,
  startingProperties,
  unitsInProgress,
} from '../rules'
import type { SectorRules, SectorSettle, SettleContext } from '../sector'
import type { BuildProject, Decision, GameSettings, PropertyLot, Quality, TeamState } from '../types'

const sum = <T>(items: T[], pick: (item: T) => number) => items.reduce((total, item) => total + pick(item), 0)

/** Aluguel de imóveis e imobiliária: parte dos inquilinos (ou contratos) que sai no mês. */
export function tenantChurn(biz: BusinessConfig, quality: Quality, priceRatio: number, churnMod = 1): number {
  return clamp(
    (biz.churn ?? 0) *
      CONSTRUCTION.qualityChurn[quality] *
      clamp(priceRatio, 0.6, 2) ** CONSTRUCTION.churnPriceExp *
      churnMod,
    CONSTRUCTION.minChurn,
    CONSTRUCTION.maxChurn,
  )
}

/** Funcionários trabalhando e o que eles dão conta no mês. */
function staffCapacity({ p, d, biz, strike, accepted }: SettleContext): { staff: number; capacity: number } {
  const staff = p.luck.sick ? d.employees - 1 : d.employees
  return {
    staff,
    capacity: Math.floor(
      staff *
        biz.capacityPerEmployee *
        QUALITY[d.quality].capacityMult *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1),
    ),
  }
}

/** Salários a mais (premium) ou a menos (econômica) pela qualidade. */
function qualityPay({ p, month, d, biz }: SettleContext): number {
  return Math.round(
    d.employees * biz.salary * p.mods.salary * month.pace.cost * (CONSTRUCTION.qualitySalary[d.quality] - 1),
  )
}

/** O que a equipe vê no formulário: juros do mês e a situação de obras, imóveis ou contratos. */
export interface ConstructionPreview {
  /** Juros do financiamento no mês (ao mês) e o efeito deles na procura (1 = nenhum). */
  rate: number
  demandMult: number
  builder?: {
    /** Casas prontas para vender (as do começo do mês e as que ficam prontas agora). */
    stock: number
    readyNow: number
    /** Obras que continuam, casas que dá para começar e o mês em que as novas ficam prontas. */
    projects: { ready: number; units: number; perMonth: number; cost: number; debt: number }[]
    inProgress: number
    capacity: number
    canStart: number
    readyRound: number
    lag: number
    /** Gasto do mês nas obras, parte financiada, juros e dívida no começo do mês. */
    buildSpend: number
    financed: number
    interest: number
    debt: number
    /** Custo de uma casa nova, com a qualidade e os eventos. */
    unitCost: number
  }
  rental?: {
    lots: { units: number; price: number; value: number; debt: number; age: number }[]
    units: number
    tenants: number
    vacant: number
    churn: number
    /** Preço de um imóvel no mês, compra (dinheiro e financiado), venda e custo da venda. */
    price: number
    purchaseCash: number
    financed: number
    saleValue: number
    saleCost: number
    payoff: number
    /** Parcelas do mês: juros e amortização. Dívida e valor dos imóveis no começo do mês. */
    interest: number
    amortization: number
    debt: number
    value: number
    capacity: number
  }
  broker?: {
    portfolio: number
    churn: number
    workload: number
    capacity: number
    salesCapacity: number
    adminRevenue: number
  }
}

/** Venda dos imóveis mais antigos: o dinheiro da venda e a dívida que é quitada. */
function sellProperties(lots: PropertyLot[], count: number) {
  const kept: PropertyLot[] = []
  let left = count
  let sold = 0
  let saleValue = 0
  let payoff = 0
  for (const lot of lots) {
    const units = Math.min(lot.units, left)
    if (units <= 0) {
      kept.push(lot)
      continue
    }
    left -= units
    sold += units
    saleValue += units * lot.value
    const debt = Math.round((lot.debt * units) / lot.units)
    payoff += debt
    if (lot.units > units) {
      kept.push({
        ...lot,
        units: lot.units - units,
        debt: lot.debt - debt,
        principal: Math.round((lot.principal * (lot.units - units)) / lot.units),
      })
    }
  }
  const value = Math.round(saleValue)
  return { kept, sold, saleValue: value, saleCost: Math.round(value * CONSTRUCTION.saleCost), payoff }
}

export function constructionPreview(
  team: TeamState | null,
  decision: Decision,
  round: number,
  settings: Pick<GameSettings, 'rounds'>,
  mods: Modifiers,
  dilemma: { raise: boolean; green: boolean },
): ConstructionPreview {
  const biz = BUSINESSES[decision.business]
  const rate = financingRate(mods)
  const common = { rate, demandMult: biz.rateDemand ? (CONSTRUCTION.rate / rate) ** biz.rateDemand : 1 }
  const quality = QUALITY[decision.quality]
  const capacity = Math.floor(
    decision.employees * biz.capacityPerEmployee * quality.capacityMult * (dilemma.raise ? RAISE.capacityMult : 1),
  )

  if (biz.buildMonths) {
    const lag = buildLag(biz, settings.rounds)
    const projects = team?.projects ?? []
    const ready = projects.filter((x) => x.ready <= round)
    const ongoing = projects.filter((x) => x.ready > round)
    const stock = (team ? team.stockUnits : (biz.startHomes ?? 0)) + sum(ready, (x) => x.units)
    // Construtora: a qualidade muda o custo da casa só em parte (acabamento).
    const unitCost =
      biz.unitCost *
      (1 + (quality.costMult - 1) * (biz.qualityCostSpread ?? 1)) *
      mods.cost *
      (dilemma.green ? GREEN.costMult : 1)
    const perMonth = Math.round((decision.produce * unitCost) / lag)
    const debt = (team?.stockDebt ?? 0) + sum(projects, (x) => x.debt)
    return {
      ...common,
      builder: {
        stock,
        readyNow: sum(ready, (x) => x.units),
        projects: ongoing.map(({ ready: r, units, perMonth: m, cost, debt: owed }) => ({
          ready: r,
          units,
          perMonth: m,
          cost,
          debt: owed,
        })),
        inProgress: unitsInProgress(projects, round),
        capacity: buildCapacity(biz, decision.employees, decision.quality),
        canStart: Math.max(0, buildCapacity(biz, decision.employees, decision.quality) - unitsInProgress(projects, round)),
        readyRound: round + lag,
        lag,
        buildSpend: sum(ongoing, (x) => x.perMonth) + (decision.produce > 0 ? perMonth : 0),
        financed:
          sum(ongoing, (x) => Math.round(x.perMonth * x.share)) +
          (decision.produce > 0 ? Math.round(perMonth * decision.financeShare) : 0),
        interest: Math.round(debt * rate),
        debt,
        unitCost,
      },
    }
  }

  if (biz.propertyPrice) {
    const lots = team?.properties ?? startingProperties(biz)
    const units = propertyCount(lots)
    const sale = sellProperties(lots, decision.sellProperties)
    const price = propertyPriceNow(biz, round)
    const financed = Math.round(decision.buyProperties * price * decision.financeShare)
    const debt = sum(lots, (x) => x.debt)
    const tenants = Math.min(team?.tenants ?? Math.round(units * CONSTRUCTION.startOccupancy), units)
    return {
      ...common,
      rental: {
        lots: lots.map(({ units: n, price: paid, value, debt: owed, age }) => ({ units: n, price: paid, value, debt: owed, age })),
        units,
        tenants,
        vacant: units - tenants,
        churn: tenantChurn(biz, decision.quality, decision.price / biz.refPrice, mods.churn),
        price,
        purchaseCash: decision.buyProperties * price - financed,
        financed,
        saleValue: sale.saleValue,
        saleCost: sale.saleCost,
        payoff: sale.payoff,
        interest: Math.round(debt * rate),
        amortization: sum(sale.kept, (x) => Math.min(x.debt, Math.round(x.principal / CONSTRUCTION.termMonths))),
        debt,
        value: Math.round(sum(lots, (x) => x.units * x.value)),
        capacity,
      },
    }
  }

  if (biz.adminFee) {
    const portfolio = team?.portfolio ?? biz.startPortfolio ?? 0
    const churn = tenantChurn(biz, decision.quality, decision.price / biz.refPrice, mods.churn)
    const kept = portfolio - Math.round(portfolio * churn)
    const workload = kept * (biz.adminEffort ?? 0)
    return {
      ...common,
      broker: {
        portfolio,
        churn,
        workload,
        capacity,
        salesCapacity: Math.max(0, Math.floor(capacity - workload)),
        adminRevenue: Math.round(kept * biz.adminFee),
      },
    }
  }
  return common
}

/** Construtora: obras que levam meses, casas prontas para vender e o financiamento das obras. */
function builderSettle(ctx: SettleContext, rate: number): SectorSettle {
  const { p, month, d, biz, start, numbers, rawDemand, accepted } = ctx
  const { round } = month
  const lag = buildLag(biz, month.state.settings.rounds)
  // A qualidade muda o custo da casa só em parte (acabamento).
  const costMult =
    (1 + (QUALITY[d.quality].costMult - 1) * (biz.qualityCostSpread ?? 1)) *
    p.mods.cost *
    (accepted('sustentavel') ? GREEN.costMult : 1)

  // A construtora nova começa com casas prontas para vender (o custo delas está no investimento inicial).
  const fresh = p.prev === null
  const stockStart = fresh ? (biz.startHomes ?? 0) : start.stockUnits
  const stockCostStart = fresh ? stockStart * biz.unitCost : (start.stockCost ?? 0)
  const stockDebtStart = fresh ? 0 : (start.stockDebt ?? 0)

  // Obras que ficam prontas neste mês viram casas para vender; os juros correm sobre a dívida do começo do mês.
  const projects = start.projects ?? []
  const ready = projects.filter((x) => x.ready <= round)
  const interest = Math.round((stockDebtStart + sum(projects, (x) => x.debt)) * rate)

  // Gasto do mês nas obras (a parte financiada vira dívida) e a obra nova, que paga desde já.
  const building: BuildProject[] = [
    ...projects.filter((x) => x.ready > round).map((x) => ({ ...x })),
    ...(d.produce > 0
      ? [
          {
            ready: round + lag,
            units: d.produce,
            perMonth: Math.round((d.produce * biz.unitCost * costMult) / lag),
            cost: 0,
            debt: 0,
            share: d.financeShare,
            finish: QUALITY[d.quality].attraction,
          },
        ]
      : []),
  ]
  let buildSpend = 0
  let financed = 0
  for (const project of building) {
    const draw = Math.round(project.perMonth * project.share)
    project.cost += project.perMonth
    project.debt += draw
    buildSpend += project.perMonth
    financed += draw
  }

  // Vendas: o custo das casas vendidas vira despesa, e a parte financiada delas é quitada com a venda.
  const units = stockStart + sum(ready, (x) => x.units)
  const cost = stockCostStart + sum(ready, (x) => x.cost)
  const debt = stockDebtStart + sum(ready, (x) => x.debt)
  const finishStart = fresh ? 1 : (start.stockFinish ?? 1)
  const finish = units > 0 ? (stockStart * finishStart + sum(ready, (x) => x.units * (x.finish ?? 1))) / units : 1
  const demand = Math.round(rawDemand)
  const served = Math.min(demand, units)
  const delivered = accepted('pedido') ? Math.min(numbers.lote, units - served) : 0
  const out = served + delivered
  const soldCost = units > 0 ? Math.round((cost * out) / units) : 0
  const payoff = units > 0 ? Math.round((debt * out) / units) : 0
  const stockLeft = units - out
  const holding = Math.round(stockLeft * (biz.holdingCost ?? 0) * p.mods.rent)
  const staff = p.luck.sick ? d.employees - 1 : d.employees
  const pay = qualityPay(ctx)

  return {
    op: {
      subscription: false,
      subscribersStart: 0,
      churn: 0,
      retained: 0,
      returning: 0,
      staff,
      // Sem casas prontas não há o que vender: a capacidade do mês são as casas prontas (ou a procura, se faltar casa).
      capacity: Math.max(units, demand),
      demand,
      costMult,
      available: units,
      served,
      unserved: demand - served,
      delivered,
      leftover: 0,
      stockLeft,
      goods: soldCost,
      revenue: Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1)),
      extraRevenue: Math.round(delivered * numbers.pedidoPrice),
      appFee: 0,
      sectorCosts: interest + holding + pay,
      // Caixa: a parte das obras que não foi financiada e o repasse das casas vendidas; o custo das vendidas já tinha saído.
      capex: buildSpend - financed + payoff - soldCost,
      stockUnitValue: stockLeft > 0 ? (cost - soldCost) / stockLeft : biz.unitCost,
    },
    finish: () => {
      const stockDebt = debt - payoff
      const projectDebt = sum(building, (x) => x.debt)
      return {
        // Casa pronta vendida é cliente feliz; comprador sem casa para comprar vai embora sem reclamar muito.
        serviceReputation: false,
        reputation: demand > 0 ? (served === demand ? CONSTRUCTION.fullSaleReputation : -Math.min(CONSTRUCTION.maxMissedReputation, Math.round(((demand - served) / demand) * CONSTRUCTION.maxMissedReputation))) : 0,
        assets: sum(building, (x) => x.cost) - projectDebt - stockDebt,
        team: { projects: building, stockCost: cost - soldCost, stockDebt, stockFinish: finish },
        result: {
          construction: {
            rate,
            interest,
            debt: projectDebt + stockDebt,
            qualityPay: pay,
            builder: {
              stockStart,
              readyNow: sum(ready, (x) => x.units),
              sold: out,
              stockLeft,
              started: d.produce,
              inProgress: sum(building, (x) => x.units),
              readyRound: round + lag,
              buildSpend,
              financed,
              payoff,
              soldCost,
              holding,
            },
          },
        },
      }
    },
  }
}

/** Aluguel de imóveis: compra e venda, inquilinos que ficam meses, valorização e parcelas do financiamento. */
function rentalSettle(ctx: SettleContext, rate: number): SectorSettle {
  const { p, month, d, biz, start, numbers, rawDemand, accepted } = ctx
  const { round } = month
  const lotsStart = start.properties ?? startingProperties(biz)
  const unitsStart = propertyCount(lotsStart)
  const interest = Math.round(sum(lotsStart, (x) => x.debt) * rate)

  // Venda dos mais antigos (quita a dívida deles) e compra pelo preço do mês, com a parte financiada.
  const sale = sellProperties(lotsStart, d.sellProperties)
  const price = propertyPriceNow(biz, round)
  const bought = d.buyProperties
  const financedNew = Math.round(bought * price * d.financeShare)
  const purchaseCash = bought * price - financedNew

  // Parcelas: amortização constante de cada lote antigo e valorização de todos.
  const growth = 1 + CONSTRUCTION.appreciation + p.mods.appreciationAdd
  let amortization = 0
  const kept = sale.kept.map((lot) => {
    const pay = Math.min(lot.debt, Math.round(lot.principal / CONSTRUCTION.termMonths))
    amortization += pay
    return { ...lot, debt: lot.debt - pay, age: lot.age + 1, value: Math.round(lot.value * growth) }
  })
  const lots: PropertyLot[] =
    bought > 0
      ? [...kept, { units: bought, price, value: Math.round(price * growth), principal: financedNew, debt: financedNew, age: 1 }]
      : kept
  const units = propertyCount(lots)

  // Inquilinos: parte sai no mês; os vagos recebem quem procura (imóvel vendido sai primeiro dos vagos).
  const tenantsStart = Math.min(start.tenants ?? Math.round(unitsStart * CONSTRUCTION.startOccupancy), unitsStart)
  const churn = tenantChurn(biz, d.quality, p.priceRatio, p.mods.churn)
  const moveOuts = Math.round(tenantsStart * churn)
  const staying = Math.min(tenantsStart - moveOuts, units)
  const lookers = Math.round(rawDemand)
  const newTenants = Math.min(lookers, units - staying)
  const tenants = staying + newTenants
  // Contrato do dilema: uma empresa aluga imóveis vagos por um mês.
  const delivered = accepted('pedido') ? Math.min(numbers.lote, units - tenants) : 0
  const vacant = units - tenants - delivered

  const { staff, capacity } = staffCapacity(ctx)
  const served = Math.min(tenants, capacity)
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
  const upkeep = Math.round(units * biz.unitCost * costMult)
  const holding = Math.round(vacant * (biz.holdingCost ?? 0))
  const pay = qualityPay(ctx)
  const value = Math.round(sum(lots, (x) => x.units * x.value))
  const debt = sum(lots, (x) => x.debt)

  return {
    op: {
      subscription: false,
      subscribersStart: 0,
      churn,
      retained: staying,
      returning: staying,
      staff,
      capacity,
      demand: tenants,
      costMult,
      available: units,
      served,
      unserved: tenants - served,
      delivered,
      leftover: 0,
      stockLeft: 0,
      goods: upkeep,
      revenue: Math.round(tenants * d.price * (accepted('promocao') ? PROMO.priceMult : 1)),
      extraRevenue: Math.round(delivered * numbers.pedidoPrice),
      appFee: 0,
      sectorCosts: interest + holding + sale.saleCost + pay,
      // Caixa: a parte da compra que não foi financiada, a dívida quitada nas vendas e a amortização saem; a venda entra.
      capex: purchaseCash + sale.payoff + amortization - sale.saleValue,
    },
    finish: () => ({
      assets: value - debt,
      team: { properties: lots, tenants },
      result: {
        construction: {
          rate,
          interest,
          debt,
          qualityPay: pay,
          rental: {
            unitsStart,
            units,
            bought,
            sold: sale.sold,
            price,
            purchaseCash,
            financed: financedNew,
            saleValue: sale.saleValue,
            saleCost: sale.saleCost,
            payoff: sale.payoff,
            lookers,
            tenantsStart,
            moveOuts,
            newTenants,
            tenants,
            vacant,
            holding,
            amortization,
            value,
          },
        },
      },
    }),
  }
}

/** Imobiliária: comissões das vendas e a carteira de contratos de administração de aluguel. */
function brokerSettle(ctx: SettleContext, rate: number): SectorSettle {
  const { p, d, biz, start, numbers, rawDemand, accepted } = ctx
  const portfolioStart = start.portfolio ?? biz.startPortfolio ?? 0
  const churn = tenantChurn(biz, d.quality, p.priceRatio, p.mods.churn)
  const lost = Math.round(portfolioStart * churn)
  const kept = portfolioStart - lost

  // Os contratos ocupam parte da equipe; o resto atende as vendas do mês.
  const { staff, capacity } = staffCapacity(ctx)
  const salesCapacity = Math.max(0, Math.floor(capacity - kept * (biz.adminEffort ?? 0)))
  const demand = Math.round(rawDemand)
  const served = Math.min(demand, salesCapacity)
  const delivered = accepted('pedido') ? Math.min(numbers.lote, salesCapacity - served) : 0
  const newContracts = Math.round(served * (biz.memberShare ?? 0))
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
  const salesRevenue = Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1))
  const adminRevenue = Math.round(kept * (biz.adminFee ?? 0))
  const pay = qualityPay(ctx)

  return {
    op: {
      subscription: false,
      subscribersStart: portfolioStart,
      churn,
      retained: kept,
      returning: 0,
      staff,
      capacity: salesCapacity,
      demand,
      costMult,
      available: Infinity,
      served,
      unserved: demand - served,
      delivered,
      leftover: 0,
      stockLeft: 0,
      goods: Math.round((served + delivered) * biz.unitCost * costMult),
      revenue: salesRevenue + adminRevenue,
      extraRevenue: Math.round(delivered * numbers.pedidoPrice),
      appFee: 0,
      sectorCosts: pay,
      capex: 0,
    },
    finish: () => ({
      team: { portfolio: kept + newContracts },
      result: {
        construction: {
          rate,
          interest: 0,
          debt: 0,
          qualityPay: pay,
          broker: {
            portfolioStart,
            lost,
            newContracts,
            portfolio: kept + newContracts,
            adminRevenue,
            salesRevenue,
            salesCapacity,
          },
        },
      },
    }),
  }
}

/**
 * Modo Construção e imóveis: obras levam meses para virar venda, o financiamento próprio (até 70%) cobra juros todo mês
 * e deixa dívida que passa do fim da partida, os juros mudam com os eventos e afastam compradores quando sobem. O
 * aluguel de imóveis vive de inquilinos e valorização; a imobiliária, de comissões e contratos; a reforma é serviço rápido.
 */
export const CONSTRUCTION_RULES: SectorRules = {
  prepare(p, month) {
    // Juros altos afastam quem precisa de financiamento para comprar ou reformar.
    const biz = BUSINESSES[p.decision.business]
    if (biz.rateDemand) p.base *= (CONSTRUCTION.rate / financingRate(p.mods)) ** biz.rateDemand
    // Construtora: o comprador vê o acabamento das casas à venda (a qualidade com que foram construídas).
    if (biz.buildMonths) {
      const prev = p.prev
      const ready = (prev?.projects ?? []).filter((x) => x.ready <= month.round)
      const stock = prev ? prev.stockUnits : (biz.startHomes ?? 0)
      const units = stock + sum(ready, (x) => x.units)
      if (units > 0) {
        const finish =
          (stock * (prev ? (prev.stockFinish ?? 1) : 1) + sum(ready, (x) => x.units * (x.finish ?? 1))) / units
        const quality = 1 + (finish - 1) * LOCATIONS[p.decision.location].qualitySensitivity
        p.attraction *= quality / p.attr.quality
        p.attr.quality = quality
      }
    }
  },

  settle(ctx) {
    const rate = financingRate(ctx.p.mods)
    const { biz } = ctx
    if (biz.buildMonths) return builderSettle(ctx, rate)
    if (biz.propertyPrice) return rentalSettle(ctx, rate)
    if (biz.adminFee) return brokerSettle(ctx, rate)
    const pay = qualityPay(ctx)
    const op = operate(ctx)
    return {
      op: { ...op, sectorCosts: op.sectorCosts + pay },
      finish: () => ({ result: { construction: { rate, interest: 0, debt: 0, qualityPay: pay } } }),
    }
  },
}
