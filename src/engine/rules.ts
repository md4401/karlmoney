import {
  AFFINITY,
  BUSINESSES,
  COMMODITY,
  CONSTRUCTION,
  CRIME,
  ECONOMY,
  INDUSTRY,
  DELIVERY_APPS,
  INSURANCE_MIN,
  INSURANCE_RATE,
  LOCATION_IDS,
  MAX_BANK_DEBT,
  MAX_INVESTOR_STAKE,
  MAX_MARKETING,
  MAX_STOCK,
  MIN_INTEREST_RATE,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  RAMP_MAX_MONTHS,
  START_CASH,
  RETAIL,
  TECH,
  TOURISM,
  TRANSPORT,
  type BusinessConfig,
  type LocationConfig,
} from './config'
import { MODES } from './modes'
import type { Modifiers } from './events'
import type {
  BuildProject,
  BusinessId,
  Decision,
  FrontId,
  LocationId,
  ModeId,
  ProductId,
  PropertyLot,
  Quality,
  TeamState,
  VehicleLot,
} from './types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function finite(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

/** Locais onde o negócio pode abrir: os que têm afinidade com ele, na ordem de LOCATION_IDS. */
export function allowedLocations(business: BusinessId): LocationId[] {
  const affinity = AFFINITY[business]
  return LOCATION_IDS.filter((id) => affinity[id] !== undefined)
}

/** Negócio de quem não envia as decisões no mês 1. */
export function defaultBusiness(mode: ModeId = 'classico'): BusinessId {
  return MODES[mode].businesses[0]
}

/**
 * Alimentação: quanto os apps de entrega multiplicam a procura e que parte dos atendidos vem por eles.
 * O extra cresce com a avaliação (reputação) da equipe e com a afinidade do negócio com delivery.
 */
export function deliveryApps(
  mode: ModeId,
  biz: BusinessConfig,
  decision: Pick<Decision, 'apps'>,
  reputation: number,
  appDemand = 1,
): { boost: number; share: number } {
  if (!MODES[mode].mechanics.deliveryApps || !decision.apps) return { boost: 1, share: 0 }
  const rating = DELIVERY_APPS.ratingMin + ((DELIVERY_APPS.ratingMax - DELIVERY_APPS.ratingMin) * reputation) / 100
  if (biz.deliveryOnly) return { boost: rating * appDemand, share: 1 }
  const extra = DELIVERY_APPS.demand * (biz.appAffinity ?? 1) * rating * appDemand
  return { boost: 1 + extra, share: extra / (1 + extra) }
}

/**
 * Tecnologia: trabalho (funcionários × meses) para o produto ficar pronto. Escrito para 6 meses, acompanha a
 * duração como a curva de crescimento: metade em 3 meses, o dobro a partir de 12.
 */
export function devEffortFor(biz: BusinessConfig, rounds: number, mode: ModeId): number {
  if (!MODES[mode].mechanics.development || !biz.devEffort) return 0
  const scale = clamp(clamp(rounds, 2, RAMP_MAX_MONTHS) / 6, 0.5, 2)
  return Math.max(1, Math.round(biz.devEffort * scale))
}

/** Tecnologia: o produto ainda não está pronto no começo do mês (não vende). */
export function isDeveloping(
  team: Pick<TeamState, 'devProgress'> | null,
  biz: BusinessConfig,
  rounds: number,
  mode: ModeId,
): boolean {
  const effort = devEffortFor(biz, rounds, mode)
  return effort > 0 && (team?.devProgress ?? 0) < effort
}

/** Matéria-prima: meses até a produção ficar pronta (em partidas curtas, 1 mês). */
export function harvestLag(biz: BusinessConfig, rounds: number): number {
  return rounds <= COMMODITY.shortGameRounds ? 1 : (biz.harvestLag ?? 1)
}

/** Matéria-prima: quanto a equipe consegue começar a produzir no mês (a região muda a produtividade). */
export function productionCapacity(biz: BusinessConfig, location: LocationId, employees: number, bonus = 1): number {
  return Math.floor(employees * biz.capacityPerEmployee * (AFFINITY[biz.id][location] ?? 0) * bonus)
}

