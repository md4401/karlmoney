import { BUSINESSES, INTENSITY, QUALITY, TRANSPORT, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import { activeEvents, type Modifiers } from '../events'
import { monthRandom, type MonthSeed } from '../rng'
import { breakChance, clamp, fleetSize, marketValue, startingFleet } from '../rules'
import type { Month, SectorRules, SectorSettle, SettleContext } from '../sector'
import type { Decision, EventChoice, FuelQuote, GameSettings, GameState, TeamState, VehicleLot } from '../types'

const cents = (value: number) => Math.round(value * 100) / 100
const tenths = (value: number) => Math.round(value * 10) / 10

/** Desgaste médio da frota (0 a 100). */
export function averageWear(fleet: VehicleLot[]): number {
  const units = fleetSize(fleet)
  return units > 0 ? fleet.reduce((sum, lot) => sum + lot.units * lot.wear, 0) / units : 0
}

/** Soma do valor dos veículos da frota. */
export function fleetValue(fleet: VehicleLot[]): number {
  return fleet.reduce((sum, lot) => sum + lot.units * lot.value, 0)
}

/** Chance média de quebra de um veículo da frota no mês. */
export function fleetBreakChance(fleet: VehicleLot[]): number {
  const units = fleetSize(fleet)
  return units > 0 ? fleet.reduce((sum, lot) => sum + lot.units * breakChance(lot.wear), 0) / units : 0
}

/** Para onde o combustível é puxado no mês: referência × eventos em andamento, com a intensidade da partida. */
function fuelTarget(settings: Pick<GameSettings, 'intensity'>, events: Record<string, EventChoice>, round: number): number {
  const k = INTENSITY[settings.intensity].factor
  return activeEvents(events, round).reduce(
    (price, a) => price * (1 + ((a.event.fuelMult ?? 1) - 1) * k),
    TRANSPORT.fuelRef,
  )
}

/** Sorteio do combustível (0,5 = sem oscilação quando os sorteios estão desligados). */
function draw(seed: MonthSeed, stream: string): number {
  return seed.randomness === false && !seed.random ? 0.5 : monthRandom(seed, stream)()
}

/**
 * Combustível na abertura do mês: anda metade do caminho entre o preço do mês anterior e o alvo (referência × eventos)
 * e ainda oscila. A previsão do mês seguinte usa a mesma regra com os eventos que continuam, e pode errar.
 */
export function openFuel(
  seed: MonthSeed,
  state: GameState,
  round: number,
  events: Record<string, EventChoice> = state.events,
): FuelQuote {
  const ref = TRANSPORT.fuelRef
  const min = ref * TRANSPORT.minFuel
  const max = ref * TRANSPORT.maxFuel
  const last = state.history.find((h) => h.round === round - 1)?.market?.fuel?.price
  const target = fuelTarget(state.settings, events, round)
  const shock = (draw(seed, 'combustivel') * 2 - 1) * TRANSPORT.fuelVolatility
  const raw =
    last === undefined ? target * (1 + shock / 2) : last + TRANSPORT.fuelReversion * (target - last) + shock * ref
  const price = cents(clamp(raw, min, max))
  const next = price + TRANSPORT.fuelReversion * (fuelTarget(state.settings, events, round + 1) - price)
  const error = (draw(seed, 'combustivel:previsao') * 2 - 1) * TRANSPORT.fuelForecastError * TRANSPORT.fuelVolatility
  return { price, forecast: cents(clamp(next * (1 + error), min, max)) }
}

/** Combustível do mês que está sendo fechado: o gravado quando o mês abriu (ou calculado agora). */
export function monthFuel(month: Month): FuelQuote {
  if (!month.market.fuel) {
    month.market.fuel =
      month.state.fuel?.[month.round] ?? openFuel(month.input, month.state, month.round, month.events)
  }
  return month.market.fuel
}

/** Vende os veículos mais desgastados (empatando, os mais velhos). */
function sellWorn(fleet: VehicleLot[], count: number): { kept: VehicleLot[]; sold: VehicleLot[] } {
  const order = fleet
    .map((lot, index) => ({ lot, index }))
    .sort((a, b) => b.lot.wear - a.lot.wear || b.lot.age - a.lot.age || a.index - b.index)
  const selling = new Map<number, number>()
  let left = count
  for (const { lot, index } of order) {
    if (left <= 0) break
    const units = Math.min(lot.units, left)
    selling.set(index, units)
    left -= units
  }
  const kept: VehicleLot[] = []
  const sold: VehicleLot[] = []
  fleet.forEach((lot, index) => {
    const units = selling.get(index) ?? 0
    if (units > 0) sold.push({ ...lot, units })
    if (lot.units > units) kept.push({ ...lot, units: lot.units - units })
  })
  return { kept, sold }
}

/** Compra e venda no começo do mês: usados saem por 90% do valor e novos entram pelo preço do mês. */
export function fleetTrade(
  biz: BusinessConfig,
  fleet: VehicleLot[],
  decision: Pick<Decision, 'buyVehicles' | 'sellVehicles'>,
  priceMult = 1,
) {
  const { kept, sold } = sellWorn(fleet, decision.sellVehicles)
  const soldBook = Math.round(fleetValue(sold))
  const saleValue = Math.round(soldBook * TRANSPORT.resale * priceMult)
  const price = Math.round((biz.vehiclePrice ?? 0) * priceMult)
  const bought = decision.buyVehicles
  const lots: VehicleLot[] = bought > 0 ? [...kept, { units: bought, price, value: price, age: 0, wear: 0 }] : kept
  return {
    lots,
    sold: fleetSize(sold),
    soldBook,
    saleValue,
    saleLoss: soldBook - saleValue,
    bought,
    price,
    purchase: bought * price,
  }
}

/** Desgaste que cada veículo ganha no mês: uso da frota, manutenção, qualidade e eventos (a completa ainda recupera). */
export function wearChange(
  biz: BusinessConfig,
  decision: Pick<Decision, 'maintenance' | 'quality'>,
  utilization: number,
  wearMod = 1,
): number {
  const maintenance = TRANSPORT.maintenance[decision.maintenance]
  const use = TRANSPORT.idleWear + (1 - TRANSPORT.idleWear) * clamp(utilization, 0, 1)
  return (biz.wearRate ?? 0) * use * maintenance.wear * TRANSPORT.qualityWear[decision.quality] * wearMod - maintenance.recover
}

/** Frota no fim do mês: um mês mais velha, com o desgaste do mês e o valor que isso tira (o valor nunca sobe). */
export function ageFleet(biz: BusinessConfig, fleet: VehicleLot[], change: number): VehicleLot[] {
  return fleet.map((lot) => {
    const age = lot.age + 1
    const wear = tenths(clamp(lot.wear + change, 0, 100))
    return { ...lot, age, wear, value: cents(Math.min(lot.value, marketValue(biz, { price: lot.price, age, wear }))) }
  })
}

/** Veículos que quebram no mês pelo desgaste do começo do mês. Sem sorteios, quebra a parte esperada de cada lote. */
function brokenIn(month: Month, teamId: string, lot: VehicleLot, index: number): number {
  const chance = breakChance(lot.wear)
  const { input } = month
  if (input.randomness === false && !input.random) return lot.units * chance
  const random = monthRandom(input, `${teamId}:quebra:${index}`)
  let broken = 0
  for (let i = 0; i < lot.units; i++) if (random() < chance) broken++
  return broken
}

/** Salários a mais (premium) ou a menos (econômica) pela qualidade. */
function qualityPay({ p, month, d, biz }: SettleContext): number {
  return Math.round(
    d.employees * biz.salary * p.mods.salary * month.pace.cost * (TRANSPORT.qualitySalary[d.quality] - 1),
  )
}

/** Funcionários trabalhando e o que eles atendem no mês. */
function staffCapacity({ p, d, biz, strike, accepted }: SettleContext): { staff: number; capacity: number } {
  const staff = p.luck.sick ? d.employees - 1 : d.employees
  return {
    staff,
    capacity: Math.floor(
      staff *
        biz.capacityPerEmployee *
        QUALITY[d.quality].capacityMult *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1),
    ),
  }
}

