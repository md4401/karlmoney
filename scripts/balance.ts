/**
 * Simula estratégias em todos os negócios e locais para checar o balanceamento.
 * Uso: npm run balance [-- modo]   (classico, alimentacao, ...)
 */
import {
  BUSINESSES,
  CONSTRUCTION,
  DEFAULT_ROUNDS,
  ECONOMY,
  DEFAULT_SETTINGS,
  INDUSTRY,
  QUALITY,
  START_CASH,
  TRANSPORT,
} from '../src/engine/config'
import { emptyGameState } from '../src/engine/game'
import { MODES, MODE_IDS } from '../src/engine/modes'
import { seededRandom } from '../src/engine/rng'
import {
  allowedLocations,
  buildCapacity,
  buildLag,
  chainCapacity,
  chainInputUnits,
  defaultDecision,
  devEffortFor,
  fleetSize,
  maxLoan,
  propertyCount,
  propertyPriceNow,
  startingFleet,
  startingProperties,
  unitsInProgress,
} from '../src/engine/rules'
import { closeMonth } from '../src/engine/simulate'
import { purchaseToSell } from '../src/engine/sectors/retail'
import { averageWear, fleetBreakChance } from '../src/engine/sectors/transport'
import { runCommodityBalance } from './balanceCommodities'
import type {
  BusinessId,
  Decision,
  GameSettings,
  GameState,
  Intensity,
  LocationId,
  ModeId,
  TeamState,
} from '../src/engine/types'

const MODE = (process.argv[2] ?? 'classico') as ModeId
if (!MODE_IDS.includes(MODE)) throw new Error(`Modo desconhecido: ${MODE}. Use um destes: ${MODE_IDS.join(', ')}`)
// Matéria-prima não tem procura: usa planos de produção e venda próprios.
if (MODES[MODE].mechanics.commodities) {
  runCommodityBalance(MODE)
  process.exit(0)
}
const BUSINESS_IDS = MODES[MODE].businesses
/** Modos com datas: mês de início da partida (segundo argumento; padrão: janeiro). */
const START_MONTH = Number(process.argv[3] ?? 1)
const SETTINGS: GameSettings = {
  ...DEFAULT_SETTINGS,
  mode: MODE,
  ...(MODES[MODE].mechanics.calendar ? { startMonth: START_MONTH } : {}),
}
/** Alimentação: as estratégias vendem pelos apps (há uma estratégia só no balcão). */
const APPS = MODES[MODE].mechanics.deliveryApps === true
/** Crime: as estratégias lavam todo o dinheiro sujo, compram um lava-jato no mês 2 e pagam R$ 2.000 de seguranças. */
const CRIME_MODE = MODES[MODE].mechanics.crime === true
const crimeDecision = (round: number): Partial<Decision> =>
  CRIME_MODE ? { launder: 1_000_000, security: 2000, front: round >= 2 ? 'lavajato' : 'nenhuma' } : {}
/** Online: há uma estratégia sem anúncios. */
const ADS = MODES[MODE].mechanics.adAuction === true
/** Indústria: as estratégias compram máquinas e matéria-prima para produzir a procura. */
const INDUSTRY_MODE = MODES[MODE].mechanics.industry === true
/** Varejo: há uma estratégia que liquida o estoque que sobra. */
const RETAIL_MODE = MODES[MODE].mechanics.retail === true
/** Transporte: as estratégias compram os veículos que faltam (até o caixa e o empréstimo pagarem). */
const TRANSPORT_MODE = MODES[MODE].mechanics.transport === true
/** Construção: as estratégias começam as obras e compram os imóveis que faltam para a procura. */
const CONSTRUCTION_MODE = MODES[MODE].mechanics.construction === true
/** Economia completa: as estratégias ofertam o que produzem e compram o insumo do mês seguinte. */
const ECONOMY_MODE = MODES[MODE].mechanics.economy === true
console.log(`\nModo: ${MODES[MODE].label}`)

interface Strategy {
  name: string
  base: (b: BusinessId) => Partial<Decision>
  /** Fração da demanda esperada que a equipe dimensiona (funcionários e estoque). */
  sizing: number
  loan?: number
  /** Indústria: compra matéria-prima em lote grande (a menor compra com desconto) quando o estoque acaba. */
  bulk?: boolean
  /** Construção: não começa obras nem compra imóveis (vive do que a empresa já tem). */
  idle?: boolean
}

