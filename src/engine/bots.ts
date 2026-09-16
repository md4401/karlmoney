import {
  AFFINITY,
  BUSINESSES,
  CITY_BASE_TEAMS,
  COMMODITY,
  CONSTRUCTION,
  CRIME,
  ECONOMY,
  DELIVERY_APPS,
  INDUSTRY,
  LOCATIONS,
  MKT_CARRYOVER,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  QUALITY_IDS,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
  TRANSPORT,
  type BusinessConfig,
  type LocationConfig,
} from './config'
import { dilemmaNumbers } from './dilemmas'
import { activeEvents, modifiersFor } from './events'
import { monthContext, normalizeState } from './game'
import { MODES, type ModeConfig } from './modes'
import { previewMonth } from './preview'
import { seededRandom } from './rng'
import { calendarMonth } from './calendar'
import { openQuotes, startingHoldings } from './sectors/commodities'
import { purchaseToSell, seasonIndex } from './sectors/retail'
import { returnRate } from './sectors/online'
import { averageWear, fleetBreakChance } from './sectors/transport'
import { tenantChurn } from './sectors/construction'
import {
  allowedLocations,
  buildLag,
  chainCapacity,
  chainInputUnits,
  clamp,
  defaultDecision,
  deliveryApps,
  devEffortFor,
  financingRate,
  fleetSize,
  frontUpgradeCost,
  harvestLag,
  marketingAttraction,
  maxLoan,
  monthsUntilEnd,
  productionCapacity,
  propertyCount,
  propertyPriceNow,
  rampAt,
  sanitizeDecision,
  spaceCost,
  startingFleet,
  startingProperties,
  unitsInProgress,
} from './rules'
import { closeMonth } from './simulate'
import type {
  BotLevel,
  BusinessId,
  Decision,
  DilemmaId,
  FrontId,
  GameState,
  LocationId,
  MonthResult,
  Quality,
  TeamRef,
  TeamState,
} from './types'

export const BOT_LEVELS: Record<BotLevel, { label: string; description: string }> = {
  facil: {
    label: 'Fácil',
    description: 'Erra no estoque, nos funcionários e no preço, e responde aos dilemas no chute.',
  },
  medio: {
    label: 'Médio',
    description: 'Planeja pela procura do mês anterior e usa o preço de referência.',
  },
  dificil: {
    label: 'Difícil',
    description: 'Calcula a procura como o jogo, ajusta preço e qualidade e escolhe bem os dilemas e as regras do modo.',
  },
}

export const BOT_LEVEL_IDS = Object.keys(BOT_LEVELS) as BotLevel[]

/** Quem enviou as decisões de um bot (aparece na lista de equipes). */
export const BOT_BY = '🤖 Bot'

export const BOT_NAMES = [
  'Tubarão Veloz',
  'Coruja Esperta',
  'Leão Dourado',
  'Raposa Ágil',
  'Falcão Certeiro',
  'Lobo Guará',
  'Onça Pintada',
  'Tatu Bola',
  'Capivara Zen',
  'Jacaré Sorridente',
  'Tucano Brilhante',
  'Pinguim Gelado',
  'Polvo Rápido',
  'Formiga Operária',
  'Abelha Rainha',
  'Castor Construtor',
  'Golfinho Feliz',
  'Urso Paciente',
  'Gato Curioso',
  'Cavalo-Marinho',
  'Arara Azul',
  'Sabiá Cantor',
  'Mico-Leão',
  'Boto Cor-de-Rosa',
  'Pavão Vaidoso',
  'Camaleão Sabido',
  'Tigre Listrado',
  'Panda Tranquilo',
  'Coelho Saltitante',
  'Esquilo Poupador',
]

/** Nome de bot: sempre começa com 🤖 e cabe no limite de 30 caracteres do nome da equipe. */
export function botName(name: string): string {
  const clean = name.replace(/^\s*🤖\s*/u, '').trim()
  return `🤖 ${clean}`.slice(0, 30).trim()
}

/** Nomes automáticos que ainda não estão em uso na partida (sem diferenciar maiúsculas). */
export function botNames(taken: string[], count: number): string[] {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()))
  const names: string[] = []
  for (let i = 0; names.length < count && i < BOT_NAMES.length * 10; i++) {
    const copy = Math.floor(i / BOT_NAMES.length)
    const name = botName(`${BOT_NAMES[i % BOT_NAMES.length]}${copy ? ` ${copy + 1}` : ''}`)
    if (used.has(name.toLowerCase())) continue
    used.add(name.toLowerCase())
    names.push(name)
  }
  return names
}

export interface BotInput {
  gameId: string
  /** Estado antes de fechar o mês, com o evento e o dilema do mês. */
  state: GameState
  round: number
  teamId: string
  level: BotLevel
  /** Empresas da partida (id e nome). */
  teams: TeamRef[]
  /** Mês 1: negócios e locais já escolhidos por outros bots, para não abrirem todos no mesmo lugar. */
  taken?: { business: BusinessId; location: LocationId }[]
}

const roundPrice = (value: number) => Math.round(value * 100) / 100

function lastResult(state: GameState, teamId: string): MonthResult | undefined {
  for (let i = state.history.length - 1; i >= 0; i--) {
    const result = state.history[i].results[teamId]
    if (result) return result
  }
  return undefined
}

/** Transporte: margem por unidade pelas tabelas (comissão no app; combustível, manutenção e idade da frota). */
function transportUnitProfit(biz: BusinessConfig): number {
  if (biz.ridesPerDriver) return biz.refPrice * TRANSPORT.app.defaultCommission * (1 - TAX_RATE) - biz.unitCost
  const perVehicle = (biz.upkeep ?? 0) + (biz.vehiclePrice ?? 0) * (biz.ageDepreciation ?? 0)
  return (
    biz.refPrice * (1 - TAX_RATE) -
    biz.unitCost -
    (biz.fuelPerUnit ?? 0) * TRANSPORT.fuelRef -
    perVehicle / (biz.vehicleTrips ?? 1)
  )
}

