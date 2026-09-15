import { MONTH_NAMES } from '../../engine/calendar'
import { BUSINESSES, TOURISM, TOURISM_DATES } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import { bookingCancelRate } from '../../engine/sectors/tourism'
import type { CancelPolicy, Decision, MonthResult } from '../../engine/types'
import { int, money } from '../../lib/format'
import { NumberField, Panel, Segmented } from '../ui'

const decimal = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')
const times = (value: number) => `×${decimal(value)}`
const percent = (fraction: number) => `${decimal(fraction * 100)}%`
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

interface Props {
  /** O que a equipe digitou e a decisão já corrigida pelas regras. */
  draft: Decision
  decision: Decision
  preview: MonthPreview
  lastResult?: MonthResult
  update: (patch: Partial<Decision>) => void
}

/** Turismo e lazer: temporada, reservas para este mês e as regras das reservas para o próximo. */
export function TourismPanels({ draft, decision, preview, lastResult, update }: Props) {
  const t = preview.tourism
  if (!t) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.tourism
  const month = MONTH_NAMES[t.month - 1]
  const policy = TOURISM.policy[decision.cancelPolicy]

  return (
    <>
      <Panel
        title="Temporada e reservas"
        right={
          <span className="hint">
            {month}: procura {times(t.season)}
          </span>
        }
      >
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: com reserva chegaram {int(last.arrived)} de {int(last.booked)} (cancelaram{' '}
            {int(last.cancelled)}
            {last.overbooked > 0 ? `, ${int(last.overbooked)} sem vaga` : ''}) · sem reserva atendidos{' '}
            {int(last.servedWalkIns)} de {int(last.walkIns)}
          </p>
        )}
        <p className="small-text">
          <strong>{capitalize(month)}</strong>: {TOURISM_DATES[t.month]}. A procura de {biz.label.toLowerCase()} fica{' '}
          {times(t.season)} do normal. Em {MONTH_NAMES[t.nextMonth - 1]}: {times(t.nextSeason)}.
        </p>
        <p className="hint">
          {t.booked > 0
            ? `Reservas para este mês: ${int(t.booked)} a ${money(t.bookingPrice)} (sinal já recebido: ${money(
                t.deposits,
              )}). Cerca de ${int(t.expectedCancel)} devem cancelar; quem chega tem vaga primeiro. Capacidade: ${int(
                t.capacity,
              )} ${biz.unitLabel}.`
            : `Não há reservas para este mês. Capacidade: ${int(t.capacity)} ${biz.unitLabel}.`}
        </p>
      </Panel>

      <Panel title="Reservas para o próximo mês">
        <div className="fields">
          <Segmented<CancelPolicy>
            label="Política de cancelamento"
            value={draft.cancelPolicy}
            options={[
              ['flexivel', 'Flexível'],
              ['rigida', 'Rígida'],
            ]}
            onChange={(cancelPolicy) => update({ cancelPolicy })}
            hint={`${
              decision.cancelPolicy === 'flexivel'
                ? `Flexível: reservas ${percent(policy.bookingMult - 1)} a mais; o sinal volta para quem cancela, e ${percent(
                    TOURISM.lateCancelHold,
                  )} das vagas canceladas em cima da hora ficam paradas`
                : `Rígida: reservas ${percent(1 - policy.bookingMult)} a menos; o sinal de quem cancela fica com a empresa`
            } · cancelam ${percent(bookingCancelRate(biz, decision.cancelPolicy))}.`}
          />
          <NumberField
            label="Overbooking (%)"
            step={5}
            value={Math.round(draft.overbooking * 100)}
            onChange={(value) => update({ overbooking: value / 100 })}
            hint={`De 0 a ${percent(TOURISM.maxOverbooking)}. Aceita até ${int(t.bookingLimit)} reservas (capacidade ${int(
              t.capacity,
            )}). Quem chegar sem vaga recebe o sinal de volta e ${percent(TOURISM.compensation)} do preço de compensação.`}
          />
        </div>
        <p className="hint">
          Sinal de {percent(TOURISM.deposit)} do preço entra no caixa na reserva e só vira receita quando o cliente
          chega. No último mês não há reservas.
        </p>
      </Panel>
    </>
  )
}
