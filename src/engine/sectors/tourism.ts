import { calendarMonth } from '../calendar'
import { BUSINESSES, QUALITY, TOURISM, type BusinessConfig } from '../config'
import { GREEN, PROMO, RAISE } from '../dilemmas'
import type { SectorRules } from '../sector'
import type { CancelPolicy, Decision, GameSettings, TeamState } from '../types'
import { seasonIndex } from './retail'

/** Parte das reservas que cancela: a política flexível atrai mais reservas, mas cancelam mais. */
export function bookingCancelRate(biz: BusinessConfig, policy: CancelPolicy): number {
  return Math.min(0.9, (biz.cancelRate ?? 0) * TOURISM.policy[policy].cancelMult)
}

/** Reservas que a empresa aceita para o mês seguinte: até a capacidade deste mês com o overbooking. */
export function acceptedBookings(requests: number, capacity: number, overbooking: number): number {
  return Math.max(0, Math.min(requests, Math.floor(capacity * (1 + overbooking))))
}

/** O que a equipe vê no formulário: calendário, reservas para este mês e o limite de reservas para o próximo. */
export interface TourismPreview {
  month: number
  season: number
  nextMonth: number
  nextSeason: number
  /** Reservas feitas no mês passado para este mês e quantas devem cancelar e chegar. */
  booked: number
  expectedCancel: number
  expectedArrivals: number
  bookingPrice: number
  /** Sinal já recebido dessas reservas e a política com que foram feitas. */
  deposits: number
  policy: CancelPolicy
  /** Capacidade deste mês e o limite de reservas para o mês seguinte com o overbooking. */
  capacity: number
  bookingLimit: number
}

export function tourismPreview(
  team: TeamState | null,
  decision: Decision,
  round: number,
  settings: Pick<GameSettings, 'startMonth'>,
  capacity: number,
): TourismPreview {
  const biz = BUSINESSES[decision.business]
  const booked = team?.bookings ?? 0
  const policy = team?.bookingPolicy ?? decision.cancelPolicy
  const expectedCancel = Math.round(booked * bookingCancelRate(biz, policy))
  const month = calendarMonth(settings, round)
  const nextMonth = calendarMonth(settings, round + 1)
  return {
    month,
    season: seasonIndex(biz, month),
    nextMonth,
    nextSeason: seasonIndex(biz, nextMonth),
    booked,
    expectedCancel,
    expectedArrivals: booked - expectedCancel,
    bookingPrice: team?.bookingPrice ?? decision.price,
    deposits: Math.round(team?.bookingDeposits ?? 0),
    policy,
    capacity,
    bookingLimit: Math.floor(capacity * (1 + decision.overbooking)),
  }
}

/**
 * Modo Turismo e lazer: a procura segue a temporada de cada negócio. Parte dos clientes reserva com um mês de
 * antecedência e paga um sinal; quem reservou e não cancelou chega primeiro. A política flexível atrai mais reservas e
 * devolve o sinal de quem cancela; na rígida, o sinal fica com a empresa. Com overbooking, quem chegar sem vaga recebe o
 * sinal de volta e uma compensação.
 */