/** App de corrida: quanto o motorista ganha por corrida (tarifa sem a comissão, menos combustível e custo do carro). */
export function driverNet(
  biz: BusinessConfig,
  decision: Pick<Decision, 'price' | 'commission' | 'quality'>,
  fuel: number,
  priceMult = 1,
): number {
  return (
    decision.price * priceMult * (1 - decision.commission) -
    (biz.fuelPerUnit ?? 0) * fuel -
    (biz.driverCost ?? 0) * TRANSPORT.app.qualityCarCost[decision.quality]
  )
}

/** App de corrida: parte do mês que os motoristas trabalham, pelo ganho do mês cheio em relação à referência. */
export function driverHours(fullIncomeRatio: number): number {
  const app = TRANSPORT.app
  return clamp(app.minHours + (1 - app.minHours) * fullIncomeRatio, app.minHours, app.maxHours)
}

/** App de corrida: motoristas que saem (ganharam pouco) e que entram (falta motorista e o ganho do mês cheio atrai). */
export function driverFlow(
  drivers: number,
  incomeRatio: number,
  fullIncomeRatio: number,
  demand: number,
  ridesPerDriver: number,
): { leaveRate: number; left: number; joined: number; end: number } {
  const app = TRANSPORT.app
  const leaveRate = clamp(app.baseLeave / Math.max(0.1, incomeRatio) ** 2, app.minLeave, app.maxLeave)
  const left = Math.round(drivers * leaveRate)
  const wanted = Math.ceil((demand * app.wantedMargin) / Math.max(1, ridesPerDriver))
  const attraction = clamp((fullIncomeRatio - app.joinFrom) / app.joinSpan, 0, app.maxJoin)
  const joined = Math.round(Math.max(0, wanted - (drivers - left)) * app.joinSpeed * attraction)
  return { leaveRate, left, joined, end: Math.min(app.maxDrivers, drivers - left + joined) }
}

