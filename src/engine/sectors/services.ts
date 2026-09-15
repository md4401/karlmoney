import { BUSINESSES, QUALITY, SERVICES, type BusinessConfig } from '../config'
import { GREEN, PROMO } from '../dilemmas'
import type { Modifiers } from '../events'
import { clamp } from '../rules'
import type { SectorRules } from '../sector'
import type { Decision, Quality, TeamState } from '../types'

/** Parte dos mensalistas que cancela no mês: preço alto, qualidade econômica e reputação baixa cancelam mais. */
export function memberChurn(biz: BusinessConfig, quality: Quality, priceRatio: number, reputation: number): number {
  if (!biz.churn) return 0
  const price = clamp(priceRatio, 0.6, 2)
  const loyalty = 1.5 - reputation / 100
  return clamp(biz.churn * SERVICES.qualityChurn[quality] * price * loyalty, SERVICES.minChurn, SERVICES.maxChurn)
}

/** A equipe pediu aumento para este mês (quem ficou sobrecarregado no mês anterior). */
export function raiseRequested(team: Pick<TeamState, 'raiseRound'> | null, round: number): boolean {
  return team?.raiseRound === round
}

/** Diferença dos salários pelos aumentos dados e pela qualidade (negativa na econômica). */
export function raiseExtra(biz: BusinessConfig, employees: number, payMult: number, mods: Pick<Modifiers, 'salary'>, paceCost: number): number {
  return Math.round(employees * biz.salary * mods.salary * paceCost * (payMult - 1))
}

/** O que a equipe vê no formulário: mensalistas, cancelamento esperado e o pedido de aumento. */
export interface ServicesPreview {
  members: number
  churn: number
  expectedCancel: number
  requested: boolean
  salaryMult: number
  /** Salário por funcionário se aceitar o aumento pedido neste mês. */
  raisedSalary: number
  /** Se recusar: funcionários que saem e mensalistas que vão com eles. */
  quitters: number
  membersLeaving: number
  /** Capacidade para atender: todos os funcionários ou só os que ficam. */
  capacity: number
}

export function servicesPreview(
  team: TeamState | null,
  decision: Decision,
  round: number,
  priceRatio: number,
  mods: Pick<Modifiers, 'salary'>,
): ServicesPreview {
  const biz = BUSINESSES[decision.business]
  const members = team?.members ?? 0
  const churn = memberChurn(biz, decision.quality, priceRatio, team?.reputation ?? 50)
  const requested = raiseRequested(team, round)
  const salaryMult = team?.salaryMult ?? 1
  const declined = requested && decision.raise === 'decline'
  const quitters = requested ? Math.round(decision.employees * SERVICES.quitShare) : 0
  const retained = Math.round(members * (1 - churn))
  const staff = decision.employees - (declined ? quitters : 0)
  return {
    members,
    churn,
    expectedCancel: members - retained,
    requested,
    salaryMult,
    raisedSalary: Math.round(
      biz.salary * mods.salary * salaryMult * SERVICES.qualitySalary[decision.quality] * (1 + SERVICES.raiseSalary),
    ),
    quitters,
    membersLeaving: requested ? Math.round(retained * SERVICES.quitMembers) : 0,
    capacity: Math.floor(Math.max(0, staff) * biz.capacityPerEmployee * QUALITY[decision.quality].capacityMult),
  }
}

/**
 * Modo Serviços: não há estoque, o produto é o tempo dos funcionários. Parte dos clientes novos vira mensalista e volta
 * todo mês (menos os que cancelam), com prioridade no atendimento. Quem fica sobrecarregado pede aumento no mês
 * seguinte: aceitar aumenta os salários de vez; recusar faz parte da equipe sair levando mensalistas.
 */
