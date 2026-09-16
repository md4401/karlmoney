import {
  BANK_RATE,
  BUSINESSES,
  CRIME,
  DELIVERY_APPS,
  EMERGENCY_RATE,
  INTENSITY,
  LOCATIONS,
  MAX_INVESTOR_STAKE,
  MIN_INTEREST_RATE,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
} from './config'
import { FUND, GREEN, RAISE, dilemmaNumbers } from './dilemmas'
import { activeEvents, modifiersFor } from './events'
import type { MonthContext } from './game'
import { MODES } from './modes'
import { paceFor } from './pace'
import { commodityPreview, type CommodityPreview } from './sectors/commodities'
import { industryPreview, type IndustryPreview } from './sectors/industry'
import { retailPreview, type RetailPreview } from './sectors/retail'
import { servicesPreview, type ServicesPreview } from './sectors/services'
import { tourismPreview, type TourismPreview } from './sectors/tourism'
import { transportPreview, type TransportPreview } from './sectors/transport'
import { economyPreview, type EconomyPreview } from './sectors/economy'
import { constructionPreview, type ConstructionPreview } from './sectors/construction'
import { platformFeeRate, returningCustomers } from './sectors/online'
import {
  bribeHeat,
  bribeRisk,
  churnRate,
  clamp,
  deliveryApps,
  devEffortFor,
  frontUpgradeCost,
  insurancePremium,
  maxInvestment,
  maxLoan,
  monthsUntilEnd,
  productionCapacity,
  raidChance,
  relocationFee,
  sanitizeDecision,
  seizeShare,
  spaceCost,
  stakeFor,
} from './rules'
import type { Decision, TeamState } from './types'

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
  /** Preço mensal do seguro, contratado ou não. */
  insurancePremium: number
  insuranceCost: number
  /** Taxa do influenciador ou custo da reforma, se o dilema for aceito. */
  dilemmaCost: number
  /** Dinheiro do fundo, se o dilema for aceito. */
  dilemmaInflow: number
  totalSpend: number
  cashNow: number
  inflow: number
  cashAfterSpend: number
  stakeAdded: number
  maxLoan: number
  maxInvestment: number
  debtNow: number
  taxRate: number
  bankRate: number
  /** Alimentação: procura com apps ÷ sem apps, parte das vendas que vem pelos apps e a taxa deles. */
  appBoost: number
  appShare: number
  appFeeRate: number
  /** Tecnologia: trabalho necessário e feito no produto (pessoas-mês). */
  devEffort: number
  devProgress: number
  /** Meses até o produto ficar pronto mantendo os funcionários deste mês (0 = já está pronto). */
  monthsToLaunch: number
  /** Tecnologia: assinantes no começo do mês e parte que deve cancelar. */
  subscribers: number
  churnRate: number
  /** Crime: atenção da polícia, chance de batida e parte apreendida numa batida. */
  heat: number
  raidChance: number
  seizeShare: number
  /** Crime: dinheiro sujo, fachada (custo da troca), limite e taxa da lavagem. */
  dirtyCash: number
  frontCost: number
  launderCapacity: number
  launderFeeRate: number
  /** Crime: risco de denúncia e atenção que a propina tira. */
  bribeRisk: number
  bribeHeat: number
  /** Crime: propina, seguranças e ataque. */
  crimeCosts: number
  /** Online: parte das vendas que fica com a plataforma e clientes do mês anterior que devem voltar. */
  platformFeeRate: number
  returningCustomers: number
  /** Matéria-prima: cotação, produção a caminho e o que dá para vender. */
  commodity?: CommodityPreview
  /** Indústria: máquinas, capacidade, matéria-prima e energia. */
  industry?: IndustryPreview
  /** Varejo: calendário, estoque que sobrou e quanto ele perde se continuar parado. */
  retail?: RetailPreview
  /** Serviços: mensalistas, cancelamento e pedido de aumento. */
  services?: ServicesPreview
  /** Turismo: reservas para este mês e o limite de reservas para o próximo. */
  tourism?: TourismPreview
  /** Transporte: combustível, frota (compra, venda, manutenção e quebras esperadas) ou motoristas do app de corrida. */
  transport?: TransportPreview
  /** Construção: juros do mês e a situação das obras, dos imóveis ou dos contratos. */
  construction?: ConstructionPreview
  /** Economia completa: produção, insumo e os preços do mercado entre equipes e dos parceiros de fora. */
  economy?: EconomyPreview
}