/** Indústria: desconto na compra grande de matéria-prima (faixas de INDUSTRY.bulkTiers, em vezes a procura base). */
export function bulkDiscount(biz: BusinessConfig, units: number): number {
  return INDUSTRY.bulkTiers.find((t) => units >= t.from * biz.baseDemand)?.discount ?? 0
}

/** Indústria: produção possível pelos funcionários e pelas máquinas (vale a menor). */
export function factoryCapacity(
  biz: BusinessConfig,
  employees: number,
  machines: number,
  quality: Quality,
): { workers: number; machines: number; total: number } {
  const workers = Math.floor(employees * biz.capacityPerEmployee * QUALITY[quality].capacityMult)
  const byMachines = machines * (biz.machineOutput ?? 0)
  return { workers, machines: byMachines, total: Math.min(workers, byMachines) }
}

/** Transporte: frota com que a empresa começa (veículos usados, já incluídos na abertura). */
export function startingFleet(biz: BusinessConfig): VehicleLot[] {
  const units = biz.startVehicles ?? 0
  const lot = { price: biz.vehiclePrice ?? 0, age: TRANSPORT.startAge, wear: TRANSPORT.startWear }
  return units > 0 ? [{ units, ...lot, value: Math.round(marketValue(biz, lot) * 100) / 100 }] : []
}

/** Transporte: quantos veículos a frota tem. */
export function fleetSize(fleet: VehicleLot[] | undefined): number {
  return (fleet ?? []).reduce((sum, lot) => sum + lot.units, 0)
}

/** Transporte: chance de um veículo quebrar no mês pelo desgaste (0 a 100) do começo do mês. */
export function breakChance(wear: number): number {
  return clamp(TRANSPORT.breakBase + TRANSPORT.breakWear * (wear / 100) ** 2, 0, 1)
}

/** Transporte: valor de mercado de um veículo pela idade e pelo desgaste. */
export function marketValue(biz: BusinessConfig, lot: Pick<VehicleLot, 'price' | 'age' | 'wear'>): number {
  return lot.price * (1 - (biz.ageDepreciation ?? 0)) ** lot.age * (1 - (TRANSPORT.wearValue * lot.wear) / 100)
}

/** Construção: meses de obra (partidas curtas têm obras mais rápidas); 0 em negócios sem obra. */
export function buildLag(biz: BusinessConfig, rounds: number): number {
  if (!biz.buildMonths) return 0
  if (rounds <= CONSTRUCTION.shortRounds) return 1
  return rounds <= CONSTRUCTION.mediumRounds ? Math.min(2, biz.buildMonths) : biz.buildMonths
}

/** Construtora: casas que a equipe consegue manter em obra ao mesmo tempo. */
export function buildCapacity(biz: BusinessConfig, employees: number, quality: Quality): number {
  return Math.floor(employees * biz.capacityPerEmployee * QUALITY[quality].capacityMult)
}

/** Construtora: casas que continuam em obra no mês (as que ficam prontas nele já saíram da obra). */
export function unitsInProgress(projects: BuildProject[] | undefined, round: number): number {
  return (projects ?? []).filter((x) => x.ready > round).reduce((sum, x) => sum + x.units, 0)
}

/** Construção: juros do financiamento no mês (1% ao mês + eventos; as mudanças nos juros do banco contam 25%). */
export function financingRate(mods: Pick<Modifiers, 'bankRateAdd' | 'financingRateAdd'>): number {
  return Math.max(
    MIN_INTEREST_RATE,
    CONSTRUCTION.rate + mods.financingRateAdd + mods.bankRateAdd * CONSTRUCTION.bankRateShare,
  )
}

/** Aluguel de imóveis: imóveis com que a empresa começa (quitados, já incluídos na abertura). */
export function startingProperties(biz: BusinessConfig): PropertyLot[] {
  const units = biz.startProperties ?? 0
  const price = biz.propertyPrice ?? 0
  return units > 0 ? [{ units, price, value: price, principal: 0, debt: 0, age: 0 }] : []
}

/** Aluguel de imóveis: quantos imóveis a empresa tem. */
export function propertyCount(lots: PropertyLot[] | undefined): number {
  return (lots ?? []).reduce((sum, lot) => sum + lot.units, 0)
}

/** Aluguel de imóveis: preço de um imóvel no mês (valoriza 0,3% ao mês desde o começo da partida). */
export function propertyPriceNow(biz: BusinessConfig, round: number): number {
  return Math.round((biz.propertyPrice ?? 0) * (1 + CONSTRUCTION.appreciation) ** Math.max(0, round - 1))
}