/** O que a equipe vê no formulário: combustível, frota (ou motoristas) e capacidade. */
export interface TransportPreview {
  /** Combustível hoje, previsão para o mês seguinte e efeito dele na procura do negócio (1 = nenhum). */
  fuel: number
  forecast: number
  demandMult: number
  staffCapacity: number
  fleet?: {
    /** Frota antes da compra e da venda. */
    lots: { units: number; age: number; wear: number; breakChance: number; value: number }[]
    vehiclesStart: number
    valueStart: number
    /** Venda dos mais desgastados, compra de novos e a frota do mês. */
    sold: number
    saleValue: number
    bought: number
    price: number
    purchase: number
    vehicles: number
    wear: number
    breakChance: number
    /** Capacidade dos veículos sem quebras e com as quebras esperadas. */
    vehicleCapacity: number
    expectedBroken: number
    expectedCapacity: number
    maintenanceCost: number
    expectedRepairs: number
    /** Combustível e custo total por unidade atendida. */
    fuelPerUnit: number
    costPerUnit: number
  }
  drivers?: {
    drivers: number
    perRide: number
    fullIncome: number
    reference: number
    hours: number
    capacity: number
  }
}

export function transportPreview(
  team: TeamState | null,
  decision: Decision,
  quote: FuelQuote | undefined,
  mods: Modifiers,
  dilemma: { raise: boolean; green: boolean },
): TransportPreview {
  const biz = BUSINESSES[decision.business]
  const fuel = quote?.price ?? TRANSPORT.fuelRef
  const common = {
    fuel,
    forecast: quote?.forecast ?? fuel,
    demandMult: biz.fuelDemand ? (fuel / TRANSPORT.fuelRef) ** -biz.fuelDemand : 1,
    staffCapacity: Math.floor(
      decision.employees *
        biz.capacityPerEmployee *
        QUALITY[decision.quality].capacityMult *
        (dilemma.raise ? RAISE.capacityMult : 1),
    ),
  }
  const green = dilemma.green ? GREEN.costMult : 1
  if (biz.ridesPerDriver) {
    const drivers = team?.drivers ?? biz.startDrivers ?? 0
    const perRide = driverNet(biz, decision, fuel)
    const reference = TRANSPORT.app.driverIncome * mods.driverIncome * TRANSPORT.app.qualityIncome[decision.quality]
    const fullIncome = perRide * biz.ridesPerDriver
    const hours = driverHours(fullIncome / reference)
    return {
      ...common,
      drivers: {
        drivers,
        perRide,
        fullIncome,
        reference,
        hours,
        capacity: Math.floor(drivers * biz.ridesPerDriver * hours),
      },
    }
  }
  const start = team?.fleet ?? startingFleet(biz)
  const trade = fleetTrade(biz, start, decision, mods.vehiclePrice)
  const trips = (biz.vehicleTrips ?? 0) * QUALITY[decision.quality].capacityMult
  const vehicles = fleetSize(trade.lots)
  const wear = averageWear(trade.lots)
  const expectedBroken = trade.lots.reduce((sum, lot) => sum + lot.units * breakChance(lot.wear), 0)
  const costMult = QUALITY[decision.quality].costMult * mods.cost * green
  const fuelPerUnit = (biz.fuelPerUnit ?? 0) * (1 + (TRANSPORT.wearFuel * wear) / 100) * fuel * costMult
  const vehiclePrice = biz.vehiclePrice ?? 0
  return {
    ...common,
    fleet: {
      lots: start.map((lot) => ({
        units: lot.units,
        age: lot.age,
        wear: lot.wear,
        breakChance: breakChance(lot.wear),
        value: lot.value,
      })),
      vehiclesStart: fleetSize(start),
      valueStart: Math.round(fleetValue(start)),
      sold: trade.sold,
      saleValue: trade.saleValue,
      bought: trade.bought,
      price: trade.price,
      purchase: trade.purchase,
      vehicles,
      wear,
      breakChance: fleetBreakChance(trade.lots),
      vehicleCapacity: Math.floor(vehicles * trips),
      expectedBroken,
      expectedCapacity: Math.floor((vehicles - expectedBroken * TRANSPORT.breakDowntime) * trips),
      maintenanceCost: Math.round(
        vehicles * (biz.upkeep ?? 0) * TRANSPORT.maintenance[decision.maintenance].cost * mods.maintenance,
      ),
      expectedRepairs: Math.round(expectedBroken * vehiclePrice * TRANSPORT.repairCost * mods.maintenance),
      fuelPerUnit,
      costPerUnit: biz.unitCost * costMult + fuelPerUnit,
    },
  }
}

