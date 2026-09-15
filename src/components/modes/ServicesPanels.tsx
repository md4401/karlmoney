import { BUSINESSES, SERVICES } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money } from '../../lib/format'
import { Panel, Segmented } from '../ui'

const percent = (fraction: number) => `${String(Math.round(fraction * 1000) / 10).replace('.', ',')}%`

interface Props {
  decision: Decision
  preview: MonthPreview
  lastResult?: MonthResult
  update: (patch: Partial<Decision>) => void
}

/** Serviços: mensalistas, carga da equipe e o pedido de aumento. */
export function ServicesPanels({ decision, preview, lastResult, update }: Props) {
  const s = preview.services
  if (!s) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.services

  return (
    <>
      <Panel title="Clientes e equipe" right={<span className="hint">{int(s.members)} mensalistas</span>}>
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: atendeu {int(lastResult.served)} de {int(lastResult.demand)} · mensalistas{' '}
            {int(last.members)} (cancelaram {int(last.cancelled)}, novos {int(last.newMembers)}) · carga{' '}
            {percent(last.load)}
          </p>
        )}
        <p className="hint">
          {s.members > 0
            ? `O mês começa com ${int(s.members)} mensalistas, e cerca de ${percent(s.churn)} devem cancelar (≈ ${int(
                s.expectedCancel,
              )}). Eles voltam sem disputar a concorrência e são atendidos primeiro.`
            : 'Ainda não há mensalistas.'}{' '}
          {`${percent(biz.memberShare ?? 0)} dos clientes novos atendidos viram mensalistas. Capacidade: ${int(
            s.capacity,
          )} ${biz.unitLabel}.`}
        </p>
        <p className="hint">
          {`Com ${percent(SERVICES.raiseLoad)} da capacidade ocupada ou mais, a equipe pede aumento no mês seguinte.`}
          {s.salaryMult > 1 ? ` Os salários já têm ${percent(s.salaryMult - 1)} de aumento.` : ''}
        </p>
      </Panel>

      {s.requested && (
        <Panel title="A equipe pediu aumento">
          <Segmented<'accept' | 'decline'>
            label={`Salário de ${money(s.raisedSalary)} por funcionário a partir deste mês`}
            value={decision.raise}
            options={[
              ['accept', 'Aceitar'],
              ['decline', 'Recusar'],
            ]}
            onChange={(raise) => update({ raise })}
            hint={
              decision.raise === 'accept'
                ? `Aceitar: salários +${percent(SERVICES.raiseSalary)} de vez e reputação +${SERVICES.raiseReputation}.`
                : `Recusar: ${int(s.quitters)} funcionários saem neste mês (recebem o mês) e levam cerca de ${int(
                    s.membersLeaving,
                  )} mensalistas; reputação ${SERVICES.quitReputation}.`
            }
          />
        </Panel>
      )}
    </>
  )
}