/** Crime: custo para trocar de empresa de fachada (a antiga é vendida pela metade do preço). */
export function frontUpgradeCost(current: FrontId, next: FrontId): number {
  if (next === current) return 0
  return Math.max(0, CRIME.fronts[next].cost - Math.round(CRIME.fronts[current].cost / 2))
}

/** Crime: chance de batida no mês, pela atenção da polícia no começo do mês. */
export function raidChance(heat: number, k = 1, raidMod = 1): number {
  return clamp(((heat - CRIME.raidFrom) / 100) * k * raidMod, 0, CRIME.maxRaidChance)
}

/** Crime: parte do dinheiro sujo e do estoque apreendida numa batida (seguranças diminuem). */
export function seizeShare(security: number): number {
  const reduction = Math.floor(security / CRIME.securityStep) * CRIME.securityStepSeize
  return clamp(CRIME.raidSeize - reduction, CRIME.raidSeizeMin, CRIME.raidSeize)
}

/** Crime: risco de a propina ser denunciada. */
export function bribeRisk(bribe: number, riskMod = 1): number {
  if (bribe <= 0) return 0
  return clamp((CRIME.bribeRiskBase + bribe / CRIME.bribeRiskPer / 100) * riskMod, 0, CRIME.maxBribeRisk)
}

/** Crime: atenção que a propina tira (se não for denunciada). */
export function bribeHeat(bribe: number, effectMod = 1): number {
  return Math.min(CRIME.maxBribeHeat, (bribe / CRIME.bribePerHeat) * effectMod)
}

/** Crime: chance de vencer o ataque a um rival (seguranças e respeito dos dois). */
export function winChance(
  attacker: { security: number; respect: number },
  rival: { security: number; respect: number },
): number {
  return clamp(
    CRIME.winBase +
      (attacker.security - rival.security) / CRIME.winSecurityScale +
      (attacker.respect - rival.respect) / CRIME.winRespectScale,
    CRIME.minWin,
    CRIME.maxWin,
  )
}

/** Tecnologia: parte dos assinantes que cancela no mês (preço, qualidade, reputação e eventos). */
export function churnRate(
  mode: ModeId,
  biz: BusinessConfig,
  quality: Quality,
  priceRatio: number,
  reputation: number,
  churnMod = 1,
): number {
  if (!MODES[mode].mechanics.subscriptions || !biz.churn) return 0
  const price = clamp(priceRatio, 0.6, 2)
  const loyalty = 1.5 - reputation / 100
  return clamp(biz.churn * TECH.qualityChurn[quality] * price * loyalty * churnMod, TECH.minChurn, TECH.maxChurn)
}

/** Quanto o marketing multiplica a procura. No online, `organic` é a parte que aparece sem marketing. */
export function marketingAttraction(online: boolean, mktEffective: number, efficiency = 1, organic = 0.3): number {
  return online
    ? organic + 0.6 * Math.log(1 + mktEffective / 1500) * efficiency
    : 1 + 0.35 * Math.log(1 + mktEffective / 2000) * efficiency
}

export function spaceCost(biz: BusinessConfig, loc: LocationConfig): number {
  return biz.space.kind === 'fixed' ? biz.space.amount : Math.round(loc.rent * biz.space.mult)
}

export function insurancePremium(biz: BusinessConfig): number {
  return Math.max(INSURANCE_MIN, Math.round((biz.setupCost * INSURANCE_RATE) / 10) * 10)
}

export function valuationOf(team: TeamState | null): number {
  return team ? team.valuation : START_CASH
}

/** Empréstimo e investidor valem até o penúltimo mês; no último, a dívida bancária é quitada. */
export function lastFinancingRound(rounds: number): number {
  return rounds - 1
}

/** Meses até o fim da partida, contando o atual (divide as parcelas da dívida). */
export function monthsUntilEnd(round: number, rounds: number): number {
  return Math.max(1, rounds + 1 - round)
}

/**
 * Fase de crescimento do negócio no mês. A curva foi escrita para 6 meses: em partidas mais curtas
 * ela anda mais rápido e em mais longas mais devagar, chegando ao fim em no máximo RAMP_MAX_MONTHS.
 */