export const SERVICES_RULES: SectorRules = {
  prepare(p) {
    // Mercado: quanto mais mensalistas a empresa já tem, menos clientes novos sobram para ela na cidade.
    const biz = BUSINESSES[p.decision.business]
    if (biz.marketSize) p.base *= Math.max(SERVICES.minNewShare, 1 - (p.prev?.members ?? 0) / biz.marketSize)
  },

  settle(ctx) {
    const { p, month, d, biz, start, numbers, rawDemand, accepted } = ctx
    const { round, pace } = month

    // Pedido de aumento: aceitar sobe os salários de vez; recusar faz parte da equipe sair e levar mensalistas
    const requested = raiseRequested(start, round)
    const declined = requested && d.raise === 'decline'
    const salaryMult = (start.salaryMult ?? 1) * (requested && !declined ? 1 + SERVICES.raiseSalary : 1)
    const quitters = declined ? Math.round(d.employees * SERVICES.quitShare) : 0

    // Mensalistas: voltam sem disputar a concorrência, menos os que cancelam
    const membersStart = start.members ?? 0
    const churn = memberChurn(biz, d.quality, p.priceRatio, start.reputation)
    const kept = Math.round(membersStart * (1 - churn))
    const membersLeaving = declined ? Math.round(kept * SERVICES.quitMembers) : 0
    const retained = kept - membersLeaving

    // Atendimento: os mensalistas primeiro; o que sobrar de capacidade atende os clientes novos
    const staff = Math.max(0, d.employees - quitters - (p.luck.sick ? 1 : 0))
    const capacity = Math.floor(staff * biz.capacityPerEmployee * QUALITY[d.quality].capacityMult)
    const newClients = Math.round(rawDemand)
    const demand = retained + newClients
    const servedMembers = Math.min(retained, capacity)
    const servedNew = Math.min(newClients, capacity - servedMembers)
    const served = servedMembers + servedNew
    const newMembers = Math.round(servedNew * (biz.memberShare ?? 0))
    const members = servedMembers + newMembers
    const delivered = accepted('pedido') ? Math.floor(Math.min(numbers.lote, Math.max(0, capacity - served))) : 0

    const costMult = QUALITY[d.quality].costMult * p.mods.cost * (accepted('sustentavel') ? GREEN.costMult : 1)
    const goods = Math.round((served + delivered) * biz.unitCost * costMult)
    const revenue = Math.round(served * d.price * (accepted('promocao') ? PROMO.priceMult : 1))
    // Salários com os aumentos e a qualidade (profissionais premium ganham mais); quem saiu recebe o mês (aviso prévio).
    const extraSalaries = raiseExtra(biz, d.employees, salaryMult * SERVICES.qualitySalary[d.quality], p.mods, pace.cost)
    const load = capacity > 0 ? (served + delivered) / capacity : 0
    // Sobrecarga pede aumento no mês seguinte, com um intervalo mínimo entre pedidos e até três aumentos aceitos.
    const nextRequest =
      load >= SERVICES.raiseLoad &&
      round - (start.lastRaiseRound ?? -Infinity) >= SERVICES.raiseCooldown &&
      salaryMult < SERVICES.maxSalaryMult

    return {
      op: {
        subscription: false,
        subscribersStart: 0,
        churn,
        retained,
        returning: retained,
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
        goods,
        revenue,
        extraRevenue: Math.round(delivered * numbers.pedidoPrice),
        appFee: 0,
        sectorCosts: extraSalaries,
        capex: 0,
      },
      finish: () => ({
        reputation: requested ? (declined ? SERVICES.quitReputation : SERVICES.raiseReputation) : 0,
        team: {
          members,
          salaryMult,
          raiseRound: nextRequest ? round + 1 : undefined,
          lastRaiseRound: nextRequest ? round + 1 : start.lastRaiseRound,
        },
        result: {
          services: {
            membersStart,
            churn,
            cancelled: membersStart - kept,
            membersLeaving,
            servedMembers,
            newClients,
            servedNew,
            newMembers,
            members,
            load: Math.round(load * 100) / 100,
            raiseRequested: requested,
            raiseAccepted: requested && !declined,
            quitters,
            salaryMult: Math.round(salaryMult * 1000) / 1000,
            extraSalaries,
            nextRaiseRequest: nextRequest,
          },
        },
      }),
    }
  },
}
