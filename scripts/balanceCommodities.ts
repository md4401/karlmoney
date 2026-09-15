/**
 * Balanceamento do modo Matéria-prima (chamado por `npm run balance -- materia_prima`).
 */
import { AFFINITY, BUSINESSES, DEFAULT_ROUNDS, DEFAULT_SETTINGS, FIRST_DILEMMA_ROUND } from '../src/engine/config'
import { drawDilemma } from '../src/engine/dilemmas'
import { drawEvent } from '../src/engine/events'
import { emptyGameState } from '../src/engine/game'
import { MODES } from '../src/engine/modes'
import { seededRandom } from '../src/engine/rng'
import { allowedLocations, defaultDecision, harvestLag, productionCapacity } from '../src/engine/rules'
import { openMonthMarket } from '../src/engine/sectors'
import { closeMonth } from '../src/engine/simulate'
import type { BusinessId, Decision, GameSettings, GameState, LocationId, ModeId, TeamState } from '../src/engine/types'

interface Plan {
  name: string
  /** Produção em relação ao normal. */
  produce: number
  /** Vende tudo, ou guarda quando a previsão é de alta (e vende tudo no último mês). */
  hold?: boolean
  /** Venda antecipada em relação ao normal. */
  forward?: number
  /** Para de produzir o que ficaria pronto depois do fim. */
  stopAtEnd?: boolean
}

const PLANS: Plan[] = [
  { name: 'normal', produce: 1 },
  { name: 'metade', produce: 0.5 },
  { name: 'dobro', produce: 2 },
  { name: 'guarda na alta', produce: 1, hold: true },
  { name: 'venda antecipada', produce: 1, forward: 0.5 },
  { name: 'para no fim', produce: 1, stopAtEnd: true },
]

const k = (n: number) => `${Math.round(n / 1000)}k`

function decide(
  plan: Plan,
  business: BusinessId,
  location: LocationId,
  team: TeamState | null,
  state: GameState,
  round: number,
): Decision {
  const biz = BUSINESSES[business]
  const rounds = state.settings.rounds
  const quote = state.quotes?.[round]?.[business]
  const holdings = team ?? { stockUnits: biz.baseDemand, pipeline: [] }
  const ready = (holdings.pipeline ?? []).filter((h) => h.ready === round).reduce((s, h) => s + h.units, 0)
  const sellable = Math.max(0, holdings.stockUnits + ready - (team?.forwardUnits ?? 0))
  const last = round >= rounds
  const produce = plan.stopAtEnd && round + harvestLag(biz, rounds) > rounds ? 0 : Math.round(biz.baseDemand * plan.produce)
  const perWorker = productionCapacity(biz, location, 1000) / 1000
  const holdNow = plan.hold && !last && quote !== undefined && quote.forecast > quote.open * 1.03
  return {
    ...defaultDecision(business, location),
    employees: Math.min(biz.maxEmployees, Math.max(1, Math.ceil(produce / perWorker))),
    produce,
    sell: holdNow ? 0 : sellable,
    forward: plan.forward && !last ? Math.round(biz.baseDemand * plan.forward) : 0,
  }
}

function bestLocation(business: BusinessId): LocationId {
  return [...allowedLocations(business)].sort((a, b) => (AFFINITY[business][b] ?? 0) - (AFFINITY[business][a] ?? 0))[0]
}

interface GameOptions {
  rounds?: number
  luck?: boolean
  randomness?: boolean
  dilemmas?: boolean
}

/** Uma partida com as equipes dadas (negócio, local e plano), com eventos sorteados quando há sorteio. */
function playGame(
  mode: ModeId,
  lineup: { business: BusinessId; location: LocationId; plan: Plan }[],
  seed: string,
  options: GameOptions = {},
): GameState {
  const rounds = options.rounds ?? DEFAULT_ROUNDS
  const settings: GameSettings = {
    ...DEFAULT_SETTINGS,
    mode,
    rounds,
    luck: options.luck ?? false,
    dilemmas: options.dilemmas ?? false,
  }
  const teams = lineup.map((_, i) => ({ id: `t${i}`, name: `T${i}` }))
  const random = seededRandom(seed)
  let state = emptyGameState(settings)
  for (let round = 1; round <= rounds; round++) {
    const event = options.randomness ? drawEvent(random, state.events, round, mode) : 'none'
    const dilemma =
      options.dilemmas && round >= FIRST_DILEMMA_ROUND ? drawDilemma(random, state.dilemmas, round, rounds, mode) : 'none'
    state = openMonthMarket(
      seed,
      { ...state, events: { ...state.events, [round]: event }, dilemmas: { ...state.dilemmas, [round]: dilemma } },
      round,
    )
    const decisions = Object.fromEntries(
      lineup.map((t, i) => [teams[i].id, decide(t.plan, t.business, t.location, state.teams[teams[i].id] ?? null, state, round)]),
    )
    state = closeMonth({ gameId: seed, round, state, teams, decisions, randomness: options.randomness ?? false })
  }
  return state
}