const STRATEGIES: Strategy[] = [
  { name: 'equilibrada', base: (b) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao', marketing: 3000 }), sizing: 1.05 },
  { name: 'barata', base: (b) => ({ price: BUSINESSES[b].refPrice * 0.8, quality: 'economica', marketing: 2000 }), sizing: 1.05 },
  { name: 'premium', base: (b) => ({ price: BUSINESSES[b].refPrice * 1.35, quality: 'premium', marketing: 5000 }), sizing: 1.05 },
  { name: 'subdimensionada', base: (b) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao', marketing: 3000 }), sizing: 0.6 },
  { name: 'superdimensionada', base: (b) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao', marketing: 3000 }), sizing: 2 },
  {
    name: 'agressiva',
    base: (b) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao', marketing: 15000 }),
    sizing: 1.05,
    loan: 30000,
  },
  ...(APPS
    ? [
        {
          name: 'só balcão',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000, apps: false }),
          sizing: 1.05,
        },
      ]
    : []),
  ...(INDUSTRY_MODE
    ? [
        {
          name: 'desconto por volume 15%',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            volumeDiscount: 0.15,
          }),
          sizing: 1.05,
        },
        {
          name: 'compra grande',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000 }),
          sizing: 1.05,
          bulk: true,
        },
      ]
    : []),
  ...(RETAIL_MODE
    ? [
        {
          name: 'liquidação 20%',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            promo: 0.2,
          }),
          sizing: 1.05,
        },
      ]
    : []),
  ...(TRANSPORT_MODE
    ? [
        {
          name: 'sem manutenção',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            maintenance: 'nenhuma' as const,
          }),
          sizing: 1.05,
        },
        {
          name: 'manutenção completa',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            maintenance: 'completa' as const,
          }),
          sizing: 1.05,
        },
        {
          name: 'comissão 35%',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000, commission: 0.35 }),
          sizing: 1.05,
        },
      ]
    : []),
  ...(CONSTRUCTION_MODE
    ? [
        {
          name: 'sem financiamento',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            financeShare: 0,
          }),
          sizing: 1.05,
        },
        {
          name: `financiamento ${Math.round(CONSTRUCTION.maxFinance * 100)}%`,
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            financeShare: CONSTRUCTION.maxFinance,
          }),
          sizing: 1.05,
        },
        {
          name: 'sem obras nem compras',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000 }),
          sizing: 1.05,
          idle: true,
        },
      ]
    : []),
  ...(ECONOMY_MODE
    ? [
        {
          name: 'oferta barata',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            minPrice: BUSINESSES[b].chainOutput ? ECONOMY.reference[BUSINESSES[b].chainOutput] * 0.85 : 0,
          }),
          sizing: 1.05,
        },
        {
          name: 'oferta cara',
          base: (b: BusinessId) => ({
            price: BUSINESSES[b].refPrice,
            quality: 'padrao' as const,
            marketing: 3000,
            minPrice: BUSINESSES[b].chainOutput ? ECONOMY.reference[BUSINESSES[b].chainOutput] * 1.15 : 0,
          }),
          sizing: 1.05,
        },
        {
          name: 'sem comprar insumo',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000 }),
          sizing: 1.05,
          idle: true,
        },
      ]
    : []),
  ...(ADS
    ? [
        {
          name: 'sem anúncios',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 0 }),
          sizing: 1.05,
        },
      ]
    : []),
  ...(CRIME_MODE
    ? [
        {
          name: 'com propina',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000, bribe: 3000 }),
          sizing: 1.05,
        },
        {
          name: 'sem lavar',
          base: (b: BusinessId) => ({ price: BUSINESSES[b].refPrice, quality: 'padrao' as const, marketing: 3000, launder: 0 }),
          sizing: 1.05,
        },
      ]
    : []),
]

/**
 * Funcionários para a procura. Com produto em desenvolvimento, uma equipe que termina no mês 1 (partidas de até
 * 4 meses) ou em até 2 meses (as outras).
 */