/** Nota de abrir o negócio no local: lucro por mês pelas tabelas do manual ÷ dinheiro que o negócio exige. */
function openingScore(business: BusinessId, location: LocationId, state: GameState, level: BotLevel): number {
  const { rounds, mode } = state.settings
  const biz = BUSINESSES[business]
  const loc = LOCATIONS[location]
  // Matéria-prima: lucro da produção normal pela cotação de referência, nos meses em que há o que vender.
  if (MODES[mode].mechanics.commodities) {
    const perWorker = biz.capacityPerEmployee * (AFFINITY[business][location] ?? 0)
    const staff = Math.ceil(biz.baseDemand / perWorker) * biz.salary
    const unit = biz.refPrice * (1 - (loc.freightRate ?? 0) - TAX_RATE) - biz.unitCost
    const selling = Math.max(1, rounds - harvestLag(biz, rounds) + 1) / rounds
    return ((biz.baseDemand * unit - staff - spaceCost(biz, loc)) * selling) / (biz.setupCost + 20_000)
  }
  // Aluguel de imóveis: rende o aluguel dos imóveis com que a empresa começa, não a procura de um mês.
  if (MODES[mode].mechanics.construction && biz.propertyPrice) {
    const units = biz.startProperties ?? 0
    const rent = units * (biz.refPrice * CONSTRUCTION.startOccupancy * (1 - TAX_RATE) - biz.unitCost)
    const staff = Math.ceil(units / biz.capacityPerEmployee) * biz.salary
    return (rent - staff - spaceCost(biz, loc)) / (biz.setupCost + 20_000)
  }
  let demand =
    biz.baseDemand * loc.movement * (AFFINITY[business][location] ?? 0) * rampAt(biz.ramp, Math.min(3, rounds), rounds)
  if (loc.online) demand *= 0.9
  // Assinaturas se acumulam mês a mês: valem mais do que a procura de um mês.
  if (biz.churn && MODES[mode].mechanics.subscriptions) demand *= Math.min(rounds / 2, 0.5 / biz.churn)
  // Online: a procura sem anúncio depende do negócio, e os clientes que voltam somam aos novos.
  const online = MODES[mode].mechanics.adAuction === true
  if (online) {
    const rate = biz.repeatRate ?? 0
    demand *= ((biz.organicReach ?? 0.3) + 0.66) / 0.96
    demand *= Math.min(1 / (1 - rate), 1 + (rate * (rounds - 1)) / 2)
  }
  // Negócio com poucos funcionários não atende mais do que a capacidade máxima.
  demand = Math.min(demand, biz.maxEmployees * biz.capacityPerEmployee * 0.9)
  const staff = Math.ceil(demand / biz.capacityPerEmployee) * biz.salary
  const industry = MODES[mode].mechanics.industry === true
  const unitProfit = online
    ? biz.refPrice * (1 - (biz.platformFee ?? 0)) + (biz.adRevenue ?? 0) - biz.unitCost
    : industry
      ? biz.refPrice * (1 - TAX_RATE) - biz.unitCost - (biz.rawCost ?? 0)
      : MODES[mode].mechanics.transport
        ? transportUnitProfit(biz)
        : MODES[mode].mechanics.construction && biz.buildMonths
          ? // Construtora: a margem da casa menos os salários dos meses de obra.
            biz.refPrice * (1 - TAX_RATE) - biz.unitCost - (biz.salary * biz.buildMonths) / biz.capacityPerEmployee
          : biz.refPrice - biz.unitCost
  let profit = demand * unitProfit - staff - spaceCost(biz, loc)
  profit -= (devEffortFor(biz, rounds, mode) * biz.salary) / rounds
  if (level === 'dificil' && MODES[mode].mechanics.crime) profit -= (biz.heat ?? 0) * 800
  const machines = industry ? (biz.startMachines ?? 0) * (biz.machinePrice ?? 0) : 0
  return profit / (biz.setupCost + 20_000 + machines)
}

/** Mês 1: o fácil sorteia; o médio sorteia o negócio e escolhe um bom local; o difícil fica entre os 4 melhores. */
function chooseOpening(input: BotInput, state: GameState, random: () => number) {
  const mode = MODES[state.settings.mode]
  const combos = mode.businesses.flatMap((business) =>
    allowedLocations(business).map((location) => ({ business, location })),
  )
  if (input.level === 'facil') return combos[Math.floor(random() * combos.length)]
  const taken = input.taken ?? []
  const ranked = combos
    .map((c) => {
      const crowd = taken.filter((t) => t.business === c.business && t.location === c.location).length
      const score = openingScore(c.business, c.location, state, input.level)
      return { ...c, score: score > 0 ? score * 0.5 ** crowd : score * (1 + crowd) }
    })
    .sort((a, b) => b.score - a.score)
  if (input.level === 'medio') {
    const business = mode.businesses[Math.floor(random() * mode.businesses.length)]
    const options = ranked.filter((c) => c.business === business)
    return options[Math.floor(random() * Math.min(2, options.length))]
  }
  const top = ranked.slice(0, 4)
  return top[Math.floor(random() * top.length)]
}

function choosePricing(
  level: BotLevel,
  biz: BusinessConfig,
  loc: LocationConfig,
  last: MonthResult | undefined,
  subscription: boolean,
  capacityLimited: boolean,
  random: () => number,
): { quality: Quality; price: number } {
  if (level === 'facil') {
    const quality = QUALITY_IDS[Math.floor(random() * QUALITY_IDS.length)]
    return { quality, price: roundPrice(biz.refPrice * (0.75 + random() * 0.6)) }
  }
  if (level === 'medio') return { quality: 'padrao', price: biz.refPrice }
  // Difícil: premium onde o cliente valoriza qualidade (e nas assinaturas, que cancelam menos), se sobra capacidade:
  // premium atende 20% menos clientes por funcionário.
  const quality: Quality =
    !capacityLimited && (subscription || loc.qualitySensitivity >= 1.2) ? 'premium' : 'padrao'
  let ratio = quality === 'premium' ? 1.3 : 1
  if (last && last.demand > 0 && last.decision.quality === quality) {
    ratio = last.decision.price / biz.refPrice
    // Fila sem poder contratar mais: sobe o preço.
    if (last.unserved / last.demand > 0.08 && last.decision.employees >= biz.maxEmployees) ratio *= 1.08
  }
  ratio = clamp(ratio, 0.8, QUALITY[quality].priceLimit * 0.97)
  return { quality, price: roundPrice(biz.refPrice * ratio) }
}

function chooseMarketing(level: BotLevel, loc: LocationConfig, mode: ModeConfig, random: () => number): number {
  if (level === 'facil') return 500 * (1 + Math.floor(random() * 8))
  // No Crime, divulgação chama a polícia.
  if (mode.mechanics.crime) return level === 'dificil' ? 1500 : 2000
  if (loc.online) return level === 'dificil' ? 5000 : 3000
  return level === 'dificil' ? 3000 : 2000
}

function wantsApps(
  level: BotLevel,
  biz: BusinessConfig,
  loc: LocationConfig,
  team: TeamState | null,
  last: MonthResult | undefined,
  mode: ModeConfig,
  random: () => number,
): boolean {
  if (!mode.mechanics.deliveryApps) return false
  if (biz.deliveryOnly) return true
  if (level === 'facil') return random() < 0.5
  if (level === 'medio') return (biz.appAffinity ?? 1) >= 0.5
  const { boost, share } = deliveryApps(mode.id, biz, { apps: true }, team?.reputation ?? START_REPUTATION)
  // Sem capacidade para a procura extra, os apps só trazem fila.
  const demand = last?.demand || biz.baseDemand * loc.movement * (AFFINITY[biz.id][loc.id] ?? 0)
  if (demand * boost * 1.05 > biz.maxEmployees * biz.capacityPerEmployee) return false
  const margin = biz.refPrice - biz.unitCost - biz.salary / biz.capacityPerEmployee
  return (boost - 1) * margin > boost * share * DELIVERY_APPS.fee * biz.refPrice
}