/** Frota: compra e venda, quebras, combustível, manutenção e depreciação. */
function fleetSettle(ctx: SettleContext, fuel: number): SectorSettle {
  const { p, month, d, biz, start, numbers, rawDemand, accepted } = ctx
  const green = accepted('sustentavel')
  const maintenance = TRANSPORT.maintenance[d.maintenance]
  const vehiclePrice = biz.vehiclePrice ?? 0

  // Compra e venda no começo do mês (a empresa nova começa com a frota do negócio)
  const startFleet = start.fleet ?? startingFleet(biz)
  const trade = fleetTrade(biz, startFleet, d, p.mods.vehiclePrice)
  const lots = trade.lots
  const vehicles = fleetSize(lots)
  const wearStart = averageWear(lots)

  // Quebras pelo desgaste: o veículo quebrado fica parado parte do mês
  const brokenByLot = lots.map((lot, index) => brokenIn(month, p.ref.id, lot, index))
  const broken = brokenByLot.reduce((sum, n) => sum + n, 0)
  const vehicleCapacity = Math.floor(
    lots.reduce((sum, lot, index) => sum + lot.units - brokenByLot[index] * TRANSPORT.breakDowntime, 0) *
      (biz.vehicleTrips ?? 0) *
      QUALITY[d.quality].capacityMult,
  )
  const { staff, capacity: staffCap } = staffCapacity(ctx)
  const capacity = Math.min(vehicleCapacity, staffCap)
  const demand = Math.round(rawDemand)
  const served = Math.min(demand, capacity)
  const delivered = accepted('pedido') ? Math.floor(Math.min(numbers.lote, Math.max(0, capacity - served))) : 0
  const trips = served + delivered
  const utilization = vehicleCapacity > 0 ? Math.min(1, trips / vehicleCapacity) : 0

  // Custo por viagem, com o combustível (a frota gasta faz gastar mais): a qualidade muda os dois
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (green ? GREEN.costMult : 1)
  const fuelLiters = trips * (biz.fuelPerUnit ?? 0) * (1 + (TRANSPORT.wearFuel * wearStart) / 100)
  const fuelCost = Math.round(fuelLiters * fuel * costMult)

  // Manutenção, consertos e o desgaste do mês, que tira valor da frota
  const maintenanceCost = Math.round(vehicles * (biz.upkeep ?? 0) * maintenance.cost * p.mods.maintenance)
  const repairCost = Math.round(broken * vehiclePrice * TRANSPORT.repairCost * p.mods.maintenance)
  const endFleet = ageFleet(biz, lots, wearChange(biz, d, utilization, p.mods.wear))
  const value = Math.round(fleetValue(endFleet))
  const depreciation = Math.round(fleetValue(lots)) - value
  const pay = qualityPay(ctx)

  return {
    op: {
      subscription: false,
      subscribersStart: 0,
      churn: 0,
      retained: 0,
      returning: 0,
      staff,
      capacity,
      demand,
      costMult,
      available: Infinity,
      served,
      unserved: demand - served,
      delivered,
      leftover: 0,
      stockLeft: 0,
      goods: Math.round(trips * biz.unitCost * costMult) + fuelCost,
      revenue: Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1)),
      extraRevenue: Math.round(delivered * numbers.pedidoPrice),
      appFee: 0,
      sectorCosts: maintenanceCost + repairCost + depreciation + trade.saleLoss + pay,
      // Caixa: veículos comprados saem e vendidos entram; depreciação e perda na venda não saem do caixa.
      capex: trade.purchase - trade.saleValue - depreciation - trade.saleLoss,
    },
    finish: () => ({
      // Cliente esperando por veículo quebrado: reputação −1 a cada 10% da frota quebrada.
      reputation: vehicles > 0 ? -Math.round(broken / vehicles / TRANSPORT.breakReputationPer) : 0,
      assets: value,
      team: { fleet: endFleet },
      result: {
        transport: {
          fuelPrice: fuel,
          fuelLiters: Math.round(fuelLiters),
          fuelCost,
          staffCapacity: staffCap,
          qualityPay: pay,
          fleet: {
            vehiclesStart: fleetSize(startFleet),
            sold: trade.sold,
            bought: trade.bought,
            vehicles,
            vehiclePrice: trade.price,
            purchase: trade.purchase,
            saleValue: trade.saleValue,
            saleLoss: trade.saleLoss,
            broken: tenths(broken),
            vehicleCapacity,
            utilization: cents(utilization),
            maintenance: d.maintenance,
            maintenanceCost,
            repairCost,
            depreciation,
            wearStart: tenths(wearStart),
            wear: tenths(averageWear(endFleet)),
            nextBreakChance: Math.round(fleetBreakChance(endFleet) * 1000) / 1000,
            value,
          },
        },
      },
    }),
  }
}

