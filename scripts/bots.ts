/**
 * Partidas só de bots em cada modo, para comparar os níveis de dificuldade.
 * Uso: npm run bots [-- modo]
 */
import { BOT_LEVELS, BOT_LEVEL_IDS, botDecisionsFor } from '../src/engine/bots'
import { DEFAULT_SETTINGS, FIRST_DILEMMA_ROUND } from '../src/engine/config'
import { drawDilemma } from '../src/engine/dilemmas'
import { drawEvent } from '../src/engine/events'
import { emptyGameState } from '../src/engine/game'
import { MODES, MODE_IDS } from '../src/engine/modes'
import { seededRandom } from '../src/engine/rng'
import { openMonthMarket } from '../src/engine/sectors'
import { closeMonth } from '../src/engine/simulate'
import type { BotLevel, GameState, ModeId, TeamRef } from '../src/engine/types'

const TEAMS = 30
const SEEDS = ['a', 'b', 'c', 'd']
/** Só um modo (opcional). */
const ONLY = process.argv[2] as ModeId | undefined
if (ONLY && !MODE_IDS.includes(ONLY)) throw new Error(`Modo desconhecido: ${ONLY}. Use um destes: ${MODE_IDS.join(', ')}`)

/** 30 bots (10 de cada nível), com eventos, dilemas, sorte e azar. */
function play(mode: ModeId, rounds: number, seed: string): GameState {
  const gameId = `bots-${mode}-${rounds}-${seed}`
  const teams: TeamRef[] = Array.from({ length: TEAMS }, (_, i) => ({ id: `bot${i}`, name: `Bot ${i}` }))
  let state: GameState = {
    ...emptyGameState({ ...DEFAULT_SETTINGS, mode, rounds }),
    bots: Object.fromEntries(teams.map((t, i) => [t.id, { level: BOT_LEVEL_IDS[i % BOT_LEVEL_IDS.length] }])),
  }
  const random = seededRandom(gameId)
  for (let round = 1; round <= rounds; round++) {
    const event = drawEvent(random, state.events, round, mode)
    const dilemma = round >= FIRST_DILEMMA_ROUND ? drawDilemma(random, state.dilemmas, round, rounds, mode) : 'none'
    state = openMonthMarket(
      gameId,
      { ...state, events: { ...state.events, [round]: event }, dilemmas: { ...state.dilemmas, [round]: dilemma } },
      round,
    )
    state = closeMonth({ gameId, round, state, teams, decisions: botDecisionsFor(gameId, state, round, teams) })
  }
  return state
}

const rows: Record<string, string | number>[] = []
for (const rounds of [3, 6, 12]) {
  for (const mode of MODE_IDS.filter((m) => !ONLY || m === ONLY)) {
    const totals = Object.fromEntries(BOT_LEVEL_IDS.map((l) => [l, { points: 0, n: 0, wins: 0, losers: 0 }])) as Record<
      BotLevel,
      { points: number; n: number; wins: number; losers: number }
    >
    for (const seed of SEEDS) {
      const state = play(mode, rounds, seed)
      const ranking = state.history[state.history.length - 1].ranking
      for (const row of ranking) {
        const level = state.bots?.[row.teamId]?.level ?? 'facil'
        totals[level].points += row.points
        totals[level].n++
        if (state.teams[row.teamId].profitHistory.reduce((a, b) => a + b, 0) < 0) totals[level].losers++
      }
      totals[state.bots?.[ranking[0].teamId]?.level ?? 'facil'].wins++
    }
    rows.push({
      meses: rounds,
      modo: MODES[mode].label,
      ...Object.fromEntries(
        BOT_LEVEL_IDS.map((l) => [
          BOT_LEVELS[l].label,
          `${Math.round(totals[l].points / totals[l].n)} pts · ${totals[l].wins} vit. · ${Math.round((100 * totals[l].losers) / totals[l].n)}% prejuízo`,
        ]),
      ),
    })
  }
}

console.log(`\n== ${TEAMS} bots (10 de cada nível), ${SEEDS.length} sorteios por linha: pontos médios · vitórias · com prejuízo ==`)
console.table(rows)
