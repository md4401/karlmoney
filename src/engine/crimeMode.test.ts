import { describe, expect, it } from 'vitest'
import { BUSINESSES, CRIME, DEFAULT_SETTINGS, START_CASH } from './config'
import { bribeHeat, bribeRisk, frontUpgradeCost, raidChance, sanitizeDecision, seizeShare, winChance } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings } from './types'

const crime: GameSettings = { ...DEFAULT_SETTINGS, mode: 'crime' }
const bar = (extra: Partial<Decision> = {}) =>
  dec({ business: 'bar_clandestino', location: 'vida_noturna', employees: 5, stock: 2500, ...extra })
/** Sorteios fixos: os fluxos que terminam com `hits` sorteiam 0 (acontece); os outros, 0,99 (não acontece). */
const rolls =
  (...hits: string[]) =>
  (stream: string) =>
  () =>
    hits.some((h) => stream.endsWith(h)) ? 0 : 0.99

describe('modo Crime', () => {
  it('o dinheiro do crime é sujo: sem impostos, e o caixa limpo só paga o investimento inicial', () => {
    const s = run(1, state([], { settings: crime }), { a: bar() })
    const r = s.history[0].results.a
    expect(r.taxes).toBe(0)
    expect(r.profit).toBeGreaterThan(0)
    expect(r.crime?.dirty).toBe(r.profit)
    expect(r.cash).toBe(START_CASH - BUSINESSES.bar_clandestino.setupCost)
    expect(s.teams.a.dirtyCash).toBe(r.profit)
  })

  it('lavagem pela empresa de fachada: até o limite dela e com taxa', () => {
    const team = makeTeam({ id: 'a', business: 'bar_clandestino', location: 'vida_noturna', dirtyCash: 40_000, heat: 10 })
    const s = run(2, state([team], { settings: crime }), { a: bar({ launder: 100_000, front: 'lavajato' }) })
    const r = s.history[0].results.a
    const lava = CRIME.fronts.lavajato
    const fee = Math.round(lava.capacity * lava.fee)
    expect(r.crime).toMatchObject({ frontCost: lava.cost, laundered: lava.capacity, launderFee: fee })
    expect(r.cash).toBe(team.cash + lava.capacity - fee - lava.cost)
    expect(r.crime?.dirty).toBe(40_000 + r.profit - lava.capacity)
    expect(s.teams.a.front).toBe('lavajato')
  })

  it('fachada só troca por uma maior; no Crime não há seguro; fora dele não há decisões do crime', () => {
    const team = makeTeam({ id: 'a', business: 'trafico', location: 'porto', front: 'bistro' })
    const d = sanitizeDecision({ front: 'lavajato', insurance: true }, team, 2, 6, 'crime')
    expect(d.front).toBe('bistro')
    expect(d.insurance).toBe(false)
    expect(sanitizeDecision({ front: 'cambio' }, team, 2, 6, 'crime').front).toBe('cambio')
    expect(frontUpgradeCost('bistro', 'cambio')).toBe(CRIME.fronts.cambio.cost - CRIME.fronts.bistro.cost / 2)
    expect(sanitizeDecision({ bribe: 5000, attack: true, launder: 900 }, null, 1, 6, 'classico')).toMatchObject({
      bribe: 0,
      attack: false,
      launder: 0,
      front: 'nenhuma',
    })
  })

  it('batida: capacidade −30%, apreensão do dinheiro sujo não lavado, advogado e respeito −5', () => {
    const team = makeTeam({ id: 'a', business: 'bar_clandestino', location: 'vida_noturna', dirtyCash: 20_000, heat: 70 })
    const s = run(2, state([team], { settings: crime }), { a: bar() }, { random: rolls('batida') })
    const r = s.history[0].results.a
    expect(r.crime?.raid).toBe(true)
    expect(r.crime?.raidChance).toBeCloseTo(raidChance(70))
    expect(r.capacity).toBe(Math.floor(5 * BUSINESSES.bar_clandestino.capacityPerEmployee * CRIME.raidCapacity))
    expect(r.profit).toBeGreaterThan(0)
    expect(r.crime?.confiscated).toBe(Math.round((20_000 + r.profit) * seizeShare(0)))
    expect(r.cash).toBe(team.cash - CRIME.raidLawyer)
    expect(r.reputationDelta).toBeLessThanOrEqual(CRIME.raidRespect)

    const calm = run(2, state([{ ...team, heat: 15 }], { settings: crime }), { a: bar() }, { random: rolls('batida') })
    expect(calm.history[0].results.a.crime?.raid).toBe(false)
  })

  it('seguranças diminuem a apreensão', () => {
    expect(seizeShare(0)).toBe(CRIME.raidSeize)
    expect(seizeShare(4000)).toBeCloseTo(CRIME.raidSeize - 2 * CRIME.securityStepSeize)
    expect(seizeShare(1_000_000)).toBe(CRIME.raidSeizeMin)
  })

  it('propina baixa a atenção; denunciada, a atenção sobe e o respeito cai', () => {
    const team = makeTeam({ id: 'a', business: 'bar_clandestino', location: 'vida_noturna', heat: 50 })
    const decision = bar({ bribe: 4000 })
    const quiet = run(2, state([team], { settings: crime }), { a: decision }).history[0].results.a
    const reported = run(2, state([team], { settings: crime }), { a: decision }, { random: rolls('propina') }).history[0]
      .results.a
    expect(quiet.crime?.bribeReported).toBe(false)
    expect(reported.crime?.bribeReported).toBe(true)
    const diff = (reported.crime?.heat ?? 0) - (quiet.crime?.heat ?? 0)
    expect(Math.abs(diff - (CRIME.reportHeat + bribeHeat(4000)))).toBeLessThanOrEqual(1)
    expect(reported.reputationDelta - quiet.reputationDelta).toBe(CRIME.reportRespect)
    expect(bribeRisk(4000)).toBeCloseTo(0.25)
    expect(bribeRisk(0)).toBe(0)
  })

  it('ataque: quem vence tira clientes do rival e ganha respeito; quem perde a defesa perde procura', () => {
    const a = makeTeam({ id: 'a', business: 'bar_clandestino', location: 'vida_noturna', reputation: 60 })
    const b = makeTeam({ id: 'b', business: 'trafico', location: 'vida_noturna', reputation: 50 })
    const rival = dec({ business: 'trafico', location: 'vida_noturna' })
    const peace = run(2, state([a, b], { settings: crime }), { a: bar({ employees: 30, stock: 100_000 }), b: rival })
    const war = run(
      2,
      state([a, b], { settings: crime }),
      { a: bar({ employees: 30, stock: 100_000, attack: true, security: 10_000 }), b: rival },
      { random: rolls('ataque:b') },
    )
    const p = peace.history[0].results
    const w = war.history[0].results
    expect(w.a.crime?.attack).toEqual({ cost: CRIME.attackCost, wins: 1, losses: 0, noRivals: false })
    expect(w.b.crime?.lostDefense).toBe(1)
    expect(Math.abs(w.b.demand - p.b.demand * (1 - CRIME.loserDemand))).toBeLessThanOrEqual(1)
    expect(Math.abs(w.a.demand - p.a.demand * (1 + CRIME.winnerDemand))).toBeLessThanOrEqual(1)
    expect(w.a.reputationDelta - p.a.reputationDelta).toBe(CRIME.winRespect)
    expect(w.b.reputationDelta - p.b.reputationDelta).toBe(CRIME.lostDefenseRespect)
    expect(winChance({ security: 10_000, respect: 60 }, { security: 0, respect: 50 })).toBe(CRIME.maxWin)

    const alone = run(2, state([a], { settings: crime }), { a: bar({ attack: true }) }).history[0].results.a
    expect(alone.crime?.attack).toEqual({ cost: 0, wins: 0, losses: 0, noRivals: true })
  })

  it('a atenção cresce com negócio grande e divulgação e cai sozinha com operação pequena', () => {
    const team = makeTeam({ id: 'a', business: 'trafico', location: 'porto', heat: 30 })
    const big = run(2, state([team], { settings: crime }), {
      a: dec({ business: 'trafico', location: 'porto', employees: 30, stock: 100_000, marketing: 10_000 }),
    }).history[0].results.a
    const small = run(2, state([team], { settings: crime }), {
      a: dec({ business: 'trafico', location: 'porto', employees: 1, stock: 50, marketing: 0 }),
    }).history[0].results.a
    expect(big.crime?.heat).toBeGreaterThan(30)
    expect(small.crime?.heat).toBeLessThan(30)
  })

  it('dinheiro sujo vale metade no valuation e não entra no caixa do ranking', () => {
    const team = (dirtyCash: number) =>
      makeTeam({ id: 'a', business: 'agiotagem', location: 'centro_velho', dirtyCash, heat: 0 })
    const decision = dec({ business: 'agiotagem', location: 'centro_velho', employees: 5 })
    const clean = run(2, state([team(0)], { settings: crime }), { a: decision }).history[0]
    const dirty = run(2, state([team(100_000)], { settings: crime }), { a: decision }).history[0]
    expect(clean.results.a.profit).toBeGreaterThan(0)
    expect(dirty.results.a.valuation - clean.results.a.valuation).toBe(100_000 * CRIME.dirtyValue)
    expect(dirty.ranking[0].cash).toBe(clean.ranking[0].cash)
  })
})