/** Procura pela fórmula do manual, sem concorrência (quando ainda não há um mês de vendas para comparar). */
function formulaDemand(
  state: GameState,
  round: number,
  teamCount: number,
  team: TeamState | null,
  decision: Decision,
): number {
  const { settings } = state
  const biz = BUSINESSES[decision.business]
  const loc = LOCATIONS[decision.location]
  const mods = modifiersFor(
    activeEvents(state.events, round).map((a) => a.event),
    biz.id,
    loc.id,
    decision.quality,
    settings.intensity,
  )
  const priceRatio = clamp(decision.price / biz.refPrice, PRICE_RATIO_MIN, PRICE_RATIO_MAX)
  const price = Math.pow(priceRatio, -loc.priceSensitivity * (biz.priceSensitivity ?? 1) * mods.elasticity)
  const quality = 1 + (QUALITY[decision.quality].attraction - 1) * loc.qualitySensitivity
  const marketing = marketingAttraction(
    loc.online,
    decision.marketing + MKT_CARRYOVER * (team?.mktEffective ?? 0),
    mods.marketing,
    biz.organicReach,
  )
  const reputation = team?.reputation ?? START_REPUTATION
  const weight = MODES[settings.mode].mechanics.reputationWeight ?? 1
  const loyalty = Math.max(0.3, 1 + ((reputation - 50) / 100) * loc.loyalty * weight)
  const apps = deliveryApps(settings.mode, biz, decision, reputation, mods.appDemand)
  const city = Math.max(1, Math.sqrt(teamCount / CITY_BASE_TEAMS))
  return (
    biz.baseDemand *
    loc.movement *
    (AFFINITY[biz.id][loc.id] ?? 0) *
    rampAt(biz.ramp, round, settings.rounds) *
    mods.demand *
    price *
    quality *
    marketing *
    loyalty *
    apps.boost *
    city *
    seasonFor(state, decision.business, round)
  )
}

/** Procura do calendário de um negócio num mês da partida (1 nos modos sem datas). */
function seasonFor(state: GameState, business: BusinessId, round: number): number {
  return MODES[state.settings.mode].mechanics.calendar
    ? seasonIndex(BUSINESSES[business], calendarMonth(state.settings, round))
    : 1
}

/** Varejo: liquida o estoque que sobrou do mês passado quando ele passa do que o mês deve vender (o fácil sorteia). */
function choosePromo(level: BotInput['level'], team: TeamState | null, target: number, random: () => number): number {
  if (level === 'facil') return (team?.stockUnits ?? 0) > target && random() < 0.5 ? 0.3 : 0
  const left = team?.stockUnits ?? 0
  if (target <= 0 || left <= 0) return 0
  const share = left / target
  if (level === 'medio') return share > 0.8 ? 0.2 : 0
  return share > 1.2 ? 0.3 : share > 0.8 ? 0.2 : share > 0.5 ? 0.1 : 0
}

/** Fácil e médio: a procura do mês anterior, corrigida pelos eventos das notícias e pelo calendário. */
function simpleEstimate(
  input: BotInput,
  state: GameState,
  team: TeamState | null,
  decision: Decision,
  last: MonthResult | undefined,
): number {
  if (!last || last.demand <= 0) return formulaDemand(state, input.round, input.teams.length, team, decision)
  const demandMod = (round: number) =>
    modifiersFor(
      activeEvents(state.events, round).map((a) => a.event),
      decision.business,
      decision.location,
      decision.quality,
      state.settings.intensity,
    ).demand
  const season = (round: number) => seasonFor(state, decision.business, round)
  return (last.demand * demandMod(input.round) * season(input.round)) / (demandMod(last.round) * season(last.round))
}

/**
 * Difícil: simula o mês com o próprio motor do jogo. As outras empresas entram com a decisão padrão do negócio
 * delas: o bot só sabe o negócio e o local de cada uma, que aparecem no ranking.
 */
function probeEstimate(input: BotInput, state: GameState, team: TeamState | null, decision: Decision): number {
  if (!team) return formulaDemand(state, input.round, input.teams.length, team, decision)
  const known = input.teams.filter((t) => t.id === input.teamId || state.teams[t.id])
  const decisions: Record<string, Partial<Decision>> = {}
  for (const t of known) {
    const other = state.teams[t.id]
    decisions[t.id] =
      t.id === input.teamId
        ? {
            ...decision,
            employees: BUSINESSES[decision.business].maxEmployees,
            stock: 1_000_000,
            attack: false,
            bribe: 0,
            loan: 0,
          }
        : defaultDecision(other.business, other.location)
  }
  const probe = closeMonth({
    gameId: `${input.gameId}:bot`,
    round: input.round,
    state: { ...state, settings: { ...state.settings, luck: false } },
    teams: known,
    decisions,
    dilemma: 'none',
    randomness: false,
  })
  return probe.history[probe.history.length - 1].results[input.teamId]?.demand ?? 0
}

/**
 * Indústria: máquinas, matéria-prima e produção para os pedidos esperados. O fácil erra as quantidades e sorteia o
 * desconto por volume; o médio produz para os pedidos do mês anterior e dá 5% de desconto quando a margem permite; o
 * difícil escolhe o desconto que dá mais lucro e compra matéria-prima em lote grande quando sobra caixa.
 */