/** Gastos previstos do mês antes das vendas, para o formulário da equipe. */
export function previewMonth(
  team: TeamState | null,
  raw: Partial<Decision>,
  round: number,
  ctx: MonthContext,
): MonthPreview {
  const rounds = ctx.settings.rounds
  const decision = sanitizeDecision(raw, team, round, rounds, ctx.settings.mode)
  const biz = BUSINESSES[decision.business]
  const loc = LOCATIONS[decision.location]
  const mods = modifiersFor(
    activeEvents(ctx.events, round).map((a) => a.event),
    biz.id,
    loc.id,
    decision.quality,
    ctx.settings.intensity,
  )
  const dilemma = ctx.settings.dilemmas && ctx.dilemma !== 'none' ? ctx.dilemma : null
  const accepted = (id: string) => dilemma === id && decision.dilemma === 'accept'
  const numbers = dilemmaNumbers(biz, team?.valuation ?? START_CASH)
  const costMult = QUALITY[decision.quality].costMult * mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
  const monthsLeft = monthsUntilEnd(round, rounds)

  const bankDebt = team?.bankDebt ?? 0
  const emergencyDebt = team?.emergencyDebt ?? 0
  const bankRate = Math.max(MIN_INTEREST_RATE, BANK_RATE + mods.bankRateAdd)
  const emergencyRate = Math.max(MIN_INTEREST_RATE, EMERGENCY_RATE + mods.bankRateAdd)
  const pace = paceFor(ctx.settings, round)
  const rent = Math.round(spaceCost(biz, loc) * mods.rent * pace.cost)
  const salaries = Math.round(
    decision.employees * biz.salary * mods.salary * pace.cost * (accepted('aumento') ? RAISE.salaryMult : 1),
  )
  const commodities = MODES[ctx.settings.mode].mechanics.commodities === true
  // Matéria-prima: o gasto é com os insumos do que começa a produzir.
  // Indústria: o gasto é a matéria-prima comprada e a energia do que produzir.
  const factory = MODES[ctx.settings.mode].mechanics.industry
    ? industryPreview(team, decision, mods, { raise: accepted('aumento'), green: accepted('sustentavel') })
    : undefined
  // Varejo: a compra de mercadoria, com a diferença de custo entre as qualidades menor.
  const shop = MODES[ctx.settings.mode].mechanics.retail
    ? retailPreview(team, decision, round, ctx.settings, mods, accepted('sustentavel'))
    : undefined
  // Transporte: combustível do mês, compra e venda de veículos e manutenção (no app de corrida, os motoristas).
  const transport = MODES[ctx.settings.mode].mechanics.transport
    ? transportPreview(team, decision, ctx.fuel, mods, { raise: accepted('aumento'), green: accepted('sustentavel') })
    : undefined
  // Construção: juros do mês, obras, imóveis ou contratos.
  const construction = MODES[ctx.settings.mode].mechanics.construction
    ? constructionPreview(team, decision, round, ctx.settings, mods, {
        raise: accepted('aumento'),
        green: accepted('sustentavel'),
      })
    : undefined
  // Economia completa: produção, insumo comprado e os preços do mercado entre equipes.
  const economy = MODES[ctx.settings.mode].mechanics.economy
    ? economyPreview(team, decision, accepted('aumento'))
    : undefined
  const goods = commodities
    ? Math.round(decision.produce * biz.unitCost * costMult)
    : factory
      ? factory.rawPurchase + factory.energy
      : shop
        ? shop.purchase
        : biz.hasStock ? Math.round(decision.stock * biz.unitCost * costMult) : 0
  const interest = Math.round(bankDebt * bankRate + emergencyDebt * emergencyRate)
  const amortization = Math.round(bankDebt / monthsLeft) + Math.round(emergencyDebt / monthsLeft)
  const fee = relocationFee(team, decision.location)
  const setupCost = team ? 0 : biz.setupCost
  const premium = insurancePremium(biz)
  const insuranceCost = ctx.settings.luck && decision.insurance ? premium : 0
  const dilemmaCost =
    (accepted('influenciador') ? numbers.influencerFee : 0) + (accepted('reforma') ? numbers.reformCost : 0)
  const stakeAdded = stakeFor(decision.investment, team)
  const fundRoom = (team?.investorStake ?? 0) + stakeAdded + FUND.stake <= MAX_INVESTOR_STAKE + 1e-9
  const dilemmaInflow = accepted('fundo') && fundRoom ? numbers.fundOffer : 0
  const crime = MODES[ctx.settings.mode].mechanics.crime === true
  const frontCost = crime ? frontUpgradeCost(team?.front ?? 'nenhuma', decision.front) : 0
  const crimeCosts = crime ? decision.bribe + decision.security + (decision.attack ? CRIME.attackCost : 0) : 0
  const heat = team?.heat ?? CRIME.startHeat
  const totalSpend =
    rent +
    salaries +
    goods +
    decision.marketing +
    interest +
    amortization +
    fee +
    setupCost +
    insuranceCost +
    dilemmaCost +
    crimeCosts +
    frontCost +
    (factory?.machineSpend ?? 0) +
    (transport?.fleet ? transport.fleet.purchase - transport.fleet.saleValue + transport.fleet.maintenanceCost : 0) +
    (construction?.builder
      ? construction.builder.buildSpend - construction.builder.financed + construction.builder.interest
      : 0) +
    (construction?.rental
      ? construction.rental.purchaseCash +
        construction.rental.payoff -
        construction.rental.saleValue +
        construction.rental.saleCost +
        construction.rental.interest +
        construction.rental.amortization
      : 0) +
    // Economia completa: a compra do insumo sai do caixa agora, mesmo chegando só no mês seguinte.
    (economy?.purchaseMax ?? 0)
  const cashNow = team?.cash ?? START_CASH
  const inflow = decision.loan + decision.investment + dilemmaInflow
  const appsOn = deliveryApps(ctx.settings.mode, biz, { apps: true }, team?.reputation ?? START_REPUTATION, mods.appDemand)
  const devEffort = devEffortFor(biz, rounds, ctx.settings.mode)
  const devProgress = Math.min(devEffort, team?.devProgress ?? 0)
  const priceRatio = clamp(decision.price / biz.refPrice, PRICE_RATIO_MIN, PRICE_RATIO_MAX)

  return {
    decision,
    capacity: economy
      ? economy.consumer
        ? Math.min(economy.capacity, economy.inputUnits)
        : economy.canOffer
      : construction?.builder
      ? construction.builder.stock
      : construction?.rental
        ? Math.min(construction.rental.units, construction.rental.capacity)
        : construction?.broker
          ? construction.broker.salesCapacity
          : transport
      ? Math.min(transport.staffCapacity, transport.fleet?.expectedCapacity ?? transport.drivers?.capacity ?? 0)
      : factory
      ? factory.capacity
      : commodities
      ? Math.floor(
          productionCapacity(biz, decision.location, decision.employees, team?.bonusAttraction ?? 1) *
            (accepted('aumento') ? RAISE.capacityMult : 1),
        )
      : Math.floor(
      decision.employees *
        biz.capacityPerEmployee *
        QUALITY[decision.quality].capacityMult *
        (accepted('aumento') ? RAISE.capacityMult : 1),
    ),
    stockAvailable: economy
      ? economy.inputUnits
      : construction?.builder
      ? construction.builder.stock
      : factory
      ? factory.finishedStock + factory.produced
      : commodities
      ? (team?.stockUnits ?? 0)
      : biz.hasStock
        ? (team?.stockUnits ?? 0) + decision.stock
        : 0,
    rent,
    salaries,
    goods,
    variableCostPerUnit: transport?.fleet ? transport.fleet.costPerUnit : biz.hasStock ? 0 : biz.unitCost * costMult,
    marketing: decision.marketing,
    interest,
    amortization,
    relocationFee: fee,
    setupCost,
    insurancePremium: premium,
    insuranceCost,
    dilemmaCost,
    dilemmaInflow,
    totalSpend,
    cashNow,
    inflow,
    cashAfterSpend: cashNow + inflow - totalSpend,
    stakeAdded,
    maxLoan: maxLoan(team, round, rounds),
    maxInvestment: maxInvestment(team, round, rounds),
    debtNow: bankDebt + emergencyDebt,
    taxRate: crime ? 0 : Math.max(0, TAX_RATE + mods.taxAdd + (loc.taxAdd ?? 0)),
    bankRate,
    appBoost: appsOn.boost,
    appShare: decision.apps ? appsOn.share : 0,
    appFeeRate: Math.max(0, DELIVERY_APPS.fee + mods.appFeeAdd),
    devEffort,
    devProgress,
    monthsToLaunch: devProgress < devEffort ? Math.ceil((devEffort - devProgress) / decision.employees) : 0,
    subscribers: team?.subscribers ?? 0,
    churnRate: churnRate(
      ctx.settings.mode,
      biz,
      decision.quality,
      priceRatio,
      team?.reputation ?? START_REPUTATION,
      mods.churn,
    ),
    heat,
    raidChance: crime ? raidChance(heat, INTENSITY[ctx.settings.intensity].factor, mods.raid) : 0,
    seizeShare: seizeShare(decision.security),
    dirtyCash: team?.dirtyCash ?? 0,
    frontCost,
    launderCapacity: CRIME.fronts[decision.front].capacity,
    launderFeeRate: clamp(CRIME.fronts[decision.front].fee + mods.launderFeeAdd, 0, 0.9),
    bribeRisk: bribeRisk(decision.bribe, mods.bribeRisk),
    bribeHeat: bribeHeat(decision.bribe, mods.bribeEffect),
    crimeCosts,
    platformFeeRate: MODES[ctx.settings.mode].mechanics.adAuction ? platformFeeRate(biz, mods.platformFeeAdd) : 0,
    returningCustomers: MODES[ctx.settings.mode].mechanics.adAuction
      ? returningCustomers(biz, team, decision.quality)
      : 0,
    commodity: commodities ? commodityPreview(team, decision, round, ctx) : undefined,
    industry: factory,
    retail: shop,
    services: MODES[ctx.settings.mode].mechanics.services
      ? servicesPreview(team, decision, round, priceRatio, mods)
      : undefined,
    tourism: MODES[ctx.settings.mode].mechanics.tourism
      ? tourismPreview(
          team,
          decision,
          round,
          ctx.settings,
          Math.floor(decision.employees * biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult),
        )
      : undefined,
    transport,
    construction,
    economy,
  }
}