function staffFor(business: BusinessId, team: TeamState | null, demand: number, rounds: number): number {
  const biz = BUSINESSES[business]
  const remaining = devEffortFor(biz, rounds, MODE) - (team?.devProgress ?? 0)
  const developers = remaining > 0 ? Math.ceil(remaining / (rounds <= 4 ? 1 : 2)) : 0
  return Math.min(biz.maxEmployees, Math.max(1, developers, Math.ceil(demand / biz.capacityPerEmployee)))
}

/** Indústria: máquinas, funcionários, matéria-prima e produção para a procura. */
function factoryPlan(decision: Decision, demand: number, team: TeamState | null, bulk = false): Decision {
  const biz = BUSINESSES[decision.business]
  const produce = Math.max(0, Math.ceil(demand - (team?.stockUnits ?? 0)))
  const needed = Math.max(0, produce - (team?.rawUnits ?? 0))
  return {
    ...decision,
    produce,
    machines: Math.min(INDUSTRY.maxMachines, Math.max(1, Math.ceil(produce / (biz.machineOutput ?? 1)))),
    employees: Math.min(
      biz.maxEmployees,
      Math.max(1, Math.ceil(produce / (biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult))),
    ),
    stock: bulk && needed > 0 ? Math.max(needed, Math.min(...INDUSTRY.bulkTiers.map((t) => t.from)) * biz.baseDemand) : needed,
  }
}

/**
 * Transporte: veículos que faltam (até o caixa e o empréstimo pagarem, guardando R$ 20 mil), funcionários para o que a
 * frota atende e a manutenção completa quando a frota está gasta (se a estratégia usa a preventiva).
 */
function transportPlan(decision: Decision, demand: number, team: TeamState | null, round: number, rounds: number): Decision {
  const biz = BUSINESSES[decision.business]
  const quality = QUALITY[decision.quality]
  const staff = (units: number) =>
    Math.min(biz.maxEmployees, Math.max(1, Math.ceil(units / (biz.capacityPerEmployee * quality.capacityMult))))
  if (biz.ridesPerDriver) return { ...decision, employees: staff(demand) }
  const fleet = team?.fleet ?? startingFleet(biz)
  const vehicles = fleetSize(fleet)
  const perVehicle =
    (biz.vehicleTrips ?? 1) * quality.capacityMult * (1 - fleetBreakChance(fleet) * TRANSPORT.breakDowntime)
  const price = biz.vehiclePrice ?? 1
  const cash = (team?.cash ?? START_CASH) - (team ? 0 : biz.setupCost) - 20_000
  const room = maxLoan(team, round, rounds)
  const buy = Math.min(
    Math.max(0, Math.ceil(demand / perVehicle) - vehicles),
    Math.max(0, Math.floor((cash + room) / price)),
  )
  return {
    ...decision,
    maintenance: decision.maintenance === 'preventiva' && averageWear(fleet) > 45 ? 'completa' : decision.maintenance,
    buyVehicles: buy,
    loan: decision.loan + Math.min(room, Math.max(0, Math.ceil((buy * price - cash) / 1000) * 1000)),
    employees: staff(Math.min(demand, (vehicles + buy) * perVehicle)),
  }
}

/**
 * Construção: a construtora começa as casas que faltam para a procura dos próximos meses (até o caixa e o empréstimo
 * pagarem), o aluguel compra os imóveis que faltam para quem procura e a imobiliária divide a equipe com os contratos.
 */
