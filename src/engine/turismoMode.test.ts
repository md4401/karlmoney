import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, TOURISM } from './config'
import { sanitizeDecision } from './rules'
import { seasonIndex } from './sectors/retail'
import { bookingCancelRate } from './sectors/tourism'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings } from './types'

const tour = (startMonth = 1, rounds = 6): GameSettings => ({
  ...DEFAULT_SETTINGS,
  mode: 'turismo',
  luck: false,
  startMonth,
  rounds,
})
const hotel = BUSINESSES.hotel
const stay = (extra: Partial<Decision> = {}) =>
  dec({
    business: 'hotel',
    location: 'orla',
    employees: 10,
    stock: 0,
    marketing: 3000,
    overbooking: 0,
    cancelPolicy: 'flexivel',
    ...extra,
  })
const inn = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({ business: 'hotel', location: 'orla', stockUnits: 0, ...extra })
/** Fecha o mês 2 (fevereiro, se a partida começou em janeiro). */
const month = (decision: Decision, team = inn({ id: 'a' }), settings = tour()) =>
  run(2, state([team], { settings }), { a: decision })

describe('modo Turismo e lazer', () => {
  it('a procura segue a temporada do negócio', () => {
    const big = { employees: 30 }
    const february = month(stay(big)).history[0].results.a
    const may = month(stay(big), inn({ id: 'a' }), tour(4)).history[0].results.a
    expect(february.tourism).toMatchObject({ month: 2, season: seasonIndex(hotel, 2) })
    expect(may.tourism).toMatchObject({ month: 5, season: seasonIndex(hotel, 5) })
    expect(february.tourism!.walkIns / may.tourism!.walkIns).toBeCloseTo(seasonIndex(hotel, 2) / seasonIndex(hotel, 5), 1)
  })

  it('no mês 1 ninguém reservou: toda a procura chega sem reserva', () => {
    const r = run(1, state([], { settings: tour() }), { a: stay({ employees: 30 }) }).history[0].results.a
    expect(r.tourism).toMatchObject({ booked: 0, arrived: 0 })
    expect(r.tourism?.walkIns).toBe(r.demand)
  })

  it('quem reservou chega primeiro; sem vaga, recebe o sinal de volta e uma compensação', () => {
    const team = inn({ id: 'a', bookings: 200, bookingDeposits: 200 * 600 * TOURISM.deposit, bookingPrice: 600, bookingPolicy: 'rigida' })
    const r = month(stay({ employees: 3 }), team).history[0].results.a
    const cancelled = Math.round(200 * bookingCancelRate(hotel, 'rigida'))
    const capacity = 3 * hotel.capacityPerEmployee
    const overbooked = 200 - cancelled - capacity
    expect(r.tourism).toMatchObject({ cancelled, arrived: 200 - cancelled, servedBooked: capacity, overbooked })
    expect(r.tourism?.compensation).toBe(Math.round(overbooked * 600 * TOURISM.compensation))
    expect(r.tourism?.refunds).toBe(Math.round(overbooked * 600 * TOURISM.deposit))
    // Na rígida, o sinal de quem cancelou fica com a empresa.
    expect(r.tourism?.keptDeposits).toBe(Math.round(cancelled * 600 * TOURISM.deposit))
    expect(r.tourism?.servedWalkIns).toBe(0)
  })

  it('na flexível, o sinal de quem cancela volta para o cliente', () => {
    const team = inn({ id: 'a', bookings: 100, bookingDeposits: 100 * 600 * TOURISM.deposit, bookingPrice: 600, bookingPolicy: 'flexivel' })
    const r = month(stay({ employees: 30 }), team).history[0].results.a
    const cancelled = Math.round(100 * bookingCancelRate(hotel, 'flexivel'))
    expect(bookingCancelRate(hotel, 'flexivel')).toBeGreaterThan(bookingCancelRate(hotel, 'rigida'))
    expect(r.tourism).toMatchObject({ cancelled, keptDeposits: 0, overbooked: 0 })
    expect(r.tourism?.refunds).toBe(Math.round(cancelled * 600 * TOURISM.deposit))
  })

  it('na flexível, cancelamento em cima da hora deixa parte da vaga parada', () => {
    const booked = { bookings: 100, bookingDeposits: 100 * 600 * TOURISM.deposit, bookingPrice: 600 }
    const flex = month(stay({ employees: 4 }), inn({ id: 'a', ...booked, bookingPolicy: 'flexivel' })).history[0].results.a
    const cancelled = Math.round(100 * bookingCancelRate(hotel, 'flexivel'))
    const capacity = 4 * hotel.capacityPerEmployee
    const held = Math.min(capacity - flex.tourism!.servedBooked, Math.round(cancelled * TOURISM.lateCancelHold))
    expect(flex.tourism?.heldByCancellations).toBe(held)
    expect(flex.tourism?.servedWalkIns).toBe(
      Math.min(flex.tourism!.walkIns, capacity - flex.tourism!.servedBooked - held),
    )
    const rigid = month(stay({ employees: 4 }), inn({ id: 'a', ...booked, bookingPolicy: 'rigida' })).history[0].results.a
    expect(rigid.tourism?.heldByCancellations).toBe(0)
  })

  it('reservas para o mês seguinte vão até a capacidade com o overbooking; o sinal entra no caixa e é dívida', () => {
    const tight = month(stay({ employees: 1, overbooking: 0 }))
    const over = month(stay({ employees: 1, overbooking: 0.2 }))
    const capacity = hotel.capacityPerEmployee
    const a = tight.history[0].results.a
    const b = over.history[0].results.a
    expect(a.tourism?.requests).toBeGreaterThan(Math.floor(capacity * 1.2))
    expect(a.tourism?.newBookings).toBe(capacity)
    expect(b.tourism?.newBookings).toBe(Math.floor(capacity * 1.2))
    expect(over.teams.a.bookings).toBe(b.tourism?.newBookings)
    expect(b.cash - a.cash).toBe((b.tourism?.newDeposits ?? 0) - (a.tourism?.newDeposits ?? 0))
    expect(Math.abs(b.valuation - a.valuation)).toBeLessThanOrEqual(2)
  })

  it('no último mês não há reservas para depois do fim', () => {
    const r = month(stay({ employees: 30 }), inn({ id: 'a' }), tour(1, 2)).history[0].results.a
    expect(r.tourism?.requests).toBeGreaterThan(0)
    expect(r.tourism?.newBookings).toBe(0)
  })

  it('decisões: overbooking de 0 a 30% e política de cancelamento, só no Turismo', () => {
    expect(sanitizeDecision({ business: 'hotel', overbooking: 0.9 }, null, 1, 6, 'turismo')).toMatchObject({
      overbooking: TOURISM.maxOverbooking,
      cancelPolicy: 'flexivel',
    })
    expect(sanitizeDecision({ business: 'hotel', cancelPolicy: 'rigida' }, null, 1, 6, 'turismo').cancelPolicy).toBe('rigida')
    expect(sanitizeDecision({ business: 'cafeteria', overbooking: 0.2 }, null, 1, 6, 'classico').overbooking).toBe(0)
  })
})
