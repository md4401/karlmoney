import { describe, expect, it } from 'vitest'
import { BOT_NAMES, botDecision, botDecisionsFor, botName, botNames } from './bots'
import { BUSINESSES, DEFAULT_SETTINGS } from './config'
import { emptyGameState } from './game'
import { MODES, MODE_IDS } from './modes'
import { allowedLocations, devEffortFor } from './rules'
import { closeMonth } from './simulate'
import { dec, makeTeam, run, state } from './testing'
import type { BotLevel, GameSettings, GameState, TeamRef } from './types'

const LEVELS: BotLevel[] = ['facil', 'medio', 'dificil']
const refs = (...ids: string[]): TeamRef[] => ids.map((id) => ({ id, name: id.toUpperCase() }))

describe('bots', () => {
  it('nomes começam com 🤖, não repetem e pulam os que já estão em uso', () => {
    const names = botNames([`🤖 ${BOT_NAMES[0].toLowerCase()}`, 'Pessoas SA'], 3)
    expect(names).toHaveLength(3)
    expect(names.every((n) => n.startsWith('🤖 '))).toBe(true)
    expect(names).not.toContain(`🤖 ${BOT_NAMES[0]}`)
    expect(new Set(names).size).toBe(3)
    expect(botName('Meu Robô')).toBe('🤖 Meu Robô')
    expect(botName('  🤖  Meu Robô ')).toBe('🤖 Meu Robô')
    expect(botName('x'.repeat(40)).length).toBeLessThanOrEqual(30)
    expect(new Set(botNames([], 40)).size).toBe(40)
  })

  it('no mês 1 cada bot abre um negócio do modo num local permitido, sempre com a mesma decisão', () => {
    for (const mode of MODE_IDS) {
      const s: GameState = {
        ...emptyGameState({ ...DEFAULT_SETTINGS, mode }),
        events: { 1: 'none' },
        dilemmas: { 1: 'none' },
        bots: Object.fromEntries(LEVELS.map((level) => [level, { level }])),
      }
      const teams = refs(...LEVELS)
      const first = botDecisionsFor('g', s, 1, teams)
      expect(Object.keys(first)).toEqual(LEVELS)
      expect(botDecisionsFor('g', s, 1, teams)).toEqual(first)
      for (const d of Object.values(first)) {
        expect(MODES[mode].businesses).toContain(d.business)
        expect(allowedLocations(d.business)).toContain(d.location)
      }
      // Pedir só um bot não muda a escolha dele.
      expect(botDecisionsFor('g', s, 1, teams, new Set(['dificil']))).toEqual({ dificil: first.dificil })
    }
  })

  it('médio: funcionários e estoque para a procura do mês anterior com 5% de folga', () => {
    const s1 = run(1, state([]), { b: dec({ business: 'cafeteria', location: 'centro', employees: 30, stock: 3000 }) })
    const demand = s1.history[0].results.b.demand
    const s2: GameState = { ...s1, events: { ...s1.events, 2: 'none' }, bots: { b: { level: 'medio' } } }
    const d = botDecision({ gameId: 'g1', state: s2, round: 2, teamId: 'b', level: 'medio', teams: refs('b') })
    expect(d.business).toBe('cafeteria')
    expect(d.price).toBe(BUSINESSES.cafeteria.refPrice)
    expect(d.employees).toBe(Math.ceil((demand * 1.05) / BUSINESSES.cafeteria.capacityPerEmployee))
    expect(d.stock).toBe(Math.max(0, Math.ceil(demand * 1.05 - s1.teams.b.stockUnits)))
  })

  it('Tecnologia: o bot monta equipe para o produto ficar pronto em até 2 meses', () => {
    const settings: GameSettings = { ...DEFAULT_SETTINGS, mode: 'tecnologia', rounds: 12 }
    const team = makeTeam({ id: 'b', business: 'saas', location: 'online', devProgress: 0 })
    const s = state([team], { settings, events: { 2: 'none' } })
    const effort = devEffortFor(BUSINESSES.saas, 12, 'tecnologia')
    for (const level of ['medio', 'dificil'] as const) {
      const d = botDecision({ gameId: 'g', state: s, round: 2, teamId: 'b', level, teams: refs('b') })
      expect(d.employees).toBeGreaterThanOrEqual(Math.ceil(effort / 2))
    }
  })

  it('Crime: o médio lava o dinheiro sujo, paga seguranças e compra um lava-jato; ninguém contrata seguro', () => {
    const settings: GameSettings = { ...DEFAULT_SETTINGS, mode: 'crime' }
    const team = makeTeam({ id: 'b', business: 'bar_clandestino', location: 'vida_noturna', dirtyCash: 30_000, heat: 20 })
    const s = state([team], { settings, events: { 2: 'none' } })
    const d = botDecision({ gameId: 'g', state: s, round: 2, teamId: 'b', level: 'medio', teams: refs('b') })
    expect(d.launder).toBeGreaterThanOrEqual(30_000)
    expect(d.security).toBe(2000)
    expect(d.front).toBe('lavajato')
    expect(d.insurance).toBe(false)
  })

  it('partidas só de bots terminam com números válidos, e o difícil vai melhor que o fácil', () => {
    const points: Record<BotLevel, number[]> = { facil: [], medio: [], dificil: [] }
    for (const mode of MODE_IDS) {
      const settings: GameSettings = { ...DEFAULT_SETTINGS, mode }
      const teams = refs(...Array.from({ length: 9 }, (_, i) => `t${i}`))
      let s: GameState = {
        ...emptyGameState(settings),
        bots: Object.fromEntries(teams.map((t, i) => [t.id, { level: LEVELS[i % 3] }])),
      }
      for (let round = 1; round <= settings.rounds; round++) {
        s = { ...s, events: { ...s.events, [round]: 'none' }, dilemmas: { ...s.dilemmas, [round]: 'none' } }
        s = closeMonth({ gameId: `bots-${mode}`, round, state: s, teams, decisions: botDecisionsFor(`bots-${mode}`, s, round, teams) })
      }
      expect(Object.keys(s.bots ?? {})).toHaveLength(9)
      const ranking = s.history[s.history.length - 1].ranking
      expect(ranking).toHaveLength(9)
      for (const row of ranking) {
        expect(Number.isFinite(row.points) && Number.isFinite(row.valuation) && row.cash >= 0).toBe(true)
        points[s.bots?.[row.teamId]?.level ?? 'facil'].push(row.points)
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    expect(mean(points.dificil)).toBeGreaterThan(mean(points.facil))
  })
})
