import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, SERVICES } from './config'
import { sanitizeDecision } from './rules'
import { memberChurn } from './sectors/services'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings } from './types'

const services: GameSettings = { ...DEFAULT_SETTINGS, mode: 'servicos', luck: false }
const gym = BUSINESSES.estudio_fitness
const plan = (extra: Partial<Decision> = {}) =>
  dec({ business: 'estudio_fitness', location: 'bairro_residencial', employees: 10, stock: 0, marketing: 3000, ...extra })
const club = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({ business: 'estudio_fitness', location: 'bairro_residencial', stockUnits: 0, reputation: 50, ...extra })
const month = (decision: Decision, team = club({ id: 'a' }), round = 2) =>
  run(round, state([team], { settings: services }), { a: decision })

describe('modo Serviços', () => {
  it('mensalistas voltam sem disputar clientes, menos os que cancelam, e são atendidos primeiro', () => {
    const r = month(plan({ employees: 3 }), club({ id: 'a', members: 300 })).history[0].results.a
    const churn = memberChurn(gym, 'padrao', 1, 50)
    const kept = Math.round(300 * (1 - churn))
    const capacity = 3 * gym.capacityPerEmployee
    expect(r.services).toMatchObject({ membersStart: 300, cancelled: 300 - kept, servedMembers: Math.min(kept, capacity) })
    expect(r.served).toBe(capacity)
    expect(r.services?.servedNew).toBe(capacity - Math.min(kept, capacity))
  })

  it('parte dos clientes novos atendidos vira mensalista', () => {
    const r = month(plan({ employees: 30 })).history[0].results.a
    expect(r.services?.servedNew).toBeGreaterThan(0)
    expect(r.services?.newMembers).toBe(Math.round((r.services?.servedNew ?? 0) * (gym.memberShare ?? 0)))
    expect(r.services?.members).toBe((r.services?.servedMembers ?? 0) + (r.services?.newMembers ?? 0))
  })

  it('equipe sobrecarregada pede aumento no mês seguinte', () => {
    const s = month(plan({ employees: 1 }))
    expect(s.history[0].results.a.services?.load).toBeGreaterThanOrEqual(SERVICES.raiseLoad)
    expect(s.teams.a.raiseRound).toBe(3)
    const calm = month(plan({ employees: 30 }))
    expect(calm.teams.a.raiseRound).toBeUndefined()
  })

  it('aceitar o aumento sobe os salários de vez', () => {
    const r = month(plan({ raise: 'accept' }), club({ id: 'a', raiseRound: 2 })).history[0].results.a
    expect(r.services).toMatchObject({ raiseRequested: true, raiseAccepted: true, quitters: 0 })
    expect(r.services?.salaryMult).toBeCloseTo(1 + SERVICES.raiseSalary, 5)
    expect(r.services?.extraSalaries).toBe(Math.round(10 * gym.salary * SERVICES.raiseSalary))
    // No mês seguinte, sem novo pedido, o aumento continua.
    const next = month(plan(), club({ id: 'a', salaryMult: 1.1 }), 3).history[0].results.a
    expect(next.services?.extraSalaries).toBe(Math.round(10 * gym.salary * 0.1))
  })

  it('recusar faz parte da equipe sair levando mensalistas', () => {
    const accept = month(plan({ raise: 'accept' }), club({ id: 'a', raiseRound: 2, members: 200 })).history[0].results.a
    const decline = month(plan({ raise: 'decline' }), club({ id: 'a', raiseRound: 2, members: 200 })).history[0].results.a
    const quitters = Math.round(10 * SERVICES.quitShare)
    expect(decline.services).toMatchObject({ raiseAccepted: false, quitters, salaryMult: 1, extraSalaries: 0 })
    expect(decline.capacity).toBe((10 - quitters) * gym.capacityPerEmployee)
    expect(decline.services?.membersLeaving).toBeGreaterThan(0)
    expect(decline.reputation - accept.reputation).toBe(SERVICES.quitReputation - SERVICES.raiseReputation)
  })

  it('depois de três aumentos aceitos, a equipe para de pedir', () => {
    const s = month(plan({ employees: 1 }), club({ id: 'a', salaryMult: 1.1 ** 3 }))
    expect(s.history[0].results.a.services?.load).toBeGreaterThanOrEqual(SERVICES.raiseLoad)
    expect(s.teams.a.raiseRound).toBeUndefined()
  })

  it('sem pedido, a resposta ao aumento não muda nada', () => {
    const a = month(plan({ raise: 'accept' })).history[0].results.a
    const b = month(plan({ raise: 'decline' })).history[0].results.a
    expect(b.profit).toBe(a.profit)
    expect(b.services?.raiseRequested).toBe(false)
  })

  it('cancelam mais com preço alto, qualidade econômica e reputação baixa', () => {
    const base = memberChurn(gym, 'padrao', 1, 50)
    expect(memberChurn(gym, 'padrao', 1.5, 50)).toBeGreaterThan(base)
    expect(memberChurn(gym, 'economica', 1, 50)).toBeGreaterThan(base)
    expect(memberChurn(gym, 'padrao', 1, 20)).toBeGreaterThan(base)
    expect(memberChurn(gym, 'premium', 1, 80)).toBeLessThan(base)
  })

  it('decisões: a resposta ao aumento é aceitar, a não ser que a equipe recuse', () => {
    expect(sanitizeDecision({ business: 'salao' }, null, 1, 6, 'servicos').raise).toBe('accept')
    expect(sanitizeDecision({ business: 'salao', raise: 'decline' }, null, 1, 6, 'servicos').raise).toBe('decline')
  })
})
