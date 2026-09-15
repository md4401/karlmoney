import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, TRANSPORT } from './config'
import { breakChance, fleetSize, marketValue, sanitizeDecision, startingFleet } from './rules'
import { openMonthMarket } from './sectors'
import { driverNet, fleetValue, openFuel } from './sectors/transport'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings, Maintenance, VehicleLot } from './types'

const transport = (rounds = 6): GameSettings => ({ ...DEFAULT_SETTINGS, mode: 'transporte', luck: false, rounds })
const carrier = BUSINESSES.transportadora
const trucks = (extra: Partial<Decision> = {}) =>
  dec({ business: 'transportadora', location: 'rodovia', employees: 30, stock: 0, marketing: 3000, ...extra })
const lot = (extra: Partial<VehicleLot> = {}): VehicleLot => ({
  units: 4,
  price: carrier.vehiclePrice ?? 0,
  value: 50_000,
  age: 12,
  wear: 30,
  ...extra,
})
const company = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({ business: 'transportadora', location: 'rodovia', stockUnits: 0, fleet: [lot()], ...extra })
/** Fecha o mês 2 de uma transportadora (sem sorteios: quebra a parte esperada da frota). */
const month = (decision: Decision, team = company({ id: 'a' }), extra = {}) =>
  run(2, state([team], { settings: transport(), ...extra }), { a: decision })