export function rampAt(ramp: number[], round: number, rounds: number): number {
  const span = clamp(rounds, 2, RAMP_MAX_MONTHS)
  const position = clamp(1 + ((round - 1) * (ramp.length - 1)) / (span - 1), 1, ramp.length)
  const low = Math.floor(position)
  const high = Math.ceil(position)
  return ramp[low - 1] + (ramp[high - 1] - ramp[low - 1]) * (position - low)
}

export function maxLoan(team: TeamState | null, round: number, rounds: number): number {
  if (round > lastFinancingRound(rounds)) return 0
  return Math.max(0, MAX_BANK_DEBT - (team?.bankDebt ?? 0))
}

export function maxInvestment(team: TeamState | null, round: number, rounds: number): number {
  if (round > lastFinancingRound(rounds)) return 0
  const room = MAX_INVESTOR_STAKE - (team?.investorStake ?? 0)
  return Math.max(0, Math.floor(room * valuationOf(team)))
}

export function stakeFor(amount: number, team: TeamState | null): number {
  const valuation = valuationOf(team)
  return valuation > 0 ? amount / valuation : 0
}

export function relocationFee(team: TeamState | null, location: LocationId): number {
  if (!team || team.location === location) return 0
  return BUSINESSES[team.business].relocationFee
}

/** Economia completa: o que a equipe produz (ou atende) no mês. */
export function chainCapacity(biz: BusinessConfig, employees: number, quality: Quality, mult = 1): number {
  return Math.floor(employees * biz.capacityPerEmployee * QUALITY[quality].capacityMult * mult)
}

/** Economia completa: insumo que a equipe tem no começo do mês, com a compra que chegou agora. */
export function chainInputUnits(team: TeamState | null | undefined): number {
  return (team?.inputUnits ?? 0) + (team?.incoming?.units ?? 0)
}

export function defaultDecision(business: BusinessId = 'cafeteria', location?: LocationId): Decision {
  const biz = BUSINESSES[business]
  const allowed = allowedLocations(business)
  return {
    business,
    location: location && allowed.includes(location) ? location : allowed[0],
    price: biz.refPrice,
    quality: 'padrao',
    // Transporte: funcionários para o que a frota (ou os motoristas) do começo consegue atender.
    employees: clamp(
      biz.ridesPerDriver || biz.vehicleTrips
        ? Math.ceil(
            ((biz.startDrivers ?? 0) * (biz.ridesPerDriver ?? 0) + (biz.startVehicles ?? 0) * (biz.vehicleTrips ?? 0)) /
              biz.capacityPerEmployee,
          )
        : biz.buildMonths
          ? // Construtora: equipe para manter em obra os meses de obra × a procura base.
            Math.ceil((biz.baseDemand * biz.buildMonths) / biz.capacityPerEmployee)
          : biz.propertyPrice
            ? Math.ceil((biz.startProperties ?? 0) / biz.capacityPerEmployee)
            : biz.adminFee
              ? Math.ceil((biz.baseDemand + (biz.startPortfolio ?? 0) * (biz.adminEffort ?? 0)) / biz.capacityPerEmployee)
              : Math.round(biz.baseDemand / biz.capacityPerEmployee),
      1,
      biz.maxEmployees,
    ),
    stock: biz.hasStock ? biz.baseDemand : 0,
    marketing: 2000,
    loan: 0,
    investment: 0,
    insurance: false,
    apps: Boolean(biz.deliveryOnly),
    launder: 0,
    bribe: 0,
    security: 0,
    attack: false,
    front: 'nenhuma',
    produce: biz.harvestLag || biz.machineOutput || biz.buildMonths ? biz.baseDemand : 0,
    sell: biz.harvestLag ? biz.baseDemand : 0,
    forward: 0,
    machines: biz.startMachines ?? 0,
    volumeDiscount: 0,
    promo: 0,
    raise: 'accept',
    overbooking: 0,
    cancelPolicy: 'flexivel',
    buyVehicles: 0,
    sellVehicles: 0,
    maintenance: 'preventiva',
    commission: TRANSPORT.app.defaultCommission,
    buyProperties: 0,
    sellProperties: 0,
    financeShare: CONSTRUCTION.defaultFinance,
    // Economia completa: oferta o que a equipe produz e pede o insumo do mês seguinte, pelo preço de referência.
    offer: biz.chainOutput ? biz.baseDemand : 0,
    minPrice: biz.chainOutput ? ECONOMY.reference[biz.chainOutput] : 0,
    order: biz.chainInput ? biz.baseDemand : 0,
    maxPrice: biz.chainInput ? Math.round(ECONOMY.reference[biz.chainInput] * ECONOMY.externalBuy * 100) / 100 : 0,
    dilemma: 'decline',
  }
}

