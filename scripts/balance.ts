/**
 * Simula estratégias em todos os negócios e locais para checar o balanceamento.
 * Uso: npm run balance
 */
import { BUSINESSES, BUSINESS_IDS, DEFAULT_SETTINGS, ROUNDS } from '../src/engine/config'
import { emptyGameState } from '../src/engine/game'
import { seededRandom } from '../src/engine/rng'
import { allowedLocations, defaultDecision } from '../src/engine/rules'
import { closeMonth } from '../src/engine/simulate'
import type { BusinessId, Decision, GameSettings, GameState, Intensity, LocationId } from '../src/engine/types'

interface Strategy {
  name: string
  base: (b: BusinessId) => Partial<Decision>
  /** Fração da demanda esperada que a equipe dimensiona (funcionários e estoque). */
  sizing: number
  loan?: number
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
]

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

function play(business: BusinessId, location: LocationId, strategy: Strategy) {
  const biz = BUSINESSES[business]
  let state = emptyGameState()
  for (let round = 1; round <= ROUNDS; round++) {
    const base: Decision = {
      ...defaultDecision(business, location),
      ...strategy.base(business),
      loan: round === 1 ? (strategy.loan ?? 0) : 0,
    }
    const demand = probeDemand(state, round, base) * strategy.sizing
    const stockLeft = state.teams.x?.stockUnits ?? 0
    const decision: Decision = {
      ...base,
      employees: Math.max(1, Math.ceil(demand / biz.capacityPerEmployee)),
      stock: biz.hasStock ? Math.max(0, Math.ceil(demand - stockLeft)) : 0,
    }
    state = closeMonth({
      gameId: 'balance',
      round,
      event: 'none',
      state,
      teams: [{ id: 'x', name: 'x' }],
      decisions: { x: decision },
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

/** Muitas equipes com negócio e local sorteados, todas com gestão equilibrada. */
function crowd(
  n: number,
  seed: string,
  sizing = 1.05,
  options: { settings?: GameSettings; insurance?: boolean; randomness?: boolean } = {},
) {
  const settings = options.settings ?? { ...DEFAULT_SETTINGS, luck: false, dilemmas: false }
  const rand = seededRandom(seed)
  const combos = BUSINESS_IDS.flatMap((b) => allowedLocations(b).map((l) => [b, l] as const))
  const teams = Array.from({ length: n }, (_, i) => {
    const [business, location] = combos[Math.floor(rand() * combos.length)]
    return { id: `t${i}`, name: `T${i}`, business, location }
  })
  const refs = teams.map(({ id, name }) => ({ id, name }))
  let state = emptyGameState(settings)

  for (let round = 1; round <= ROUNDS; round++) {
    const base: Record<string, Decision> = {}
    const probeDecisions: Record<string, Decision> = {}
    for (const t of teams) {
      base[t.id] = { ...defaultDecision(t.business, t.location), marketing: 3000, insurance: options.insurance ?? false }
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
        employees: Math.max(1, Math.ceil(demand / biz.capacityPerEmployee)),
        stock: biz.hasStock ? Math.max(0, Math.ceil(demand - (state.teams[t.id]?.stockUnits ?? 0))) : 0,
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

  const final = Object.values(state.teams)
  const valuations = final.map((t) => t.valuation).sort((a, b) => a - b)
  const losers = final.filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
  return {
    equipes: n,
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
  intensity ? { ...DEFAULT_SETTINGS, luck: true, dilemmas: false, intensity } : { ...DEFAULT_SETTINGS, luck: false, dilemmas: false }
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