describe('modo Transporte e logística', () => {
  it('a empresa começa com a frota usada do negócio, que entra no valuation', () => {
    const next = run(1, state([], { settings: transport() }), { a: trucks() })
    const r = next.history[0].results.a
    const start = startingFleet(carrier)
    expect(fleetSize(start)).toBe(carrier.startVehicles)
    expect(start[0]).toMatchObject({ age: TRANSPORT.startAge, wear: TRANSPORT.startWear })
    expect(r.transport?.fleet).toMatchObject({ vehiclesStart: carrier.startVehicles, bought: 0, sold: 0 })
    expect(next.teams.a.fleet?.[0].age).toBe(TRANSPORT.startAge + 1)
    expect(r.transport?.fleet?.value).toBe(Math.round(fleetValue(next.teams.a.fleet ?? [])))
  })

  it('combustível: aparece quando o mês abre, anda metade do caminho até o alvo e sobe com os eventos', () => {
    const calm = state([], { settings: transport() })
    const seed = { gameId: 'g', round: 1, randomness: false }
    expect(openFuel(seed, calm, 1)).toEqual({ price: TRANSPORT.fuelRef, forecast: TRANSPORT.fuelRef })
    const oil = state([], { settings: transport(), events: { 1: 'petroleo_dispara' } })
    const target = TRANSPORT.fuelRef * 1.25
    expect(openFuel(seed, oil, 1).price).toBeCloseTo(target, 2)
    const history = [{ round: 1, market: { fuel: { price: TRANSPORT.fuelRef, forecast: TRANSPORT.fuelRef } } }]
    const second = openFuel({ ...seed, round: 2 }, { ...oil, history } as never, 2)
    expect(second.price).toBeCloseTo(TRANSPORT.fuelRef + TRANSPORT.fuelReversion * (target - TRANSPORT.fuelRef), 1)
    expect(openMonthMarket('g', calm, 1).fuel?.[1]?.price).toBeGreaterThan(0)
    const classic = state([])
    expect(openMonthMarket('g', classic, 1)).toBe(classic)
  })

  it('quebras: a chance cresce com o desgaste, o veículo quebrado para metade do mês e o conserto custa', () => {
    expect(breakChance(0)).toBeCloseTo(TRANSPORT.breakBase)
    expect(breakChance(100)).toBeCloseTo(TRANSPORT.breakBase + TRANSPORT.breakWear)
    const r = month(trucks(), company({ id: 'a', fleet: [lot({ wear: 60 })] })).history[0].results.a
    const f = r.transport!.fleet!
    const broken = 4 * breakChance(60)
    expect(f.broken).toBeCloseTo(broken, 1)
    expect(f.vehicleCapacity).toBe(Math.floor((4 - broken * TRANSPORT.breakDowntime) * (carrier.vehicleTrips ?? 0)))
    expect(r.capacity).toBe(f.vehicleCapacity)
    expect(f.repairCost).toBe(Math.round(broken * (carrier.vehiclePrice ?? 0) * TRANSPORT.repairCost))
  })

  it('manutenção: sem ela a frota se gasta mais; a completa recupera; a depreciação sai do lucro, não do caixa', () => {
    const price = carrier.vehiclePrice ?? 0
    const team = company({ id: 'a', fleet: [lot({ value: marketValue(carrier, { price, age: 12, wear: 30 }) })] })
    const play = (maintenance: Maintenance) => month(trucks({ maintenance }), team)
    const none = play('nenhuma')
    const preventive = play('preventiva')
    const full = play('completa')
    const wear = (s: typeof none) => s.teams.a.fleet![0].wear
    expect(wear(none)).toBeGreaterThan(wear(preventive))
    expect(wear(full)).toBeLessThan(team.fleet![0].wear)
    expect(full.teams.a.fleet![0].value).toBeLessThanOrEqual(team.fleet![0].value)
    for (const [s, m] of [
      [none, 'nenhuma'],
      [preventive, 'preventiva'],
      [full, 'completa'],
    ] as const) {
      const r = s.history[0].results.a
      const f = r.transport!.fleet!
      expect(f.maintenanceCost).toBe(Math.round(4 * (carrier.upkeep ?? 0) * TRANSPORT.maintenance[m].cost))
      expect(f.depreciation).toBeGreaterThanOrEqual(0)
      expect(r.cash).toBe(team.cash + r.profit + f.depreciation)
    }
    const depreciation = (s: typeof none) => s.history[0].results.a.transport!.fleet!.depreciation
    expect(depreciation(none)).toBeGreaterThan(depreciation(preventive))
    expect(depreciation(preventive)).toBeGreaterThan(0)
  })

  it('compra e venda: vende os mais desgastados por 90% do valor e o dinheiro da compra vira frota', () => {
    const team = company({
      id: 'a',
      fleet: [lot({ units: 2, wear: 70, value: 40_000, age: 30 }), lot({ units: 3, wear: 10, value: 60_000, age: 3 })],
    })
    const s = month(trucks({ sellVehicles: 2, buyVehicles: 1 }), team)
    const r = s.history[0].results.a
    const f = r.transport!.fleet!
    expect(f).toMatchObject({ vehiclesStart: 5, sold: 2, bought: 1, vehicles: 4 })
    expect(f.saleValue).toBe(Math.round(80_000 * TRANSPORT.resale))
    expect(f.saleLoss).toBe(80_000 - f.saleValue)
    expect(f.purchase).toBe(carrier.vehiclePrice)
    expect(s.teams.a.fleet?.map((l) => l.units)).toEqual([3, 1])
    expect(r.cash).toBe(team.cash + r.profit - (f.purchase - f.saleValue - f.depreciation - f.saleLoss))
  })

  it('quem não envia repete a decisão sem comprar nem vender veículos', () => {
    const team = company({ id: 'a', lastDecision: trucks({ buyVehicles: 3, sellVehicles: 1 }) })
    const r = run(2, state([team], { settings: transport() }), {}).history[0].results.a
    expect(r.submitted).toBe(false)
    expect(r.transport?.fleet).toMatchObject({ bought: 0, sold: 0 })
  })

  it('app de corrida: combustível caro e comissão alta fazem os motoristas ganharem menos, trabalharem menos e saírem', () => {
    const app = BUSINESSES.app_corrida
    const team = makeTeam({ id: 'a', business: 'app_corrida', location: 'centro_cidade', stockUnits: 0, drivers: 80 })
    const ride = (extra: Partial<Decision> = {}) =>
      dec({ business: 'app_corrida', location: 'centro_cidade', employees: 30, stock: 0, marketing: 3000, ...extra })
    const normal = month(ride(), team).history[0].results.a
    const drivers = normal.transport!.drivers!
    expect(drivers.perRide).toBeCloseTo(driverNet(app, ride(), TRANSPORT.fuelRef), 2)
    expect(normal.revenue).toBe(Math.round(normal.served * app.refPrice * 0.25))
    expect(normal.transport?.fleet).toBeUndefined()
    const fuel = { 2: { price: TRANSPORT.fuelRef * 1.5, forecast: TRANSPORT.fuelRef * 1.5 } }
    const expensive = month(ride(), team, { fuel }).history[0].results.a.transport!.drivers!
    expect(expensive.perRide).toBeLessThan(drivers.perRide)
    expect(expensive.hours).toBeLessThan(drivers.hours)
    expect(expensive.left).toBeGreaterThan(drivers.left)
    const greedy = month(ride({ commission: 0.4 }), team).history[0].results.a.transport!.drivers!
    expect(greedy.income).toBeLessThan(drivers.income)
    expect(greedy.left).toBeGreaterThan(drivers.left)
  })

  it('combustível caro diminui a procura da locadora e aumenta a do app de corrida', () => {
    const fuel = { 2: { price: TRANSPORT.fuelRef * 1.5, forecast: TRANSPORT.fuelRef * 1.5 } }
    const demand = (business: 'locadora' | 'app_corrida', location: 'aeroporto', extra = {}) =>
      month(
        dec({ business, location, employees: 30, stock: 0, marketing: 3000 }),
        makeTeam({ id: 'a', business, location, stockUnits: 0 }),
        extra,
      ).history[0].results.a.demand
    const rental = demand('locadora', 'aeroporto', { fuel }) / demand('locadora', 'aeroporto')
    expect(rental).toBeCloseTo(1.5 ** -(BUSINESSES.locadora.fuelDemand ?? 0), 2)
    const rides = demand('app_corrida', 'aeroporto', { fuel }) / demand('app_corrida', 'aeroporto')
    expect(rides).toBeCloseTo(1.5 ** -(BUSINESSES.app_corrida.fuelDemand ?? 0), 2)
  })

  it('decisões: compra, venda, manutenção e comissão só valem no Transporte', () => {
    expect(
      sanitizeDecision({ business: 'transportadora', buyVehicles: 999, sellVehicles: 99, maintenance: 'completa' }, null, 1, 6, 'transporte'),
    ).toMatchObject({ buyVehicles: TRANSPORT.maxVehicles, sellVehicles: carrier.startVehicles, maintenance: 'completa' })
    expect(sanitizeDecision({ business: 'app_corrida', commission: 0.9, buyVehicles: 3 }, null, 1, 6, 'transporte')).toMatchObject({
      commission: TRANSPORT.app.maxCommission,
      buyVehicles: 0,
    })
    expect(
      sanitizeDecision({ business: 'cafeteria', buyVehicles: 3, commission: 0.3, maintenance: 'nenhuma' }, null, 1, 6, 'classico'),
    ).toMatchObject({ buyVehicles: 0, sellVehicles: 0, commission: 0, maintenance: 'preventiva' })
  })
})