function constructionPlan(
  decision: Decision,
  demand: number,
  team: TeamState | null,
  round: number,
  rounds: number,
  idle = false,
): Decision {
  const biz = BUSINESSES[decision.business]
  const quality = QUALITY[decision.quality]
  const staff = (units: number) =>
    Math.min(biz.maxEmployees, Math.max(1, Math.ceil(units / (biz.capacityPerEmployee * quality.capacityMult))))
  const cash = (team?.cash ?? START_CASH) - (team ? 0 : biz.setupCost) - 15_000
  const room = maxLoan(team, round, rounds)
  const borrow = (need: number) => decision.loan + Math.min(room, Math.max(0, Math.ceil(need / 1000) * 1000))

  if (biz.buildMonths) {
    const lag = buildLag(biz, rounds)
    const projects = team?.projects ?? []
    const ready = projects.filter((x) => x.ready <= round).reduce((total, x) => total + x.units, 0)
    const stock = (team ? team.stockUnits : (biz.startHomes ?? 0)) + ready
    const inProgress = unitsInProgress(projects, round)
    // Casas para os meses de obra mais um mês de procura; não começa o que só fica pronto depois do fim.
    const wanted = idle || round + lag > rounds ? 0 : Math.max(0, Math.ceil(demand * (lag + 1)) - stock - inProgress)
    const unitCost = biz.unitCost * (1 + (quality.costMult - 1) * (biz.qualityCostSpread ?? 1))
    const perMonthCash = (unitCost / lag) * (1 - decision.financeShare)
    const ongoing = projects.filter((x) => x.ready > round).reduce((total, x) => total + x.perMonth * (1 - x.share), 0)
    const produce = Math.min(
      wanted,
      perMonthCash > 0 ? Math.max(0, Math.floor((cash + room - ongoing) / perMonthCash)) : wanted,
      Math.max(0, buildCapacity(biz, biz.maxEmployees, decision.quality) - inProgress),
    )
    return {
      ...decision,
      produce,
      loan: borrow(produce * perMonthCash + ongoing - cash),
      employees: staff(inProgress + produce),
    }
  }

  if (biz.propertyPrice) {
    const lots = team?.properties ?? startingProperties(biz)
    const units = propertyCount(lots)
    const tenants = Math.min(team?.tenants ?? Math.round(units * CONSTRUCTION.startOccupancy), units)
    const perUnit = Math.max(1, propertyPriceNow(biz, round) * (1 - decision.financeShare))
    const buy = idle
      ? 0
      : Math.min(Math.max(0, Math.ceil(tenants + demand) - units), Math.max(0, Math.floor((cash + room) / perUnit)))
    return { ...decision, buyProperties: buy, loan: borrow(buy * perUnit - cash), employees: staff(units + buy) }
  }

  // Imobiliária: os contratos de administração já ocupam parte da equipe.
  if (biz.adminFee) {
    return {
      ...decision,
      employees: staff(demand + (team?.portfolio ?? biz.startPortfolio ?? 0) * (biz.adminEffort ?? 0)),
    }
  }
  return decision
}

/**
 * Economia completa: oferta o que a equipe produz (a fábrica, o que o insumo deixa) e compra o insumo do mês seguinte.
 * A estratégia `idle` não compra insumo nenhum.
 */
function chainPlan(decision: Decision, demand: number, team: TeamState | null, round: number, rounds: number, idle = false): Decision {
  const biz = BUSINESSES[decision.business]
  const input = chainInputUnits(team)
  // Fazendas e fábricas crescem aos poucos (quem vende tudo aumenta a produção), até o limite da equipe.
  const wanted = Math.min(
    biz.consumer ? demand : biz.baseDemand * (1 + 0.08 * (round - 1)),
    biz.maxEmployees * biz.capacityPerEmployee,
  )
  const employees = Math.min(biz.maxEmployees, Math.max(1, Math.ceil(wanted / biz.capacityPerEmployee)))
  const capacity = chainCapacity(biz, employees, decision.quality)
  return {
    ...decision,
    employees,
    offer: biz.chainOutput ? Math.max(0, Math.min(Math.round(wanted), capacity, biz.chainInput ? input : capacity)) : 0,
    // O insumo que está aqui vai ser usado neste mês: a compra é para o mês seguinte.
    order:
      biz.chainInput && !idle && round < rounds
        ? (() => {
            const use = biz.consumer ? demand : capacity
            const leftover = Math.max(0, input - use)
            return Math.max(0, Math.ceil(use * 1.1) - leftover)
          })()
        : 0,
  }
}

function probeDemand(state: GameState, round: number, decision: Decision): number {
  const biz = BUSINESSES[decision.business]
  const s = closeMonth({
    gameId: 'probe',
    round,
    event: 'none',
    state,
    teams: [{ id: 'x', name: 'x' }],
    decisions: { x: { ...decision, employees: biz.maxEmployees, stock: 1_000_000 } },
    randomness: false,
  })
  return s.history[s.history.length - 1].results.x.demand
}