export const TOURISM_RULES: SectorRules = {
  prepare(p, month) {
    const biz = BUSINESSES[p.decision.business]
    p.base *= seasonIndex(biz, calendarMonth(month.state.settings, month.round))
  },

  settle(ctx) {
    const { p, month, d, biz, start, strike, numbers, rawDemand, accepted } = ctx
    const { settings } = month.state
    const calendar = calendarMonth(settings, month.round)
    const season = seasonIndex(biz, calendar)
    const nextSeason = seasonIndex(biz, calendarMonth(settings, month.round + 1))
    const deposit = TOURISM.deposit

    // Reservas feitas no mês passado: parte cancela; quem chega tem vaga primeiro
    const booked = start.bookings ?? 0
    const bookingPrice = start.bookingPrice ?? d.price
    const policy = start.bookingPolicy ?? d.cancelPolicy
    const cancelled = Math.round(booked * bookingCancelRate(biz, policy))
    const arrived = booked - cancelled

    const staff = p.luck.sick ? d.employees - 1 : d.employees
    const capacity = Math.floor(
      staff *
        biz.capacityPerEmployee *
        QUALITY[d.quality].capacityMult *
        (accepted('aumento') ? RAISE.capacityMult : 1) *
        (strike ? RAISE.strikeCapacity : 1),
    )
    const servedBooked = Math.min(arrived, capacity)
    const overbooked = arrived - servedBooked
    // Na flexível, cancelamento em cima da hora deixa parte da vaga parada: não dá para vender de novo no mês.
    const heldByCancellations =
      policy === 'flexivel' ? Math.min(capacity - servedBooked, Math.round(cancelled * TOURISM.lateCancelHold)) : 0

    // Clientes sem reserva: a parte da procura que não reserva (no mês 1 ninguém reservou), com a vaga que sobrar
    const bookingShare = start.bookings === undefined ? 0 : (biz.bookingShare ?? 0)
    const walkIns = Math.round(rawDemand * (1 - bookingShare))
    const servedWalkIns = Math.min(walkIns, capacity - servedBooked - heldByCancellations)
    const served = servedBooked + servedWalkIns
    const delivered = accepted('pedido')
      ? Math.floor(Math.min(numbers.lote, Math.max(0, capacity - served - heldByCancellations)))
      : 0

    // Sinal: na flexível volta para quem cancela; na rígida fica como receita. Quem ficou sem vaga recebe o sinal de
    // volta e uma compensação.
    const flexible = policy === 'flexivel'
    const refunds = Math.round(((flexible ? cancelled : 0) + overbooked) * bookingPrice * deposit)
    const keptDeposits = flexible ? 0 : Math.round(cancelled * bookingPrice * deposit)
    const compensation = Math.round(overbooked * bookingPrice * TOURISM.compensation)
    const depositsUsed = Math.round(servedBooked * bookingPrice * deposit)

    // Reservas para o mês seguinte: a parte da procura que reserva, pela temporada do próximo mês e pela política;
    // no último mês não há reservas.
    const requests =
      season > 0
        ? Math.round(rawDemand * (nextSeason / season) * (biz.bookingShare ?? 0) * TOURISM.policy[d.cancelPolicy].bookingMult)
        : 0
    const newBookings = month.round >= settings.rounds ? 0 : acceptedBookings(requests, capacity, d.overbooking)
    const newDeposits = Math.round(newBookings * d.price * deposit)

    // Custo por cliente pela qualidade: onde o custo é quase todo repassado (agência), a qualidade muda menos o custo.
    const qualityCost = 1 + (QUALITY[d.quality].costMult - 1) * (biz.qualityCostSpread ?? 1)
    const costMult = qualityCost * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
    // Salários pela qualidade: equipe premium ganha mais, na econômica menos.
    const qualityPay = Math.round(
      d.employees * biz.salary * p.mods.salary * month.pace.cost * (TOURISM.qualitySalary[d.quality] - 1),
    )
    const priceMult = accepted('promocao') ? PROMO.priceMult : 1

    return {
      op: {
        subscription: false,
        subscribersStart: 0,
        churn: 0,
        retained: arrived,
        returning: arrived,
        staff,
        capacity,
        demand: arrived + walkIns,
        costMult,
        available: Infinity,
        served,
        unserved: walkIns - servedWalkIns + overbooked,
        delivered,
        leftover: 0,
        stockLeft: 0,
        goods: Math.round((served + delivered) * biz.unitCost * costMult),
        revenue: Math.round((servedBooked * bookingPrice + servedWalkIns * d.price) * priceMult),
        extraRevenue: Math.round(delivered * numbers.pedidoPrice) + keptDeposits,
        appFee: 0,
        sectorCosts: compensation + qualityPay,
        // Caixa: o sinal de quem chegou e de quem cancelou na rígida já tinha entrado; devoluções saem; o sinal das
        // novas reservas entra agora.
        capex: depositsUsed + keptDeposits + refunds - newDeposits,
      },
      finish: () => ({
        reputation:
          arrived > 0
            ? -Math.min(TOURISM.maxOverbookReputation, Math.round(overbooked / arrived / TOURISM.overbookReputationPer))
            : 0,
        // O sinal das reservas do mês seguinte é uma dívida com os clientes até eles chegarem.
        assets: -newDeposits,
        team: {
          bookings: newBookings,
          bookingDeposits: newDeposits,
          bookingPrice: d.price,
          bookingPolicy: d.cancelPolicy,
        },
        result: {
          tourism: {
            month: calendar,
            season,
            booked,
            cancelled,
            arrived,
            servedBooked,
            overbooked,
            refunds,
            keptDeposits,
            compensation,
            heldByCancellations,
            walkIns,
            servedWalkIns,
            requests,
            newBookings,
            newDeposits,
            policy: d.cancelPolicy,
            overbooking: d.overbooking,
          },
        },
      }),
    }
  },
}
