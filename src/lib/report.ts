import { BOT_LEVELS } from '../engine/bots'
import { BUSINESSES, CRIME, LOCATIONS, QUALITY } from '../engine/config'
import { EVENTS, eventLabel } from '../engine/events'
import { modeConfig } from '../engine/modes'
import type { GameState } from '../engine/types'
import { assignTickers, historyTeams, sharePrice } from './market'

const HEADER = [
  'Mês',
  'Evento que começou',
  'Eventos ativos',
  'Posição',
  'Pontos',
  'Equipe',
  'Bot',
  'Ação',
  'Negócio',
  'Local',
  'Enviou decisão',
  'Preço',
  'Qualidade',
  'Funcionários',
  'Estoque comprado',
  'Marketing',
  'Seguro contratado',
  'Empréstimo recebido',
  'Investimento recebido',
  'Procuraram',
  'Atendidos',
  'Não atendidos',
  'Receita',
  'Receita extra',
  'Impostos',
  'Aluguel/fixo',
  'Salários',
  'Mercadoria/custo variável',
  'Juros',
  'Troca de local',
  'Seguro',
  'Imprevistos e dilema',
  'Lucro',
  'Parcelas pagas',
  'Empréstimo emergencial',
  'Caixa',
  'Dívida',
  'Reputação',
  'Valuation',
  'Cotação (R$)',
  'Variação valuation (%)',
  'Participação da equipe (%)',
  'Dilema',
  'Resposta ao dilema',
  'Resultado do dilema',
  'Imprevistos',
  'Modo',
  'Apps de entrega',
  'Pedidos pelos apps',
  'Taxa dos apps',
  'Comida que estragou',
  'Custo da comida que estragou',
  'Produto (pessoas-mês)',
  'Assinantes',
  'Cancelaram',
  'Novos assinantes',
  'Dinheiro sujo',
  'Lavado',
  'Taxa da lavagem',
  'Fachada',
  'Atenção da polícia',
  'Batida',
  'Apreendido',
  'Propina',
  'Propina denunciada',
  'Seguranças',
  'Ataque (vitórias/derrotas)',
  'Clientes novos',
  'Clientes que voltaram',
  'Anúncio por cliente novo',
  'Preço dos anúncios',
  'Taxa da plataforma',
  'Receita de anúncios',
  'Começou a produzir',
  'Ficou pronto',
  'Levado pelo clima',
  'Vendido',
  'Venda antecipada entregue',
  'Cotação na abertura',
  'Cotação no fechamento',
  'Armazenagem',
  'Frete',
  'Multa da venda antecipada',
  'Insumos pagos',
]

function cell(value: string | number): string {
  if (typeof value === 'number') return String(Math.round(value * 100) / 100).replace('.', ',')
  return /[;"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function buildCsv(state: GameState): string {
  const lines = [HEADER.join(';')]
  const mode = modeConfig(state.settings?.mode).label
  const tickers = assignTickers([...historyTeams(state.history), ...Object.values(state.teams)])
  for (const record of state.history) {
    for (const row of record.ranking) {
      const r = record.results[row.teamId]
      if (!r) continue
      lines.push(
        [
          record.round,
          eventLabel(record.event),
          (r.activeEvents ?? []).map((id) => EVENTS[id]?.label ?? id).join(', '),
          row.position,
          row.points,
          r.name,
          state.bots?.[row.teamId] ? BOT_LEVELS[state.bots[row.teamId].level].label : '',
          tickers[row.teamId] ?? '',
          BUSINESSES[r.business].label,
          LOCATIONS[r.location].label,
          r.submitted ? 'sim' : 'não',
          r.decision.price,
          QUALITY[r.decision.quality].label,
          r.decision.employees,
          r.decision.stock,
          r.decision.marketing,
          r.decision.insurance ? 'sim' : 'não',
          r.loanReceived,
          r.investmentReceived,
          r.demand,
          r.served,
          r.unserved,
          r.revenue,
          r.extraRevenue ?? 0,
          r.taxes,
          r.rent,
          r.salaries,
          r.goods,
          r.interest,
          r.relocationFee,
          r.insuranceCost ?? 0,
          r.eventCosts ?? 0,
          r.profit,
          r.amortization,
          r.emergencyLoan,
          r.cash,
          r.debt,
          r.reputation,
          r.valuation,
          sharePrice(r.valuation),
          r.valuationChangePct,
          r.teamShare * 100,
          r.dilemma?.label ?? '',
          r.dilemma ? (r.dilemma.accepted ? 'aceitou' : 'recusou') : '',
          r.dilemma?.detail ?? '',
          (r.luck ?? []).map((l) => `${l.label}: ${l.detail}`).join(' | '),
          mode,
          r.food ? (r.decision.apps ? 'sim' : 'não') : '',
          r.food?.appOrders ?? '',
          r.food?.appFee ?? '',
          r.food?.wasted ?? '',
          r.food?.wasteCost ?? '',
          r.tech?.devEffort ? `${r.tech.devProgress}/${r.tech.devEffort}` : '',
          r.tech?.subscribers ?? '',
          r.tech?.cancelled ?? '',
          r.tech?.newSubscribers ?? '',
          r.crime?.dirty ?? '',
          r.crime?.laundered ?? '',
          r.crime?.launderFee ?? '',
          r.crime ? CRIME.fronts[r.crime.front].label : '',
          r.crime?.heat ?? '',
          r.crime ? (r.crime.raid ? 'sim' : 'não') : '',
          r.crime?.confiscated ?? '',
          r.crime?.bribe ?? '',
          r.crime ? (r.crime.bribeReported ? 'sim' : 'não') : '',
          r.crime?.security ?? '',
          r.crime?.attack && !r.crime.attack.noRivals ? `${r.crime.attack.wins}/${r.crime.attack.losses}` : '',
          r.online?.newCustomers ?? '',
          r.online?.returning ?? '',
          r.online?.costPerCustomer ?? '',
          r.online ? Math.round(r.online.adIndex * 100) / 100 : '',
          r.online?.platformFee ?? '',
          r.online?.adRevenue ?? '',
          r.commodity?.produced ?? '',
          r.commodity?.harvested ?? '',
          r.commodity?.weatherLost ?? '',
          r.commodity?.sold ?? '',
          r.commodity ? `${r.commodity.forwardDelivered}/${r.commodity.forwardDue}` : '',
          r.commodity?.open ?? '',
          r.commodity?.close ?? '',
          r.commodity?.storage ?? '',
          r.commodity?.freight ?? '',
          r.commodity?.forwardPenalty ?? '',
          r.commodity?.inputs ?? '',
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