/** App de corrida: motoristas parceiros, que decidem quanto trabalhar e se ficam pelo ganho do mês. */
function appSettle(ctx: SettleContext, fuel: number): SectorSettle {
  const { p, d, biz, start, numbers, rawDemand, accepted } = ctx
  const green = accepted('sustentavel')
  const rides = biz.ridesPerDriver ?? 0
  const priceMult = accepted('promocao') ? PROMO.priceMult : 1

  // Motoristas trabalham menos quando o mês cheio rende menos que a referência
  const driversStart = start.drivers ?? biz.startDrivers ?? 0
  const perRide = driverNet(biz, d, fuel, priceMult)
  const reference = TRANSPORT.app.driverIncome * p.mods.driverIncome * TRANSPORT.app.qualityIncome[d.quality]
  const fullRatio = (perRide * rides) / reference
  const hours = driverHours(fullRatio)
  const driverCapacity = Math.floor(driversStart * rides * hours)
  const { staff, capacity: staffCap } = staffCapacity(ctx)
  const capacity = Math.min(driverCapacity, staffCap)
  const demand = Math.round(rawDemand)
  const served = Math.min(demand, capacity)
  const delivered = accepted('pedido') ? Math.floor(Math.min(numbers.lote, Math.max(0, capacity - served))) : 0
  const done = served + delivered

  // Quem ganhou pouco no mês sai; se falta motorista e o mês cheio rende bem, entram novos
  const income = driversStart > 0 ? (perRide * done) / driversStart : 0
  const flow = driverFlow(driversStart, income / reference, fullRatio, demand, rides)
  const costMult = QUALITY[d.quality].costMult * p.mods.cost * (green ? GREEN.costMult : 1)
  // Contrato do dilema: a empresa recebe o valor cheio e repassa a parte dos motoristas.
  const contract = Math.round(delivered * numbers.pedidoPrice)
  const pay = qualityPay(ctx)

  return {
    op: {
      subscription: false,
      subscribersStart: 0,
      churn: 0,
      retained: 0,
      returning: 0,
      staff,
      capacity,
      demand,
      costMult,
      available: Infinity,
      served,
      unserved: demand - served,
      delivered,
      leftover: 0,
      stockLeft: 0,
      goods: Math.round(done * biz.unitCost * costMult) + Math.round(contract * (1 - d.commission)),
      revenue: Math.round(served * d.price * priceMult * d.commission),
      extraRevenue: contract,
      appFee: 0,
      sectorCosts: pay,
      capex: 0,
    },
    finish: () => ({
      team: { drivers: flow.end },
      result: {
        transport: {
          fuelPrice: fuel,
          fuelLiters: Math.round(done * (biz.fuelPerUnit ?? 0)),
          fuelCost: 0,
          staffCapacity: staffCap,
          qualityPay: pay,
          drivers: {
            start: driversStart,
            left: flow.left,
            joined: flow.joined,
            end: flow.end,
            commission: d.commission,
            perRide: cents(perRide),
            income: Math.round(income),
            hours: cents(hours),
            capacity: driverCapacity,
          },
        },
      },
    }),
  }
}

/**
 * Modo Transporte e logística: o combustível muda todo mês; a frota se desgasta com o uso, quebra mais quando está
 * gasta e perde valor (a depreciação entra no resultado); a manutenção escolhida diminui o desgaste. No app de
 * corrida, os carros são dos motoristas parceiros, que trabalham menos e saem quando ganham pouco.
 */
export const TRANSPORT_RULES: SectorRules = {
  prepare(p, month) {
    // Locadora: combustível caro diminui a procura. App de corrida: aumenta (menos gente usa o próprio carro).
    const biz = BUSINESSES[p.decision.business]
    if (biz.fuelDemand) p.base *= (monthFuel(month).price / TRANSPORT.fuelRef) ** -biz.fuelDemand
  },

  market(month) {
    monthFuel(month)
  },

  settle(ctx) {
    const fuel = monthFuel(ctx.month).price
    return ctx.biz.ridesPerDriver ? appSettle(ctx, fuel) : fleetSettle(ctx, fuel)
  },
}
