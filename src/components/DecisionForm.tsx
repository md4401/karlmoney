import { useMemo, useState } from 'react'
import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  BUSINESS_IDS,
  LAST_FINANCING_ROUND,
  LOCATIONS,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  QUALITY_IDS,
  ROUNDS,
  TAX_RATE,
} from '../engine/config'
import { previewMonth } from '../engine/preview'
import { allowedLocations, defaultDecision, spaceCost } from '../engine/rules'
import type { Decision, EventChoice, MonthResult, TeamState } from '../engine/types'
import { int, money, money2, share, signedMoney } from '../lib/format'
import { Line, Notice, NumberField, Panel } from './ui'

function level(value: number, low: number, high: number): string {
  return value <= low ? 'baixa' : value <= high ? 'média' : 'alta'
}

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`

interface Props {
  round: number
  team: TeamState | null
  event: EventChoice | undefined
  initial: Decision
  lastResult?: MonthResult
  submitted: boolean
  onSubmit: (decision: Decision) => Promise<void>
}

export function DecisionForm({ round, team, event, initial, lastResult, submitted, onSubmit }: Props) {
  const [draft, setDraft] = useState<Decision>(initial)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const preview = useMemo(() => previewMonth(team, draft, round, event), [team, draft, round, event])
  const decision = preview.decision
  const biz = BUSINESSES[decision.business]

  function update(patch: Partial<Decision>) {
    setDraft((prev) => ({ ...prev, ...patch }))
    setFeedback(null)
  }

  async function submit() {
    setBusy(true)
    setFeedback(null)
    try {
      await onSubmit(decision)
      setDraft(decision)
      setFeedback({ kind: 'ok', text: `Decisão do mês ${round} enviada. Dá para alterar até o mês fechar.` })
    } catch (e) {
      setFeedback({ kind: 'error', text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      {!team && (
        <Panel title="Tipo de negócio">
          <div className="cards">
            {BUSINESS_IDS.map((id) => {
              const b = BUSINESSES[id]
              return (
                <button
                  type="button"
                  key={id}
                  className={`card-option ${decision.business === id ? 'active' : ''}`}
                  onClick={() => update(defaultDecision(id))}
                >
                  <strong>{b.label}</strong>
                  <span className="kv">
                    <span>Preço de referência</span>
                    <b>{money2(b.refPrice)}</b>
                    <span>Investimento inicial</span>
                    <b>{money(b.setupCost)}</b>
                    <span>Salário por funcionário</span>
                    <b>{money(b.salary)}</b>
                    <span>Atende por funcionário</span>
                    <b>{int(b.capacityPerEmployee)}</b>
                    <span>Máx. funcionários</span>
                    <b>{b.maxEmployees}</b>
                    <span>Estoque</span>
                    <b>{b.hasStock ? (b.stockLoss >= 0.5 ? 'perecível' : 'durável') : 'não tem'}</b>
                    <span>Onde</span>
                    <b>{b.online ? 'online' : 'ponto físico'}</b>
                  </span>
                </button>
              )
            })}
          </div>
        </Panel>
      )}

      <Panel
        title="Local"
        right={
          team && biz.relocationFee > 0 ? <span className="hint">Trocar custa {money(biz.relocationFee)}</span> : undefined
        }
      >
        <div className="cards">
          {allowedLocations(decision.business).map((id) => {
            const loc = LOCATIONS[id]
            return (
              <button
                type="button"
                key={id}
                className={`card-option ${decision.location === id ? 'active' : ''}`}
                onClick={() => update({ location: id })}
              >
                <strong>
                  {loc.label}
                  {team?.location === id && <span className="muted"> · atual</span>}
                </strong>
                <span className="kv">
                  <span>Movimento</span>
                  <b>{(loc.movement * (AFFINITY[decision.business][id] ?? 0)).toFixed(2).replace('.', ',')}</b>
                  <span>{biz.spaceLabel}</span>
                  <b>{money(spaceCost(biz, loc))}</b>
                  <span>Sensibilidade a preço</span>
                  <b>{level(loc.priceSensitivity, 0.8, 1.4)}</b>
                  <span>Exigência de qualidade</span>
                  <b>{level(loc.qualitySensitivity, 0.8, 1)}</b>
                  <span>Fidelidade</span>
                  <b>{level(loc.loyalty, 0.7, 1)}</b>
                </span>
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel title="Operação do mês">
        {lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: procuraram {int(lastResult.demand)} · atendidos {int(lastResult.served)} · não
            atendidos {int(lastResult.unserved)}
          </p>
        )}
        <div className="fields">
          <NumberField
            label="Preço de venda"
            prefix="R$"
            step={0.5}
            value={draft.price}
            onChange={(price) => update({ price })}
            hint={`Referência ${money2(biz.refPrice)} · de ${money2(biz.refPrice * PRICE_RATIO_MIN)} a ${money2(
              biz.refPrice * PRICE_RATIO_MAX,
            )}`}
          />
          <div className="field">
            <span className="field-label">Qualidade</span>
            <div className="segmented">
              {QUALITY_IDS.map((q) => (
                <button
                  type="button"
                  key={q}
                  className={decision.quality === q ? 'active' : ''}
                  onClick={() => update({ quality: q })}
                >
                  {QUALITY[q].label}
                </button>
              ))}
            </div>
            <span className="hint">
              Custo ×{String(QUALITY[decision.quality].costMult).replace('.', ',')} · capacidade de atendimento ×
              {String(QUALITY[decision.quality].capacityMult).replace('.', ',')}
            </span>
          </div>
          <NumberField
            label="Funcionários"
            step={1}
            value={draft.employees}
            onChange={(employees) => update({ employees })}
            hint={`Capacidade: ${int(preview.capacity)} ${biz.unitLabel} · máx. ${biz.maxEmployees} funcionários`}
          />
          {biz.hasStock && (
            <NumberField
              label="Comprar estoque (unidades)"
              step={50}
              value={draft.stock}
              onChange={(stock) => update({ stock })}
              hint={`Sobrou: ${int(team?.stockUnits ?? 0)} · disponível: ${int(preview.stockAvailable)} · ${money2(
                biz.unitCost * QUALITY[decision.quality].costMult,
              )} cada`}
            />
          )}
          <NumberField
            label="Marketing"
            prefix="R$"
            step={500}
            value={draft.marketing}
            onChange={(marketing) => update({ marketing })}
          />
        </div>
      </Panel>

      {round <= LAST_FINANCING_ROUND && (
        <Panel title="Financiamento (opcional)">
          <div className="fields">
            <NumberField
              label="Empréstimo bancário"
              prefix="R$"
              step={1000}
              value={draft.loan}
              onChange={(loan) => update({ loan })}
              hint={`Máx. ${money(preview.maxLoan)} · juros ${percent(BANK_RATE)} ao mês · parcelas até o mês ${ROUNDS}`}
            />
            <NumberField
              label="Investidor"
              prefix="R$"
              step={1000}
              value={draft.investment}
              onChange={(investment) => update({ investment })}
              hint={`Máx. ${money(preview.maxInvestment)} · investidor fica com ${share(preview.stakeAdded)} da empresa${
                team && team.investorStake > 0 ? ` (já tem ${share(team.investorStake)})` : ''
              }`}
            />
          </div>
        </Panel>
      )}

      <Panel title="Previsão de gastos do mês" className="preview">
        <dl>
          {preview.setupCost > 0 && <Line label="Investimento inicial" value={money(-preview.setupCost)} />}
          <Line label={biz.spaceLabel} value={money(-preview.rent)} />
          <Line label="Salários" value={money(-preview.salaries)} />
          {biz.hasStock ? (
            <Line label="Compra de estoque" value={money(-preview.goods)} />
          ) : (
            <Line label="Custo por cliente atendido" value={money2(preview.variableCostPerUnit)} />
          )}
          <Line label="Marketing" value={money(-preview.marketing)} />
          {preview.interest + preview.amortization > 0 && (
            <Line label="Parcelas e juros" value={money(-(preview.interest + preview.amortization))} />
          )}
          {preview.relocationFee > 0 && <Line label="Troca de local" value={money(-preview.relocationFee)} />}
          <Line total label="Total de gastos" value={money(-preview.totalSpend)} />
          <Line label="Caixa atual" value={money(preview.cashNow)} />
          {preview.inflow > 0 && <Line label="Financiamento" value={signedMoney(preview.inflow)} tone="up" />}
          <Line
            total
            label="Caixa antes das vendas"
            value={money(preview.cashAfterSpend)}
            tone={preview.cashAfterSpend < 0 ? 'down' : undefined}
          />
        </dl>
        <p className="hint">
          Sobre a receita: impostos de {percent(TAX_RATE)}
          {biz.hasStock ? '' : ' + custo por cliente atendido'}.
        </p>
        {preview.cashAfterSpend < 0 && (
          <p className="hint warn">Caixa negativo no fim do mês vira empréstimo emergencial com juros de 8% ao mês.</p>
        )}
      </Panel>

      <div className="sticky-submit">
        {feedback && <Notice kind={feedback.kind}>{feedback.text}</Notice>}
        <button type="button" className="btn primary block" disabled={busy} onClick={submit}>
          {busy ? 'Enviando…' : submitted ? `Atualizar decisão do mês ${round}` : `Enviar decisão do mês ${round}`}
        </button>
      </div>
    </div>
  )
}
