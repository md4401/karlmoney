import { BUSINESSES, LOCATIONS, QUALITY } from '../engine/config'
import { eventLabel } from '../engine/events'
import type { GameState } from '../engine/types'

const HEADER = [
  'Mês',
  'Evento',
  'Posição',
  'Pontos',
  'Equipe',
  'Negócio',
  'Local',
  'Enviou decisão',
  'Preço',
  'Qualidade',
  'Funcionários',
  'Estoque comprado',
  'Marketing',
  'Empréstimo recebido',
  'Investimento recebido',
  'Procuraram',
  'Atendidos',
  'Não atendidos',
  'Receita',
  'Impostos',
  'Aluguel/fixo',
  'Salários',
  'Mercadoria/custo variável',
  'Juros',
  'Troca de local',
  'Lucro',
  'Parcelas pagas',
  'Empréstimo emergencial',
  'Caixa',
  'Dívida',
  'Reputação',
  'Valuation',
  'Variação valuation (%)',
  'Participação da equipe (%)',
]

function cell(value: string | number): string {
  if (typeof value === 'number') return String(Math.round(value * 100) / 100).replace('.', ',')
  return /[;"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function buildCsv(state: GameState): string {
  const lines = [HEADER.join(';')]
  for (const record of state.history) {
    for (const row of record.ranking) {
      const r = record.results[row.teamId]
      if (!r) continue
      lines.push(
        [
          record.round,
          eventLabel(record.event),
          row.position,
          row.points,
          r.name,
          BUSINESSES[r.business].label,
          LOCATIONS[r.location].label,
          r.submitted ? 'sim' : 'não',
          r.decision.price,
          QUALITY[r.decision.quality].label,
          r.decision.employees,
          r.decision.stock,
          r.decision.marketing,
          r.loanReceived,
          r.investmentReceived,
          r.demand,
          r.served,
          r.unserved,
          r.revenue,
          r.taxes,
          r.rent,
          r.salaries,
          r.goods,
          r.interest,
          r.relocationFee,
          r.profit,
          r.amortization,
          r.emergencyLoan,
          r.cash,
          r.debt,
          r.reputation,
          r.valuation,
          r.valuationChangePct,
          r.teamShare * 100,
        ]
          .map(cell)
          .join(';'),
      )
    }
  }
  return '﻿' + lines.join('\r\n')
}

export function downloadCsv(state: GameState, code: string) {
  const blob = new Blob([buildCsv(state)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `karlmoney-${code}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
