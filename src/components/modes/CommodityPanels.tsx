import { BUSINESSES, COMMODITY } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money, money2 } from '../../lib/format'
import { Line, NumberField, Panel } from '../ui'

const percent = (fraction: number) => `${String(Math.round(fraction * 1000) / 10).replace('.', ',')}%`

/** Variação entre duas cotações: "▲ 3,2%". */
function change(from: number, to: number): string {
  const pct = from > 0 ? (to / from - 1) * 100 : 0
  const arrow = pct > 0.05 ? '▲' : pct < -0.05 ? '▼' : '■'
  return `${arrow} ${String(Math.abs(Math.round(pct * 10) / 10)).replace('.', ',')}%`
}

interface Props {
  round: number
  rounds: number
  /** O que a equipe digitou e a decisão já corrigida pelas regras. */
  draft: Decision
  decision: Decision
  preview: MonthPreview
  lastResult?: MonthResult
  update: (patch: Partial<Decision>) => void
}

/** Matéria-prima: cotação, produção e vendas no lugar de preço, qualidade, estoque e marketing. */
export function CommodityPanels({ round, rounds, draft, decision, preview, lastResult, update }: Props) {
  const c = preview.commodity
  if (!c) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.commodity
  const step = Math.max(1, Math.round(biz.baseDemand / 10))
  const tone = c.forecast > c.open ? 'up' : c.forecast < c.open ? 'down' : 'muted'

  return (
    <>
      <Panel title="Cotação" right={<span className="hint">por unidade ({biz.unitLabel})</span>}>
        <div className="quote-now">
          <div>
            <span className="field-label">Hoje</span>
            <strong className="mono">{money2(c.open)}</strong>
          </div>
          <div>
            <span className="field-label">Previsão para o mês {round + 1}</span>
            <strong className="mono">{money2(c.forecast)}</strong>
            <span className={`mono small-text ${tone}`}>{change(c.open, c.forecast)}</span>
          </div>
        </div>
        <p className="hint">
          Igual para todas as equipes. No fechamento, a cotação ainda muda com o total vendido: se as equipes venderem
          muito, cai até {percent(1 - COMMODITY.minSupplyFactor)}; se venderem pouco, sobe até{' '}
          {percent(COMMODITY.maxSupplyFactor - 1)}. A previsão pode errar.
          {last && ` No mês passado abriu em ${money2(last.open)} e fechou em ${money2(last.close)}.`}
        </p>
      </Panel>

      <Panel title="Produção e vendas">
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: ficou pronto {int(last.harvested)}
            {last.weatherLost > 0 ? ` (o clima levou ${int(last.weatherLost)})` : ''} · vendido {int(last.sold)} ·
            estoque {int(lastResult.stockLeft)}
          </p>
        )}
        <div className="fields">
          <NumberField
            label="Trabalhadores"
            step={1}
            value={draft.employees}
            onChange={(employees) => update({ employees })}
            hint={`Produzem até ${int(preview.capacity)} ${biz.unitLabel} por mês · máx. ${biz.maxEmployees} trabalhadores`}
          />
          <NumberField
            label="Começar a produzir"
            step={step}
            value={draft.produce}
            onChange={(produce) => update({ produce })}
            hint={`Até ${int(preview.capacity)} · fica pronto no mês ${c.readyRound}${
              c.readyRound > rounds ? ', depois do fim da partida (conta pelo custo no valuation)' : ''
            } · insumos ${money(preview.goods)}`}
          />
          <div className="stack-sm">
            <NumberField
              label="Vender neste mês"
              step={step}
              value={draft.sell}
              onChange={(sell) => update({ sell })}
              hint={`Para vender: ${int(c.sellable)} (estoque ${int(c.stock)} + pronto neste mês ${int(c.arriving)}${
                c.forwardDue > 0 ? ` − venda antecipada ${int(c.forwardDue)}` : ''
              }). O clima muda o que fica pronto. O que sobrar paga ${money2(c.storageCost)} por unidade ao mês e perde ${percent(
                biz.stockLoss,
              )}.`}
            />
            <button type="button" className="btn small ghost" onClick={() => update({ sell: c.sellable })}>
              Vender tudo ({int(c.sellable)})
            </button>
          </div>
          {round < rounds && (
            <NumberField
              label={`Venda antecipada (entregar no mês ${round + 1})`}
              step={step}
              value={draft.forward}
              onChange={(forward) => update({ forward })}
              hint={`Trava hoje ${money2(c.open)} por unidade. No mês ${round + 1} sai primeiro do que tiver; o que faltar paga multa de ${percent(
                COMMODITY.forwardPenalty,
              )} do preço travado e reputação ${COMMODITY.forwardFailReputation}. Entregar tudo dá reputação +${
                COMMODITY.forwardReputation
              }.`}
            />
          )}
        </div>
      </Panel>

      <Panel title="Produção a caminho">
        {c.pipeline.length > 0 ? (
          <dl>
            {c.pipeline.map((h, i) => (
              <Line
                key={`${h.ready}-${i}`}
                label={`Fica pronto no mês ${h.ready}${h.ready > rounds ? ' (depois do fim)' : ''}`}
                value={`${int(h.units)} ${biz.unitLabel}`}
              />
            ))}
          </dl>
        ) : (
          <p className="hint">Nada a caminho.</p>
        )}
        {c.forwardDue > 0 && (
          <p className="hint">
            Venda antecipada a entregar neste mês: {int(c.forwardDue)} a {money2(c.forwardPrice)} cada.
          </p>
        )}
      </Panel>
    </>
  )
}
