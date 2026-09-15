import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, TECH } from './config'
import { churnRate, devEffortFor } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { GameSettings } from './types'

const tech: GameSettings = { ...DEFAULT_SETTINGS, mode: 'tecnologia' }
const games = (employees: number) => dec({ business: 'games', location: 'online', employees })

describe('modo Tecnologia', () => {
  it('o trabalho para o produto acompanha a duração da partida', () => {
    expect(devEffortFor(BUSINESSES.games, 6, 'tecnologia')).toBe(BUSINESSES.games.devEffort)
    expect(devEffortFor(BUSINESSES.games, 3, 'tecnologia')).toBe(3)
    expect(devEffortFor(BUSINESSES.games, 12, 'tecnologia')).toBe(12)
    expect(devEffortFor(BUSINESSES.games, 48, 'tecnologia')).toBe(12)
    expect(devEffortFor(BUSINESSES.games, 6, 'classico')).toBe(0)
    expect(devEffortFor(BUSINESSES.eletronicos, 6, 'tecnologia')).toBe(0)
  })

  it('produto em desenvolvimento não vende; fica pronto e vende a partir do mês seguinte', () => {
    let s = run(1, state([], { settings: tech }), { a: games(4) })
    const m1 = s.history[0].results.a
    expect(m1.revenue).toBe(0)
    expect(m1.tech).toMatchObject({ developing: true, devProgress: 4, devEffort: 6, launchedNow: false })
    expect(s.teams.a.equipment).toBe(
      Math.round(BUSINESSES.games.setupCost * 0.95) + Math.round(4 * BUSINESSES.games.salary * TECH.devCapitalized),
    )

    s = run(2, s, { a: games(4) })
    const m2 = s.history[1].results.a
    expect(m2.revenue).toBe(0)
    expect(m2.tech).toMatchObject({ developing: true, devProgress: 6, launchedNow: true })
    expect(s.teams.a.launchRound).toBe(3)

    s = run(3, s, { a: games(4) })
    const m3 = s.history[2].results.a
    expect(m3.tech?.developing).toBe(false)
    expect(m3.revenue).toBeGreaterThan(0)

    s = run(4, s, { a: games(4) })
    // O primeiro mês de vendas tem procura extra.
    expect(m3.demand).toBeGreaterThan(s.history[3].results.a.demand)
  })

  it('assinantes continuam no mês seguinte, menos os que cancelam', () => {
    const team = makeTeam({ id: 'a', business: 'app', location: 'online', subscribers: 1000, devProgress: 3 })
    const s = run(2, state([team], { settings: tech }), { a: dec({ business: 'app', location: 'online' }) })
    const r = s.history[0].results.a
    const churn = churnRate('tecnologia', BUSINESSES.app, 'padrao', 1, 50)
    const retained = Math.round(1000 * (1 - churn))
    expect(churn).toBeCloseTo(BUSINESSES.app.churn ?? 0)
    expect(r.tech).toMatchObject({ subscribersStart: 1000, cancelled: 1000 - retained, developing: false })
    expect(r.tech?.newSubscribers).toBe(r.served - retained)
    expect(r.tech?.subscribers).toBe(r.served)
    expect(s.teams.a.subscribers).toBe(r.served)
    expect(r.revenue).toBe(Math.round(r.served * BUSINESSES.app.refPrice))
  })

  it('sem capacidade para todos, assinantes antigos também são perdidos', () => {
    const team = makeTeam({ id: 'a', business: 'app', location: 'online', subscribers: 5000, devProgress: 3 })
    const s = run(2, state([team], { settings: tech }), { a: dec({ business: 'app', location: 'online', employees: 2 }) })
    const r = s.history[0].results.a
    expect(r.served).toBe(2 * BUSINESSES.app.capacityPerEmployee)
    expect(r.tech?.newSubscribers).toBe(0)
    expect(r.tech?.cancelled).toBe(5000 - r.served)
    expect(r.unserved).toBeGreaterThan(0)
  })

  it('cancelam mais com qualidade econômica, preço alto e reputação baixa', () => {
    const base = churnRate('tecnologia', BUSINESSES.saas, 'padrao', 1, 50)
    expect(churnRate('tecnologia', BUSINESSES.saas, 'economica', 1, 50)).toBeGreaterThan(base)
    expect(churnRate('tecnologia', BUSINESSES.saas, 'premium', 1, 50)).toBeLessThan(base)
    expect(churnRate('tecnologia', BUSINESSES.saas, 'padrao', 1.5, 50)).toBeGreaterThan(base)
    expect(churnRate('tecnologia', BUSINESSES.saas, 'padrao', 1, 90)).toBeLessThan(base)
    expect(churnRate('classico', BUSINESSES.startup, 'padrao', 1, 50)).toBe(0)
  })

  it('equipe que ainda desenvolve não tira clientes de quem já lançou', () => {
    const launched = makeTeam({ id: 'a', business: 'app', location: 'online', devProgress: 3 })
    const developing = makeTeam({ id: 'b', business: 'app', location: 'online', devProgress: 0 })
    const decision = dec({ business: 'app', location: 'online' })
    const alone = run(2, state([launched], { settings: tech }), { a: decision })
    const both = run(2, state([launched, developing], { settings: tech }), { a: decision, b: decision })
    expect(both.history[0].results.b.demand).toBe(0)
    expect(both.history[0].results.a.demand).toBe(alone.history[0].results.a.demand)
  })

  it('no Clássico a startup não tem desenvolvimento nem assinantes', () => {
    const r = run(1, state([]), { a: dec({ business: 'startup', location: 'online' }) }).history[0].results.a
    expect(r.tech).toBeUndefined()
    expect(r.revenue).toBeGreaterThan(0)
  })
})