function industryDecision(
  input: BotInput,
  state: GameState,
  team: TeamState | null,
  opening: { business: BusinessId; location: LocationId },
  random: () => number,
): Decision {
  const { round, level } = input
  const { settings } = state
  const mode = MODES[settings.mode]
  const biz = BUSINESSES[opening.business]
  const loc = LOCATIONS[opening.location]
  const hard = level === 'dificil'
  const last = lastResult(state, input.teamId)
  const decision: Decision = {
    ...defaultDecision(opening.business, opening.location),
    ...choosePricing(level, biz, loc, last, false, false, random),
    marketing: chooseMarketing(level, loc, mode, random),
    volumeDiscount: 0,
  }
  // Fácil: com a margem fina da fábrica, preço muito baixo ou premium sem preço de premium dão prejuízo certo.
  if (level === 'facil') {
    decision.price = Math.max(decision.price, roundPrice(biz.refPrice * 0.9))
    if (decision.quality === 'premium' && decision.price < biz.refPrice * 1.15) decision.quality = 'padrao'
  }

  // Pedidos normais esperados (sem os pedidos grandes do desconto por volume).
  const normal = hard
    ? probeEstimate(input, state, team, decision)
    : simpleEstimate(input, state, team, decision, last) *
      (last && last.demand > 0 ? 1 - (last.industry?.bigDemand ?? 0) / last.demand : 1)
  const quality = QUALITY[decision.quality]
  const unitCost =
    (biz.rawCost ?? 0) * quality.costMult + biz.unitCost + biz.salary / (biz.capacityPerEmployee * quality.capacityMult)
  const margin = (price: number) => price * (1 - TAX_RATE) - unitCost
  if (level === 'facil') decision.volumeDiscount = [0, 0.1, 0.2][Math.floor(random() * 3)]
  else if (!hard) decision.volumeDiscount = margin(decision.price * 0.95) > 0 ? 0.05 : 0
  else {
    let best = { discount: 0, value: normal * margin(decision.price) }
    for (const discount of [0.1, 0.15, 0.2]) {
      const value =
        normal * margin(decision.price) + normal * discount * INDUSTRY.bigBuyers * margin(decision.price * (1 - discount))
      if (value > best.value) best = { discount, value }
    }
    decision.volumeDiscount = best.discount
  }

  // Produção, máquinas, funcionários e matéria-prima para os pedidos esperados.
  const expected = normal * (1 + decision.volumeDiscount * INDUSTRY.bigBuyers)
  const target = expected * (level === 'facil' ? 0.7 + random() * 0.7 : 1.05)
  const produce = Math.max(0, Math.ceil(target - (team?.stockUnits ?? 0)))
  const perEmployee = biz.capacityPerEmployee * quality.capacityMult
  decision.produce = produce
  decision.machines = Math.min(INDUSTRY.maxMachines, Math.max(1, Math.ceil(produce / (biz.machineOutput ?? 1))))
  decision.employees = Math.max(1, Math.ceil(produce / perEmployee))
  const rawNeeded = Math.max(0, produce - (team?.rawUnits ?? 0))
  // A menor compra que já tem desconto.
  const lot = Math.min(...INDUSTRY.bulkTiers.map((t) => t.from)) * biz.baseDemand
  decision.stock =
    level === 'facil'
      ? Math.round(rawNeeded * (0.85 + random() * 0.4))
      : hard &&
          rawNeeded > 0 &&
          (biz.rawLoss ?? 0) < 0.03 &&
          monthsUntilEnd(round, settings.rounds) >= 3 &&
          (team?.cash ?? START_CASH) > lot * (biz.rawCost ?? 0) * 1.5
        ? Math.max(rawNeeded, lot)
        : rawNeeded

  const dilemma = settings.dilemmas ? state.dilemmas[round] : undefined
  if (dilemma && dilemma !== 'none') {
    decision.dilemma = chooseDilemma(dilemma, {
      level,
      random,
      biz,
      team,
      decision,
      target,
      perEmployee,
      round,
      rounds: settings.rounds,
      remaining: 0,
    })
    if (hard && dilemma === 'pedido' && decision.dilemma === 'accept') {
      const { lote } = dilemmaNumbers(biz, team?.valuation ?? START_CASH)
      decision.produce += lote
      decision.stock += lote
      decision.machines = Math.min(INDUSTRY.maxMachines, Math.max(decision.machines, Math.ceil(decision.produce / (biz.machineOutput ?? 1))))
      decision.employees = Math.max(decision.employees, Math.ceil(decision.produce / perEmployee))
    }
  }

  if (settings.luck) {
    decision.insurance = hard ? settings.intensity === 'forte' : level === 'medio' && settings.intensity === 'forte'
  }

  // Médio e difícil pegam empréstimo se os gastos passarem do caixa mais o que devem vender.
  if (level !== 'facil') {
    const preview = previewMonth(team, decision, round, monthContext(state, round))
    const sales = Math.min(preview.stockAvailable, expected) * decision.price * (1 - TAX_RATE)
    const floor = hard ? 1000 : 0
    const gap = preview.cashAfterSpend + sales * 0.8 - floor
    if (gap < 0 && preview.maxLoan > 0) decision.loan = Math.min(preview.maxLoan, Math.ceil(-gap / 1000) * 1000)
  }
  return sanitizeDecision(decision, team, round, settings.rounds, settings.mode)
}

/**
 * Matéria-prima: quanto produzir, quanto vender e quanto vender antecipado. O fácil erra a produção e vende no chute;
 * o médio produz o normal e vende tudo; o difícil produz mais quando a margem compensa, guarda quando a previsão é
 * de alta e vende antecipado quando é de queda.
 */
function commodityDecision(
  input: BotInput,
  state: GameState,
  team: TeamState | null,
  opening: { business: BusinessId; location: LocationId },
  random: () => number,
): Decision {
  const { round, level } = input
  const { settings } = state
  const rounds = settings.rounds
  const biz = BUSINESSES[opening.business]
  const loc = LOCATIONS[opening.location]
  const hard = level === 'dificil'
  const decision: Decision = defaultDecision(opening.business, opening.location)
  const quote = state.quotes?.[round]?.[biz.id] ?? openQuotes({ gameId: input.gameId, round }, state, round)[biz.id]
  const open = quote?.open ?? biz.refPrice
  const forecast = quote?.forecast ?? biz.refPrice
  const lastMonth = round >= rounds
  const holdings = team ?? startingHoldings(biz)
  const ready = (month: number) =>
    (holdings.pipeline ?? []).filter((h) => h.ready === month).reduce((sum, h) => sum + h.units, 0)
  const due = team?.forwardUnits ?? 0
  const sellable = Math.max(0, holdings.stockUnits + ready(round) - due)
  const lag = harvestLag(biz, rounds)
  const perWorker = productionCapacity(biz, opening.location, 1000, team?.bonusAttraction ?? 1) / 1000

  // Produção
  let produce = biz.baseDemand
  if (level === 'facil') produce = Math.round(biz.baseDemand * (0.5 + random()))
  else if (round + lag > rounds) produce = 0
  else if (hard) {
    const expected = lag > 1 ? forecast + COMMODITY.reversion * (biz.refPrice - forecast) : forecast
    const margin =
      expected * (1 - (loc.freightRate ?? 0) - TAX_RATE) - biz.unitCost - biz.salary / Math.max(1, perWorker)
    produce = Math.round(biz.baseDemand * (margin > expected * 0.15 ? 1.25 : margin < 0 ? 0.5 : 1))
  }
  decision.produce = produce
  decision.employees = Math.max(1, Math.ceil(produce / Math.max(1, perWorker)))

  // Vendas e venda antecipada
  if (level === 'facil') {
    decision.sell = Math.round(sellable * (0.5 + random() * 0.5))
    decision.forward = !lastMonth && random() < 0.2 ? Math.round(biz.baseDemand * 0.3) : 0
  } else if (hard) {
    const holdGain = forecast * (1 - biz.stockLoss) - (biz.storageCost ?? 0)
    decision.sell = !lastMonth && biz.stockLoss < 0.1 && holdGain > open * 1.03 ? Math.round(sellable * 0.3) : sellable
    const nextAvailable = (sellable - decision.sell) * (1 - biz.stockLoss) + ready(round + 1)
    decision.forward = !lastMonth && forecast < open * 0.95 ? Math.floor(nextAvailable * 0.6) : 0
  } else {
    decision.sell = sellable
    decision.forward = 0
  }

  const dilemma = settings.dilemmas ? state.dilemmas[round] : undefined
  if (dilemma && dilemma !== 'none') {
    const numbers = dilemmaNumbers(biz, team?.valuation ?? START_CASH)
    const cash = team?.cash ?? START_CASH
    if (level === 'facil') decision.dilemma = random() < 0.5 ? 'accept' : 'decline'
    else if (dilemma === 'pedido' && hard && numbers.pedidoPrice > open * 0.97 && sellable >= numbers.lote) {
      decision.dilemma = 'accept'
      decision.sell = Math.max(0, decision.sell - numbers.lote)
    } else if (dilemma === 'aumento') decision.dilemma = 'accept'
    else if (dilemma === 'sustentavel')
      decision.dilemma = (team?.reputation ?? START_REPUTATION) < (hard ? 70 : 60) ? 'accept' : 'decline'
    else if (dilemma === 'fundo') decision.dilemma = hard && cash < 15_000 ? 'accept' : 'decline'
    else if (dilemma === 'reforma')
      decision.dilemma =
        monthsUntilEnd(round, rounds) >= 3 && cash > numbers.reformCost * (hard ? 2 : 3) ? 'accept' : 'decline'
  }

  if (settings.luck) {
    decision.insurance = hard
      ? settings.intensity === 'forte' || ['graos', 'cafe', 'pesca'].includes(biz.id)
      : level === 'medio' && settings.intensity === 'forte'
  }

  // Médio e difícil pegam empréstimo se os gastos passarem do caixa mais o que vão vender.
  if (level !== 'facil') {
    const preview = previewMonth(team, decision, round, monthContext(state, round))
    const sales = decision.sell * open * (1 - (loc.freightRate ?? 0) - TAX_RATE)
    const floor = hard ? 1000 : 0
    const gap = preview.cashAfterSpend + sales - floor
    if (gap < 0 && preview.maxLoan > 0) decision.loan = Math.min(preview.maxLoan, Math.ceil(-gap / 1000) * 1000)
  }
  return sanitizeDecision(decision, team, round, rounds, settings.mode)
}