export function runCommodityBalance(mode: ModeId) {
  const businesses = MODES[mode].businesses
  console.log(`\nModo: ${MODES[mode].label}`)

  console.log('\n== Sozinho, plano normal, cada negócio em cada região (sem sorteios) ==')
  console.table(
    businesses.flatMap((business) =>
      allowedLocations(business).map((location) => {
        const s = playGame(mode, [{ business, location, plan: PLANS[0] }], `solo-${business}-${location}`)
        const t = s.teams.t0
        return {
          negocio: business,
          regiao: location,
          caixa: k(t.cash),
          divida: k(t.bankDebt + t.emergencyDebt),
          lucroTotal: k(t.profitHistory.reduce((a, b) => a + b, 0)),
          lucroMes6: k(t.profitHistory[t.profitHistory.length - 1]),
          valuation: k(t.valuation),
          rep: t.reputation,
        }
      }),
    ),
  )

  console.log('\n== Planos, na melhor região (sozinho, com sorteios, média de 4 sorteios) ==')
  console.table(
    businesses.flatMap((business) =>
      PLANS.map((plan) => {
        const runs = ['a', 'b', 'c', 'd'].map((seed) =>
          playGame(mode, [{ business, location: bestLocation(business), plan }], `plano-${business}-${plan.name}-${seed}`, {
            randomness: true,
          }).teams.t0,
        )
        const avg = (f: (t: TeamState) => number) => runs.reduce((a, t) => a + f(t), 0) / runs.length
        return {
          negocio: business,
          plano: plan.name,
          caixa: k(avg((t) => t.cash)),
          divida: k(avg((t) => t.bankDebt + t.emergencyDebt)),
          lucroTotal: k(avg((t) => t.profitHistory.reduce((a, b) => a + b, 0))),
          valuation: k(avg((t) => t.valuation)),
          rep: Math.round(avg((t) => t.reputation)),
        }
      }),
    ),
  )

  const crowd = (n: number, seed: string, options: GameOptions, plan = PLANS[0]) => {
    const rand = seededRandom(`lineup-${seed}`)
    const combos = businesses.flatMap((b) => allowedLocations(b).map((l) => [b, l] as const))
    const lineup = Array.from({ length: n }, () => {
      const [business, location] = combos[Math.floor(rand() * combos.length)]
      return { business, location, plan }
    })
    return { lineup, state: playGame(mode, lineup, `crowd-${seed}`, { randomness: true, ...options }) }
  }

  for (const luck of [false, true]) {
    console.log(`\n== 30 equipes, plano normal, ${luck ? 'com' : 'sem'} sorte e azar: pontos médios por negócio · vitórias (6 sorteios) ==`)
    console.table(
      [3, 6, 12, 24].map((rounds) => {
        const totals = Object.fromEntries(businesses.map((b) => [b, { points: 0, n: 0, wins: 0 }]))
        let losers = 0
        let emergency = 0
        let count = 0
        for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
          const { state } = crowd(30, `${seed}-${rounds}`, { rounds, luck, dilemmas: luck })
          const ranking = state.history[state.history.length - 1].ranking
          for (const r of ranking) {
            totals[r.business].points += r.points
            totals[r.business].n++
          }
          totals[ranking[0].business].wins++
          const final = Object.values(state.teams)
          losers += final.filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
          emergency += final.filter((t) => t.emergencyDebt > 0).length
          count += final.length
        }
        return {
          meses: rounds,
          comPrejuizo: `${Math.round((100 * losers) / count)}%`,
          emergencial: `${Math.round((100 * emergency) / count)}%`,
          ...Object.fromEntries(
            businesses.map((b) => [b, totals[b].n ? `${Math.round(totals[b].points / totals[b].n)}·${totals[b].wins}v` : '—']),
          ),
        }
      }),
    )
  }

  console.log('\n== 30 equipes, 6 meses: todos com o mesmo plano (valuation mediana e cotação média no fechamento) ==')
  console.table(
    PLANS.map((plan) => {
      const { state } = crowd(30, `plano-${plan.name}`, { rounds: 6 }, plan)
      const valuations = Object.values(state.teams)
        .map((t) => t.valuation)
        .sort((a, b) => a - b)
      const closes = state.history.flatMap((h) =>
        Object.entries(h.market?.quotes ?? {}).map(([b, q]) => (q?.close ?? 0) / BUSINESSES[b as BusinessId].refPrice),
      )
      return {
        plano: plan.name,
        valuationMediana: k(valuations[Math.floor(valuations.length / 2)]),
        valuationMin: k(valuations[0]),
        cotacaoMedia: `${Math.round((100 * closes.reduce((a, b) => a + b, 0)) / closes.length)}% da referência`,
      }
    }),
  )
}
