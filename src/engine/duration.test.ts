import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_ROUNDS, DEFAULT_SETTINGS, DEFAULT_TIMER, MAX_ROUNDS, MIN_TIMER_SECONDS } from './config'
import { drawDilemma } from './dilemmas'
import { normalizeSettings, timerSecondsFor } from './game'
import { lastFinancingRound, maxInvestment, maxLoan, monthsUntilEnd, rampAt } from './rules'
import { dec, run, state } from './testing'
import type { GameSettings } from './types'

const startup = BUSINESSES.startup.ramp
const withRounds = (rounds: number): GameSettings => ({ ...DEFAULT_SETTINGS, rounds })

describe('duração da partida', () => {
  it('6 meses usa a curva de crescimento original', () => {
    for (let round = 1; round <= 6; round++) expect(rampAt(startup, round, 6)).toBeCloseTo(startup[round - 1])
  })

  it('3 meses cresce mais rápido e termina a curva no último mês', () => {
    expect(rampAt(startup, 1, 3)).toBeCloseTo(0.3)
    expect(rampAt(startup, 2, 3)).toBeCloseTo(0.8)
    expect(rampAt(startup, 3, 3)).toBeCloseTo(1.3)
  })

  it('12 meses cresce mais devagar; partidas maiores terminam a curva no mês 12', () => {
    expect(rampAt(startup, 6, 12)).toBeLessThan(startup[5])
    expect(rampAt(startup, 12, 12)).toBeCloseTo(1.3)
    expect(rampAt(startup, 12, MAX_ROUNDS)).toBeCloseTo(1.3)
    expect(rampAt(startup, 40, MAX_ROUNDS)).toBeCloseTo(1.3)
  })

  it('empréstimo e investidor valem até o penúltimo mês', () => {
    expect(lastFinancingRound(3)).toBe(2)
    expect(maxLoan(null, 2, 3)).toBeGreaterThan(0)
    expect(maxLoan(null, 3, 3)).toBe(0)
    expect(maxInvestment(null, 3, 3)).toBe(0)
    expect(maxLoan(null, 11, 12)).toBeGreaterThan(0)
    expect(monthsUntilEnd(3, 3)).toBe(1)
  })

  it('em 3 meses a dívida bancária é quitada no mês 3', () => {
    let s = run(1, state([], { settings: withRounds(3) }), { a: dec({ loan: 30_000 }) })
    expect(s.teams.a.bankDebt).toBe(30_000)
    s = run(2, s, { a: dec() })
    expect(s.teams.a.bankDebt).toBe(15_000)
    s = run(3, s, { a: dec() })
    expect(s.teams.a.bankDebt).toBe(0)
  })

  it('reforma não aparece no último mês, qualquer que seja a duração', () => {
    expect(drawDilemma(() => 0.999, {}, 2, 3)).toBe('reforma')
    expect(drawDilemma(() => 0.999, {}, 3, 3)).not.toBe('reforma')
    expect(drawDilemma(() => 0.999, {}, 11, 12)).toBe('reforma')
  })

  it('configuração antiga ganha 6 meses e timer desligado; valores fora do limite são corrigidos', () => {
    const old = normalizeSettings({ eventMode: 'manual' } as Partial<GameSettings>)
    expect(old.rounds).toBe(DEFAULT_ROUNDS)
    expect(old.eventMode).toBe('manual')
    expect(old.timer).toEqual(DEFAULT_TIMER)

    const wild = normalizeSettings({
      rounds: 100,
      timer: { enabled: true, firstSeconds: 5, otherSeconds: 300.4 },
    } as Partial<GameSettings>)
    expect(wild.rounds).toBe(MAX_ROUNDS)
    expect(wild.timer).toEqual({ enabled: true, firstSeconds: MIN_TIMER_SECONDS, otherSeconds: 300 })
    expect(timerSecondsFor(wild, 1)).toBe(MIN_TIMER_SECONDS)
    expect(timerSecondsFor(wild, 2)).toBe(300)
  })
})

describe('equipe sem decisões', () => {
  const teams = [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ]

  it('no mês 1 entra com a cafeteria padrão', () => {
    const s = run(1, state([]), { a: dec({ business: 'loja' }) }, { teams })
    expect(s.teams.b.business).toBe('cafeteria')
    expect(s.history[0].results.b.submitted).toBe(false)
    expect(s.history[0].ranking).toHaveLength(2)
  })

  it('empresa removida some do mês seguinte', () => {
    const s1 = run(1, state([]), { a: dec(), b: dec() }, { teams })
    const s2 = run(2, s1, {}, { teams: [teams[0]] })
    expect(Object.keys(s2.teams)).toEqual(['a'])
    expect(s2.history[1].ranking.map((r) => r.teamId)).toEqual(['a'])
    expect(s2.history[0].ranking).toHaveLength(2)
  })
})