/**
 * Online (difícil): o gasto com anúncios que deixa mais dinheiro, contando que parte dos clientes novos volta nos
 * meses que faltam.
 */
function bestAdSpend(input: BotInput, state: GameState, team: TeamState | null, decision: Decision): number {
  const biz = BUSINESSES[decision.business]
  const quality = QUALITY[decision.quality]
  const rate = returnRate(biz, team?.reputation ?? START_REPUTATION, decision.quality)
  const later = monthsUntilEnd(input.round, state.settings.rounds) - 1
  const lifetime = rate > 0 ? 1 + (rate * (1 - rate ** later)) / (1 - rate) : 1
  const margin =
    decision.price * (1 - (biz.platformFee ?? 0) - TAX_RATE) +
    (biz.adRevenue ?? 0) * (1 - TAX_RATE) -
    biz.unitCost * quality.costMult -
    biz.salary / (biz.capacityPerEmployee * quality.capacityMult)
  let best = { spend: 0, value: -Infinity }
  for (const spend of [0, 1500, 3000, 5000, 8000, 12_000]) {
    const demand = probeEstimate(input, state, team, { ...decision, marketing: spend })
    const value = demand * margin * lifetime - spend
    if (value > best.value) best = { spend, value }
  }
  return best.spend
}

function chooseDilemma(
  id: DilemmaId,
  c: {
    level: BotLevel
    random: () => number
    biz: BusinessConfig
    team: TeamState | null
    decision: Decision
    target: number
    perEmployee: number
    round: number
    rounds: number
    /** Trabalho que falta no produto (Tecnologia). */
    remaining: number
  },
): 'accept' | 'decline' {
  if (c.level === 'facil') return c.random() < 0.5 ? 'accept' : 'decline'
  const hard = c.level === 'dificil'
  const numbers = dilemmaNumbers(c.biz, c.team?.valuation ?? START_CASH)
  const cash = c.team?.cash ?? START_CASH
  const spare = c.decision.employees * c.perEmployee - c.target
  const monthsLeft = monthsUntilEnd(c.round, c.rounds)
  const accept = (yes: boolean) => (yes ? 'accept' : 'decline')
  switch (id) {
    case 'pedido':
      return accept(c.remaining === 0 && (hard || spare >= numbers.lote))
    case 'influenciador':
      return accept(hard && c.target * c.decision.price * 0.18 * 0.4 > numbers.influencerFee)
    case 'aumento':
      return 'accept'
    case 'sustentavel':
      return accept((c.team?.reputation ?? START_REPUTATION) < (hard ? 70 : 60))
    case 'fundo':
      return accept(hard && cash < 15_000)
    case 'promocao':
      return accept(hard && c.remaining === 0 && spare >= c.target * 0.6)
    case 'reforma':
      return accept(monthsLeft >= 3 && cash > numbers.reformCost * (hard ? 2 : 3))
  }
}

function crimeChoices(
  decision: Decision,
  c: {
    level: BotLevel
    random: () => number
    team: TeamState | null
    last: MonthResult | undefined
    state: GameState
    teamId: string
  },
) {
  const heat = c.team?.heat ?? CRIME.startHeat
  const dirty = c.team?.dirtyCash ?? 0
  const cash = c.team?.cash ?? START_CASH
  if (c.level === 'facil') {
    decision.launder = Math.round(dirty * c.random())
    decision.bribe = c.random() < 0.2 ? 3000 : 0
    decision.attack = c.random() < 0.15
    return
  }
  const hard = c.level === 'dificil'
  decision.launder = 1_000_000
  decision.security = hard && heat >= 40 ? 6000 : 2000
  decision.bribe = hard ? (heat >= 35 ? 3000 : 0) : heat >= 50 ? 2000 : 0
  // Fachada maior quando o dinheiro sujo não cabe na atual, sem gastar mais de 60% do caixa limpo.
  const lastProfit = Math.max(0, c.last?.profit ?? 0)
  const flow = dirty + lastProfit
  const current = c.team?.front ?? 'nenhuma'
  const wanted: FrontId = hard
    ? lastProfit > 30_000
      ? 'cambio'
      : lastProfit > 12_000
        ? 'bistro'
        : flow > 8000
          ? 'lavajato'
          : 'nenhuma'
    : flow > 10_000
      ? 'lavajato'
      : 'nenhuma'
  const order = CRIME.frontOrder
  if (order.indexOf(wanted) > order.indexOf(current) && frontUpgradeCost(current, wanted) <= cash * 0.6) {
    decision.front = wanted
  }
  const rivals = Object.values(c.state.teams).filter(
    (t) => t.id !== c.teamId && t.location === decision.location,
  ).length
  decision.attack = hard && rivals > 0 && (c.team?.reputation ?? START_REPUTATION) >= 55 && heat < 40
}