function play(business: BusinessId, location: LocationId, strategy: Strategy, rounds = DEFAULT_ROUNDS) {
  const biz = BUSINESSES[business]
  let state = emptyGameState({ ...SETTINGS, rounds })
  for (let round = 1; round <= rounds; round++) {
    const base: Decision = {
      ...defaultDecision(business, location),
      apps: APPS,
      ...crimeDecision(round),
      ...strategy.base(business),
      loan: round === 1 ? (strategy.loan ?? 0) : 0,
    }
    const demand = probeDemand(state, round, base) * strategy.sizing
    const stockLeft = state.teams.x?.stockUnits ?? 0
    const decision: Decision = {
      ...base,
      employees: staffFor(business, state.teams.x ?? null, demand, rounds),
      // Varejo: a loja só vende parte da mercadoria que tem, e o que sobrou vende mais devagar.
      stock: biz.hasStock
        ? biz.sellThrough
          ? purchaseToSell(biz, demand, stockLeft, base.promo)
          : Math.max(0, Math.ceil(demand - stockLeft))
        : 0,
    }
    state = closeMonth({
      gameId: 'balance',
      round,
      event: 'none',
      state,
      teams: [{ id: 'x', name: 'x' }],
      decisions: {
        x: INDUSTRY_MODE
          ? factoryPlan(decision, demand, state.teams.x ?? null, strategy.bulk)
          : TRANSPORT_MODE
            ? transportPlan(decision, demand, state.teams.x ?? null, round, rounds)
            : CONSTRUCTION_MODE
              ? constructionPlan(decision, demand, state.teams.x ?? null, round, rounds, strategy.idle)
              : ECONOMY_MODE
                ? chainPlan(decision, demand, state.teams.x ?? null, round, rounds, strategy.idle)
                : decision,
      },
      randomness: false,
    })
  }
  const t = state.teams.x
  const profit = t.profitHistory.reduce((a, b) => a + b, 0)
  return {
    cash: Math.round(t.cash),
    debt: Math.round(t.bankDebt + t.emergencyDebt),
    profit: Math.round(profit),
    lastProfit: t.profitHistory[t.profitHistory.length - 1],
    valuation: t.valuation,
    reputation: t.reputation,
  }
}

const k = (n: number) => `${Math.round(n / 1000)}k`

console.log('\n== Equilibrada em cada local (sozinho) ==')
const byLocation: Record<string, unknown>[] = []
for (const b of BUSINESS_IDS) {
  for (const l of allowedLocations(b)) {
    const r = play(b, l, STRATEGIES[0])
    byLocation.push({
      negocio: b,
      local: l,
      caixa: k(r.cash),
      divida: k(r.debt),
      lucroTotal: k(r.profit),
      lucroMes6: k(r.lastProfit),
      valuation: k(r.valuation),
      rep: r.reputation,
    })
  }
}
console.table(byLocation)

interface CrowdOptions {
  settings?: GameSettings
  insurance?: boolean
  randomness?: boolean
  rounds?: number
}