/** Corrige qualquer valor fora das regras. `team` é o estado antes do mês (null no mês 1). */
export function sanitizeDecision(
  raw: Partial<Decision>,
  team: TeamState | null,
  round: number,
  rounds: number,
  mode: ModeId = 'classico',
): Decision {
  const options = MODES[mode].businesses
  const business: BusinessId =
    team?.business ?? (raw.business && options.includes(raw.business) ? raw.business : options[0])
  const biz = BUSINESSES[business]
  const allowed = allowedLocations(business)
  const fallbackLocation = team?.location ?? allowed[0]
  const location = raw.location && allowed.includes(raw.location) ? raw.location : fallbackLocation
  const quality = raw.quality && raw.quality in QUALITY ? raw.quality : 'padrao'
  const price = clamp(finite(raw.price, biz.refPrice), biz.refPrice * PRICE_RATIO_MIN, biz.refPrice * PRICE_RATIO_MAX)
  const crime = MODES[mode].mechanics.crime === true
  // Matéria-prima: o preço é a cotação do mercado; não há qualidade, marketing nem compra de estoque.
  const commodities = MODES[mode].mechanics.commodities === true
  const industry = MODES[mode].mechanics.industry === true
  const retail = MODES[mode].mechanics.retail === true
  const tourism = MODES[mode].mechanics.tourism === true
  // Transporte: a venda sai da frota do começo do mês (a empresa nova começa com a frota do negócio).
  const transport = MODES[mode].mechanics.transport === true
  const hasFleet = transport && biz.vehiclePrice !== undefined
  const vehicles = hasFleet ? fleetSize(team?.fleet ?? startingFleet(biz)) : 0
  const sellVehicles = hasFleet ? Math.round(clamp(finite(raw.sellVehicles, 0), 0, vehicles)) : 0
  // Construção: obras novas até a capacidade da equipe; venda de imóveis até os que a empresa tem.
  const construction = MODES[mode].mechanics.construction === true
  const builder = construction && biz.buildMonths !== undefined
  const landlord = construction && biz.propertyPrice !== undefined
  const properties = landlord ? propertyCount(team?.properties ?? startingProperties(biz)) : 0
  const sellProperties = landlord ? Math.round(clamp(finite(raw.sellProperties, 0), 0, properties)) : 0
  const machines = industry
    ? Math.round(clamp(finite(raw.machines, biz.startMachines ?? 1), 1, INDUSTRY.maxMachines))
    : 0
  const employees = Math.round(clamp(finite(raw.employees, 1), 1, biz.maxEmployees))
  // Economia completa: o preço pedido no mercado entre equipes fica entre metade e o dobro da referência do produto.
  const economy = MODES[mode].mechanics.economy === true
  const marketPrice = (value: number | undefined, product: ProductId) =>
    Math.round(
      clamp(
        finite(value, ECONOMY.reference[product]),
        ECONOMY.reference[product] * ECONOMY.minPriceRatio,
        ECONOMY.reference[product] * ECONOMY.maxPriceRatio,
      ) * 100,
    ) / 100
  const currentFront = team?.front ?? 'nenhuma'
  const nextFront =
    raw.front && CRIME.frontOrder.indexOf(raw.front) > CRIME.frontOrder.indexOf(currentFront) ? raw.front : currentFront

  return {
    business,
    location,
    price: commodities ? biz.refPrice : Math.round(price * 100) / 100,
    quality: commodities ? 'padrao' : quality,
    employees,
    stock: biz.hasStock && !commodities ? Math.round(clamp(finite(raw.stock, 0), 0, MAX_STOCK)) : 0,
    marketing: commodities ? 0 : Math.round(clamp(finite(raw.marketing, 0), 0, MAX_MARKETING)),
    loan: Math.round(clamp(finite(raw.loan, 0), 0, maxLoan(team, round, rounds))),
    investment: Math.round(clamp(finite(raw.investment, 0), 0, maxInvestment(team, round, rounds))),
    insurance: !crime && raw.insurance === true,
    apps: MODES[mode].mechanics.deliveryApps === true && (biz.deliveryOnly === true || raw.apps === true),
    launder: crime ? Math.round(clamp(finite(raw.launder, 0), 0, MAX_MARKETING)) : 0,
    bribe: crime ? Math.round(clamp(finite(raw.bribe, 0), 0, CRIME.maxBribe)) : 0,
    security: crime ? Math.round(clamp(finite(raw.security, 0), 0, CRIME.maxSecurity)) : 0,
    attack: crime && raw.attack === true,
    front: crime ? nextFront : 'nenhuma',
    produce: commodities
      ? Math.round(
          clamp(finite(raw.produce, 0), 0, productionCapacity(biz, location, employees, team?.bonusAttraction ?? 1)),
        )
      : industry
        ? Math.round(clamp(finite(raw.produce, 0), 0, factoryCapacity(biz, employees, machines, quality).total))
        : builder
          ? Math.round(
              clamp(
                finite(raw.produce, 0),
                0,
                Math.max(0, buildCapacity(biz, employees, quality) - unitsInProgress(team?.projects, round)),
              ),
            )
          : 0,
    sell: commodities ? Math.round(clamp(finite(raw.sell, 0), 0, MAX_STOCK)) : 0,
    // A venda antecipada é entregue no mês seguinte: não vale no último mês.
    forward: commodities && round < rounds ? Math.round(clamp(finite(raw.forward, 0), 0, MAX_STOCK)) : 0,
    machines,
    volumeDiscount: industry
      ? Math.round(clamp(finite(raw.volumeDiscount, 0), 0, INDUSTRY.maxVolumeDiscount) * 100) / 100
      : 0,
    promo: retail ? Math.round(clamp(finite(raw.promo, 0), 0, RETAIL.maxPromo) * 100) / 100 : 0,
    raise: raw.raise === 'decline' ? 'decline' : 'accept',
    overbooking: tourism ? Math.round(clamp(finite(raw.overbooking, 0), 0, TOURISM.maxOverbooking) * 100) / 100 : 0,
    cancelPolicy: raw.cancelPolicy === 'rigida' ? 'rigida' : 'flexivel',
    buyVehicles: hasFleet
      ? Math.round(clamp(finite(raw.buyVehicles, 0), 0, Math.max(0, TRANSPORT.maxVehicles - vehicles + sellVehicles)))
      : 0,
    sellVehicles,
    maintenance: hasFleet && raw.maintenance && raw.maintenance in TRANSPORT.maintenance ? raw.maintenance : 'preventiva',
    commission:
      transport && biz.ridesPerDriver
        ? Math.round(
            clamp(
              finite(raw.commission, TRANSPORT.app.defaultCommission),
              TRANSPORT.app.minCommission,
              TRANSPORT.app.maxCommission,
            ) * 100,
          ) / 100
        : 0,
    buyProperties: landlord
      ? Math.round(
          clamp(finite(raw.buyProperties, 0), 0, Math.max(0, CONSTRUCTION.maxProperties - properties + sellProperties)),
        )
      : 0,
    sellProperties,
    financeShare:
      builder || landlord
        ? Math.round(clamp(finite(raw.financeShare, CONSTRUCTION.defaultFinance), 0, CONSTRUCTION.maxFinance) * 100) / 100
        : 0,
    // Economia completa: oferta até o que a equipe produz; a compra do último mês chegaria depois do fim.
    offer:
      economy && biz.chainOutput
        ? Math.round(clamp(finite(raw.offer, 0), 0, Math.min(ECONOMY.maxUnits, chainCapacity(biz, employees, quality))))
        : 0,
    minPrice: economy && biz.chainOutput ? marketPrice(raw.minPrice, biz.chainOutput) : 0,
    order:
      economy && biz.chainInput && round < rounds
        ? Math.round(clamp(finite(raw.order, 0), 0, ECONOMY.maxUnits))
        : 0,
    maxPrice: economy && biz.chainInput ? marketPrice(raw.maxPrice, biz.chainInput) : 0,
    dilemma: raw.dilemma === 'accept' ? 'accept' : 'decline',
  }
}