/**
 * Transporte: o fácil erra a compra de veículos e sorteia a manutenção e a comissão; o médio compra o que falta quando o
 * caixa e o empréstimo pagam e faz a preventiva; o difícil também vende o que ficaria parado, faz a completa quando a
 * frota está gasta e ajusta a comissão para os motoristas ganharem perto do que esperam.
 */
function transportChoices(
  decision: Decision,
  c: {
    level: BotLevel
    random: () => number
    biz: BusinessConfig
    team: TeamState | null
    target: number
    state: GameState
    round: number
  },
) {
  const { level, random, biz, team, state, round } = c
  const rounds = state.settings.rounds
  const hard = level === 'dificil'
  if (level === 'facil') {
    decision.price = Math.max(decision.price, roundPrice(biz.refPrice * 0.9))
    if (decision.quality === 'premium' && decision.price < biz.refPrice * 1.15) decision.quality = 'padrao'
  }
  // Premium atende menos por veículo e pede motoristas mais caros: com a frota limitada pelo caixa, o difícil fica no
  // padrão.
  if (hard && decision.quality === 'premium') {
    decision.quality = 'padrao'
    decision.price = biz.refPrice
  }
  const quality = QUALITY[decision.quality]
  const staffFor = (units: number) =>
    Math.min(biz.maxEmployees, Math.max(1, Math.ceil(units / (biz.capacityPerEmployee * quality.capacityMult))))
  const mods = modifiersFor(
    activeEvents(state.events, round).map((a) => a.event),
    biz.id,
    decision.location,
    decision.quality,
    state.settings.intensity,
  )

  if (biz.ridesPerDriver) {
    const app = TRANSPORT.app
    if (level === 'facil') decision.commission = [0.2, 0.25, 0.3][Math.floor(random() * 3)]
    else if (!hard) decision.commission = app.defaultCommission
    else {
      // A comissão que deixa o mês cheio dos motoristas no ganho que eles esperam, sem sair muito dos 25%.
      const fuel = state.fuel?.[round]?.price ?? TRANSPORT.fuelRef
      const income = app.driverIncome * mods.driverIncome * app.qualityIncome[decision.quality]
      const costs = (biz.fuelPerUnit ?? 0) * fuel + (biz.driverCost ?? 0) * app.qualityCarCost[decision.quality]
      const commission = 1 - (income / biz.ridesPerDriver + costs) / decision.price
      decision.commission = Math.round(clamp(commission, 0.22, 0.28) * 100) / 100
    }
    decision.employees = staffFor(c.target)
    return
  }

  const fleet = team?.fleet ?? startingFleet(biz)
  const vehicles = fleetSize(fleet)
  const monthsLeft = monthsUntilEnd(round, rounds)
  decision.maintenance =
    level === 'facil'
      ? (['nenhuma', 'preventiva', 'preventiva', 'completa'] as const)[Math.floor(random() * 4)]
      : hard && averageWear(fleet) > 45 && monthsLeft >= 3
        ? 'completa'
        : 'preventiva'
  const perVehicle =
    (biz.vehicleTrips ?? 1) * quality.capacityMult * (1 - fleetBreakChance(fleet) * TRANSPORT.breakDowntime)
  const needed = Math.ceil(c.target / perVehicle)
  // Compra só o que o caixa (e, no médio e no difícil, o empréstimo) paga, guardando dinheiro para o mês.
  const price = Math.round((biz.vehiclePrice ?? 0) * mods.vehiclePrice)
  const cash = (team?.cash ?? START_CASH) - (team ? 0 : biz.setupCost) - 15_000
  const room = level === 'facil' ? 0 : maxLoan(team, round, rounds)
  const affordable = price > 0 ? Math.max(0, Math.floor((cash + room) / price)) : 0
  let buy = Math.min(Math.max(0, needed - vehicles), affordable)
  if (level === 'facil' && random() < 0.5) buy = Math.min(affordable, Math.round(buy * random() * 2))
  // O difícil vende o que sobra muito (deixa dois de folga para a procura crescer) quando ainda faltam meses para a
  // venda compensar.
  const sell = hard && round > 1 && monthsLeft >= 6 ? Math.max(0, vehicles - needed - 2) : 0
  const capacity = (vehicles + buy - sell) * perVehicle
  // Sem caixa para os veículos que faltam, o difícil sobe o preço e anuncia menos em vez de deixar clientes sem atender.
  if (hard && c.target > capacity * 1.05) {
    decision.price = roundPrice(Math.max(decision.price, biz.refPrice * 1.1))
    decision.marketing = Math.min(decision.marketing, 1500)
  }
  decision.buyVehicles = buy
  decision.sellVehicles = sell
  decision.employees = staffFor(Math.min(c.target, capacity))
}

/**
 * Construção: o fácil erra as obras e a compra de imóveis e sorteia o financiamento; o médio começa obras para a procura
 * dos próximos meses, compra imóveis quando faltam vagos e financia metade; o difícil não começa obra que só fica pronta
 * depois do fim, financia menos quando os juros sobem e só compra imóvel quando o aluguel paga os juros.
 */