/** Muitas equipes com negócio e local sorteados, todas com gestão equilibrada. */
function crowdState(n: number, seed: string, sizing = 1.05, options: CrowdOptions = {}) {
  const rounds = options.rounds ?? DEFAULT_ROUNDS
  const settings = { ...(options.settings ?? { ...SETTINGS, luck: false, dilemmas: false }), rounds }
  const rand = seededRandom(seed)
  const combos = BUSINESS_IDS.flatMap((b) => allowedLocations(b).map((l) => [b, l] as const))
  const teams = Array.from({ length: n }, (_, i) => {
    const [business, location] = combos[Math.floor(rand() * combos.length)]
    return { id: `t${i}`, name: `T${i}`, business, location }
  })
  const refs = teams.map(({ id, name }) => ({ id, name }))
  let state = emptyGameState(settings)

  for (let round = 1; round <= rounds; round++) {
    const base: Record<string, Decision> = {}
    const probeDecisions: Record<string, Decision> = {}
    for (const t of teams) {
      base[t.id] = {
        ...defaultDecision(t.business, t.location),
        marketing: 3000,
        insurance: options.insurance ?? false,
        apps: APPS,
        ...crimeDecision(round),
      }
      probeDecisions[t.id] = { ...base[t.id], employees: BUSINESSES[t.business].maxEmployees, stock: 1_000_000 }
    }
    // Todos com capacidade infinita revelam a procura real com concorrência.
    const probe = closeMonth({ gameId: 'crowd', round, event: 'none', state, teams: refs, decisions: probeDecisions, randomness: false })
    const decisions: Record<string, Decision> = {}
    for (const t of teams) {
      const biz = BUSINESSES[t.business]
      const demand = probe.history[probe.history.length - 1].results[t.id].demand * sizing
      decisions[t.id] = {
        ...base[t.id],
        employees: staffFor(t.business, state.teams[t.id] ?? null, demand, rounds),
        stock: biz.hasStock
          ? biz.sellThrough
            ? purchaseToSell(biz, demand, state.teams[t.id]?.stockUnits ?? 0, 0)
            : Math.max(0, Math.ceil(demand - (state.teams[t.id]?.stockUnits ?? 0)))
          : 0,
      }
      if (INDUSTRY_MODE) decisions[t.id] = factoryPlan(decisions[t.id], demand, state.teams[t.id] ?? null)
      if (TRANSPORT_MODE) {
        decisions[t.id] = transportPlan(decisions[t.id], demand, state.teams[t.id] ?? null, round, rounds)
      }
      if (CONSTRUCTION_MODE) {
        decisions[t.id] = constructionPlan(decisions[t.id], demand, state.teams[t.id] ?? null, round, rounds)
      }
      if (ECONOMY_MODE) {
        decisions[t.id] = chainPlan(decisions[t.id], demand, state.teams[t.id] ?? null, round, rounds)
      }
    }
    state = closeMonth({
      gameId: `crowd-${seed}`,
      round,
      event: 'none',
      state,
      teams: refs,
      decisions,
      randomness: options.randomness ?? false,
    })
  }

  return { state, settings }
}

function crowd(n: number, seed: string, sizing = 1.05, options: CrowdOptions = {}) {
  const { state, settings } = crowdState(n, seed, sizing, options)
  const final = Object.values(state.teams)
  const valuations = final.map((t) => t.valuation).sort((a, b) => a - b)
  const losers = final.filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
  return {
    equipes: n,
    meses: settings.rounds,
    seed,
    dimensionamento: sizing,
    sorte: settings.luck ? settings.intensity : 'desligada',
    seguro: options.insurance ? 'sim' : 'não',
    comPrejuizo: `${losers}/${n}`,
    valuationMin: k(valuations[0]),
    valuationMediana: k(valuations[Math.floor(n / 2)]),
    valuationMax: k(valuations[n - 1]),
    repMedia: Math.round(final.reduce((a, t) => a + t.reputation, 0) / n),
    tamanhoEstadoKB: Math.round(JSON.stringify(state).length / 1024),
  }
}

console.log('\n== Muitas equipes (negócio e local sorteados, gestão equilibrada) ==')
console.table([4, 8, 12, 20, 30].flatMap((n) => ['a', 'b', 'c'].map((seed) => crowd(n, seed))))

console.log('\n== 30 equipes com erro de dimensionamento (sobra ou falta de estoque e funcionários) ==')
console.table([0.8, 1.25, 1.5].flatMap((sizing) => ['a', 'b'].map((seed) => crowd(30, seed, sizing))))

console.log('\n== 30 equipes com sorte e azar (oscilação ligada) ==')
const luckSettings = (intensity: Intensity | null): GameSettings =>
  intensity ? { ...SETTINGS, luck: true, dilemmas: false, intensity } : { ...SETTINGS, luck: false, dilemmas: false }
console.table(
  ([null, 'normal', 'forte'] as const).flatMap((intensity) =>
    [false, true].flatMap((insurance) =>
      ['a', 'b'].map((seed) => crowd(30, seed, 1.05, { settings: luckSettings(intensity), insurance, randomness: true })),
    ),
  ),
)