function constructionChoices(
  decision: Decision,
  c: {
    level: BotLevel
    random: () => number
    biz: BusinessConfig
    team: TeamState | null
    target: number
    last: MonthResult | undefined
    state: GameState
    round: number
  },
) {
  const { level, random, biz, team, state, round } = c
  const rounds = state.settings.rounds
  const hard = level === 'dificil'
  if (level === 'facil') {
    decision.price = Math.max(decision.price, roundPrice(biz.refPrice * 0.9))
    if (decision.quality === 'premium' && decision.price < biz.refPrice * 1.15) decision.quality = 'padrao'
  }
  const quality = QUALITY[decision.quality]
  const staffFor = (units: number) =>
    Math.min(biz.maxEmployees, Math.max(1, Math.ceil(units / (biz.capacityPerEmployee * quality.capacityMult))))
  const mods = modifiersFor(
    activeEvents(state.events, round).map((a) => a.event),
    biz.id,
    decision.location,
    decision.quality,
    state.settings.intensity,
  )
  const rate = financingRate(mods)
  decision.financeShare =
    level === 'facil'
      ? [0, 0.3, 0.5, 0.7][Math.floor(random() * 4)]
      : hard && rate > CONSTRUCTION.rate + 0.003
        ? 0.3
        : CONSTRUCTION.defaultFinance
  const cash = (team?.cash ?? START_CASH) - (team ? 0 : biz.setupCost) - 15_000
  const room = level === 'facil' ? 0 : maxLoan(team, round, rounds)

  if (biz.buildMonths) {
    const lag = buildLag(biz, rounds)
    const projects = team?.projects ?? []
    const ready = projects.filter((x) => x.ready <= round).reduce((sum, x) => sum + x.units, 0)
    const stock = (team ? team.stockUnits : (biz.startHomes ?? 0)) + ready
    const inProgress = unitsInProgress(projects, round)
    // Casas para (meses de obra + 1) meses de procura; médio e difícil não começam o que só fica pronto depois do fim.
    const useful = level === 'facil' || round + lag <= rounds
    const wanted = useful ? Math.max(0, Math.ceil(c.target * (lag + 1)) - stock - inProgress) : 0
    const unitCost = biz.unitCost * (1 + (quality.costMult - 1) * (biz.qualityCostSpread ?? 1)) * mods.cost
    const perMonthCash = (unitCost / lag) * (1 - decision.financeShare)
    const ongoingCash = projects.filter((x) => x.ready > round).reduce((sum, x) => sum + x.perMonth * (1 - x.share), 0)
    const affordable = perMonthCash > 0 ? Math.max(0, Math.floor((cash + room - ongoingCash) / perMonthCash)) : wanted
    decision.produce =
      level === 'facil' ? Math.min(affordable, Math.round(wanted * (0.5 + random()))) : Math.min(wanted, affordable)
    decision.employees = staffFor(inProgress + decision.produce)
    return
  }

  if (biz.propertyPrice) {
    const units = propertyCount(team?.properties ?? startingProperties(biz))
    const tenants = Math.min(team?.tenants ?? Math.round(units * CONSTRUCTION.startOccupancy), units)
    const staying = tenants * (1 - tenantChurn(biz, decision.quality, decision.price / biz.refPrice, mods.churn))
    // Quem procurou imóvel no mês passado (no mês 1, a procura base).
    const lookers = c.last?.construction?.rental?.lookers ?? biz.baseDemand
    const price = propertyPriceNow(biz, round)
    const perUnitCash = price * (1 - decision.financeShare)
    const need = Math.max(0, Math.ceil(staying + lookers - units))
    let buy = perUnitCash > 0 ? Math.min(need, Math.max(0, Math.floor((cash + room) / perUnitCash))) : 0
    // O difícil só compra quando o aluguel paga os juros da parte financiada e o custo do imóvel.
    if (hard && decision.price * (1 - TAX_RATE) < price * decision.financeShare * rate + biz.unitCost) buy = 0
    if (level === 'facil') buy = random() < 0.5 ? 0 : Math.min(buy + 1, Math.max(0, Math.floor(cash / Math.max(1, perUnitCash))))
    decision.buyProperties = buy
    decision.employees = staffFor(units + buy)
    return
  }

  if (biz.adminFee) {
    decision.employees = staffFor(c.target + (team?.portfolio ?? biz.startPortfolio ?? 0) * (biz.adminEffort ?? 0))
  }
}

/**
 * Economia completa: o fácil sorteia quanto ofertar e os preços; o médio oferta o que produz pelo preço de referência
 * e compra o insumo do mês seguinte pelo preço do fornecedor de fora; o difícil pede um pouco abaixo da referência
 * para vender antes dos outros, produz de acordo com o que conseguiu vender para as equipes e paga menos pelo insumo.
 */
function economyChoices(
  decision: Decision,
  c: {
    level: BotLevel
    random: () => number
    biz: BusinessConfig
    team: TeamState | null
    target: number
    last: MonthResult | undefined
    state: GameState
    round: number
  },
) {
  const { level, random, biz, team, target, last, state, round } = c
  const rounds = state.settings.rounds
  const hard = level === 'dificil'
  const cents = (value: number) => Math.round(value * 100) / 100
  const input = chainInputUnits(team)
  const sold = last?.economy

  if (biz.chainOutput) {
    // Quanto produzir: a escala do negócio; o difícil olha quanto conseguiu vender para as equipes no mês passado.
    const base =
      sold && sold.offered > 0 && level !== 'facil'
        ? sold.soldExternal > sold.soldTeams
          ? // Entregou mais para o comprador de fora do que para as equipes: produz menos no mês seguinte.
            Math.max(1, hard ? sold.soldTeams : Math.round(sold.offered * 0.85))
          : Math.round(sold.offered * (hard ? 1.15 : 1.08))
        : biz.baseDemand
    const wanted = level === 'facil' ? Math.round(base * (0.7 + random() * 0.5)) : base
    decision.employees = Math.min(biz.maxEmployees, Math.max(1, Math.ceil(wanted / biz.capacityPerEmployee)))
    const capacity = chainCapacity(biz, decision.employees, decision.quality)
    decision.offer = Math.max(0, Math.min(wanted, capacity, biz.chainInput ? input : capacity))
    const reference = ECONOMY.reference[biz.chainOutput]
    decision.minPrice =
      level === 'facil'
        ? cents(reference * (0.85 + random() * 0.3))
        : hard
          ? cents(reference * 0.95)
          : reference
  }

  if (biz.chainInput) {
    const reference = ECONOMY.reference[biz.chainInput]
    const external = cents(reference * ECONOMY.externalBuy)
    // Insumo para o mês seguinte: o que está no estoque agora vai ser usado neste mês.
    const capacity = chainCapacity(biz, decision.employees, decision.quality)
    const use = biz.consumer ? target : capacity
    const leftover = Math.max(0, input - use)
    const need = Math.max(0, Math.ceil(use * (hard ? 1.05 : 1.2)) - leftover)
    decision.order = round >= rounds ? 0 : level === 'facil' ? Math.round(need * (0.3 + random())) : need
    // Sem insumo a empresa não produz nada: o preço máximo alcança o fornecedor de fora, que nunca falta.
    decision.maxPrice = level === 'facil' ? cents(reference * (1 + random() * 0.3)) : external
  }
}

/** Decisões de um bot no mês, só com o que uma equipe de pessoas sabe (o próprio resultado, as notícias e o ranking). */
export function botDecision(input: BotInput): Decision {
  const state = normalizeState(input.state)
  const { round, teamId, level } = input
  const { settings } = state
  const mode = MODES[settings.mode]
  const random = seededRandom(`${input.gameId}:${round}:${teamId}:bot`)
  const team = state.teams[teamId] ?? null
  const last = lastResult(state, teamId)
  const opening = team ? { business: team.business, location: team.location } : chooseOpening(input, state, random)
  if (mode.mechanics.commodities) return commodityDecision(input, state, team, opening, random)
  if (mode.mechanics.industry) return industryDecision(input, state, team, opening, random)
  const biz = BUSINESSES[opening.business]
  const loc = LOCATIONS[opening.location]
  const subscription = Boolean(biz.churn && mode.mechanics.subscriptions)
  const expected = last?.demand || biz.baseDemand * loc.movement * (AFFINITY[biz.id][loc.id] ?? 0)
  const capacityLimited =
    expected * 1.1 > biz.maxEmployees * biz.capacityPerEmployee * QUALITY.premium.capacityMult
  const decision: Decision = {
    ...defaultDecision(opening.business, opening.location),
    ...choosePricing(level, biz, loc, last, subscription, capacityLimited, random),
    marketing: chooseMarketing(level, loc, mode, random),
  }
  decision.apps = wantsApps(level, biz, loc, team, last, mode, random)
  if (level === 'dificil' && mode.mechanics.adAuction) decision.marketing = bestAdSpend(input, state, team, decision)

  // Funcionários e estoque para a procura estimada.
  const estimate =
    level === 'dificil'
      ? probeEstimate(input, state, team, decision)
      : simpleEstimate(input, state, team, decision, last)
  const target = estimate * (level === 'facil' ? 0.6 + random() * 0.9 : 1.05)
  const perEmployee = biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult
  const remaining = Math.max(0, devEffortFor(biz, settings.rounds, settings.mode) - (team?.devProgress ?? 0))
  decision.employees = Math.max(1, Math.ceil(target / perEmployee))
  if (remaining > 0) {
    // Tecnologia: equipe para o produto ficar pronto logo (o fácil demora mais).
    const months = level === 'facil' ? 3 : monthsUntilEnd(round, settings.rounds) <= 4 ? 1 : 2
    decision.employees = Math.max(decision.employees, Math.ceil(remaining / months))
  }
  decision.stock = biz.hasStock ? Math.max(0, Math.ceil(target - (team?.stockUnits ?? 0))) : 0
  if (mode.mechanics.retail) {
    // Varejo: a loja só vende parte da mercadoria que tem, e o que sobrou vende mais devagar. Com a mercadoria
    // custando boa parte do preço, errar custa caro: o fácil erra menos que nos outros modos, não vende abaixo de
    // 90% da referência e não compra premium sem preço de premium.
    if (level === 'facil') {
      decision.price = Math.max(decision.price, roundPrice(biz.refPrice * 0.9))
      if (decision.quality === 'premium' && decision.price < biz.refPrice * 1.15) decision.quality = 'padrao'
    }
    const wanted = level === 'facil' ? estimate * (0.85 + random() * 0.35) : target
    decision.employees = Math.min(
      biz.maxEmployees,
      Math.max(1, Math.ceil(wanted / (biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult))),
    )
    decision.promo = choosePromo(level, team, wanted, random)
    decision.stock = purchaseToSell(biz, wanted, team?.stockUnits ?? 0, decision.promo)
  }
  // Serviços: médio e difícil aceitam o pedido de aumento; o fácil recusa metade das vezes.
  if (mode.mechanics.services) decision.raise = level === 'facil' && random() < 0.5 ? 'decline' : 'accept'
  // Turismo: médio e difícil usam a política flexível e pouco overbooking. O fácil sorteia, mas erra menos o tamanho da
  // equipe que nos outros modos, não vende abaixo de 90% da referência e não faz premium sem preço de premium.
  if (mode.mechanics.tourism) {
    decision.overbooking = level === 'facil' ? [0, 0.1][Math.floor(random() * 2)] : 0.05
    decision.cancelPolicy = level === 'facil' && random() < 0.5 ? 'rigida' : 'flexivel'
    if (level === 'facil') {
      decision.price = Math.max(decision.price, roundPrice(biz.refPrice * 0.9))
      if (decision.quality === 'premium' && decision.price < biz.refPrice * 1.15) decision.quality = 'padrao'
      decision.employees = Math.min(
        biz.maxEmployees,
        Math.max(
          1,
          Math.ceil((estimate * (0.75 + random() * 0.55)) / (biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult)),
        ),
      )
    }
    // Agência e pousada repassam quase todo o custo: premium quase não dá margem, então médio e difícil ficam no padrão.
    if (level !== 'facil' && (biz.qualityCostSpread ?? 1) < 0.8 && decision.quality === 'premium') {
      decision.quality = 'padrao'
      decision.price = biz.refPrice
      decision.employees = Math.min(biz.maxEmployees, Math.max(1, Math.ceil(target / biz.capacityPerEmployee)))
    }
  }
  // Transporte: veículos (ou a comissão do app), manutenção e funcionários para a procura estimada.
  if (mode.mechanics.transport) transportChoices(decision, { level, random, biz, team, target, state, round })
  // Construção: obras, imóveis ou contratos, financiamento e funcionários para a procura estimada.
  if (mode.mechanics.construction) constructionChoices(decision, { level, random, biz, team, target, last, state, round })
  // Economia completa: oferta no mercado entre equipes, preços e compra do insumo do mês seguinte.
  if (mode.mechanics.economy) economyChoices(decision, { level, random, biz, team, target, last, state, round })

  const dilemma = settings.dilemmas ? state.dilemmas[round] : undefined
  if (dilemma && dilemma !== 'none') {
    decision.dilemma = chooseDilemma(dilemma, {
      level,
      random,
      biz,
      team,
      decision,
      target,
      perEmployee,
      round,
      rounds: settings.rounds,
      remaining,
    })
    if (level === 'dificil' && dilemma === 'pedido' && decision.dilemma === 'accept') {
      const { lote } = dilemmaNumbers(biz, team?.valuation ?? START_CASH)
      decision.employees = Math.max(decision.employees, Math.ceil((target + lote) / perEmployee))
      if (biz.hasStock) decision.stock += lote
    }
  }

  if (mode.mechanics.crime) {
    crimeChoices(decision, { level, random, team, last, state, teamId })
  } else if (settings.luck) {
    decision.insurance =
      level === 'dificil'
        ? biz.setupCost >= 20_000 || settings.intensity === 'forte'
        : level === 'medio' && settings.intensity === 'forte'
  }

  // Médio e difícil pegam empréstimo para não terminar o mês no vermelho.
  if (level !== 'facil') {
    const preview = previewMonth(team, decision, round, monthContext(state, round))
    const floor = level === 'dificil' ? 1000 : 0
    if (preview.cashAfterSpend < floor && preview.maxLoan > 0) {
      decision.loan = Math.min(preview.maxLoan, Math.ceil((floor - preview.cashAfterSpend) / 1000) * 1000)
    }
  }
  return sanitizeDecision(decision, team, round, settings.rounds, settings.mode)
}

/**
 * Decisões dos bots da partida no mês, na ordem das equipes: no mês 1 cada bot vê onde os anteriores abriram.
 * `only` limita o resultado a alguns bots sem mudar as escolhas dos outros.
 */
export function botDecisionsFor(
  gameId: string,
  state: GameState,
  round: number,
  teams: TeamRef[],
  only?: Set<string>,
): Record<string, Decision> {
  const bots = state.bots ?? {}
  const taken: NonNullable<BotInput['taken']> = []
  const decisions: Record<string, Decision> = {}
  for (const t of teams) {
    const bot = bots[t.id]
    if (!bot) continue
    const decision = botDecision({ gameId, state, round, teamId: t.id, level: bot.level, teams, taken })
    taken.push({ business: decision.business, location: decision.location })
    if (!only || only.has(t.id)) decisions[t.id] = decision
  }
  return decisions
}