console.log('\n== Estratégias (média entre locais) ==')
const byStrategy: Record<string, unknown>[] = []
for (const b of BUSINESS_IDS) {
  for (const s of STRATEGIES) {
    const runs = allowedLocations(b).map((l) => play(b, l, s))
    const avg = (f: (r: ReturnType<typeof play>) => number) => runs.reduce((a, r) => a + f(r), 0) / runs.length
    byStrategy.push({
      negocio: b,
      estrategia: s.name,
      caixa: k(avg((r) => r.cash)),
      divida: k(avg((r) => r.debt)),
      lucroTotal: k(avg((r) => r.profit)),
      valuation: k(avg((r) => r.valuation)),
      rep: Math.round(avg((r) => r.reputation)),
    })
  }
}
console.table(byStrategy)

console.log('\n== Duração da partida: 30 equipes, gestão equilibrada ==')
console.table([3, 6, 12, 24, 48].flatMap((rounds) => ['a', 'b'].map((seed) => crowd(30, seed, 1.05, { rounds }))))

console.log('\n== Duração da partida: pontos médios por negócio e vitórias (30 equipes, 6 sorteios) ==')
console.table(
  [3, 6, 12, 24, 48].map((rounds) => {
    const totals = Object.fromEntries(BUSINESS_IDS.map((b) => [b, { points: 0, n: 0, wins: 0 }]))
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const { state } = crowdState(30, seed, 1.05, { rounds })
      const ranking = state.history[state.history.length - 1].ranking
      for (const r of ranking) {
        totals[r.business].points += r.points
        totals[r.business].n++
      }
      totals[ranking[0].business].wins++
    }
    return {
      meses: rounds,
      ...Object.fromEntries(
        BUSINESS_IDS.map((b) => [
          b,
          totals[b].n ? `${Math.round(totals[b].points / totals[b].n)} pts · ${totals[b].wins} vit.` : '—',
        ]),
      ),
    }
  }),
)

console.log('\n== Duração da partida: negócio sozinho, estratégia equilibrada (valuation final, média dos locais) ==')
console.table(
  BUSINESS_IDS.map((b) => ({
    negocio: b,
    ...Object.fromEntries(
      [3, 6, 12, 24].map((rounds) => {
        const runs = allowedLocations(b).map((l) => play(b, l, STRATEGIES[0], rounds))
        return [`${rounds} meses`, k(runs.reduce((a, r) => a + r.valuation, 0) / runs.length)]
      }),
    ),
  })),
)

/** Ritmo pela duração desligado (antes) e ligado (depois), com sorte e azar e oscilação. */
function paceRows(sizing: number) {
  return [3, 4, 6, 12, 24, 48].flatMap((rounds) =>
    [false, true].map((pace) => {
      const totals = Object.fromEntries(BUSINESS_IDS.map((b) => [b, { points: 0, n: 0, wins: 0 }]))
      let losers = 0
      let emergency = 0
      let reputation = 0
      let count = 0
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const { state } = crowdState(30, seed, sizing, {
          rounds,
          randomness: true,
          settings: { ...SETTINGS, luck: true, dilemmas: false, pace },
        })
        const final = Object.values(state.teams)
        losers += final.filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
        emergency += final.filter((t) => t.emergencyDebt > 0).length
        reputation += final.reduce((a, t) => a + t.reputation, 0)
        count += final.length
        const ranking = state.history[state.history.length - 1].ranking
        for (const r of ranking) {
          totals[r.business].points += r.points
          totals[r.business].n++
        }
        totals[ranking[0].business].wins++
      }
      return {
        meses: rounds,
        ritmo: pace ? 'ligado' : 'desligado',
        comPrejuizo: `${Math.round((100 * losers) / count)}%`,
        emergencial: `${Math.round((100 * emergency) / count)}%`,
        repMedia: Math.round(reputation / count),
        ...Object.fromEntries(
          BUSINESS_IDS.map((b) => [b, totals[b].n ? `${Math.round(totals[b].points / totals[b].n)}·${totals[b].wins}v` : '—']),
        ),
      }
    }),
  )
}

console.log('\n== Ritmo pela duração: desligado x ligado (30 equipes, sorte e azar, 6 sorteios; pontos médios·vitórias) ==')
console.table(paceRows(1.05))
console.log('\n== Ritmo pela duração com erro de dimensionamento (80% da procura) ==')
console.table(paceRows(0.8))
