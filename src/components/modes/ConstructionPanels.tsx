import { BUSINESSES, CONSTRUCTION } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money } from '../../lib/format'
import { NumberField, Panel } from '../ui'

/** 0.012 → "1,2%". */
const percent = (fraction: number) => `${String(Math.round(fraction * 1000) / 10).replace('.', ',')}%`
const times = (value: number) => `×${String(Math.round(value * 100) / 100).replace('.', ',')}`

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

/** Construção e imóveis: juros e financiamento, obras e casas prontas, imóveis e inquilinos ou carteira de contratos. */
export function ConstructionPanels({ round, rounds, draft, decision, preview, lastResult, update }: Props) {
  const c = preview.construction
  if (!c) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.construction
  const b = c.builder
  const r = c.rental
  const k = c.broker
  const debt = b?.debt ?? r?.debt ?? 0

  return (
    <>
      <Panel title="Juros e financiamento" right={<span className="hint">{percent(c.rate)} ao mês</span>}>
        {(b || r) && (
          <NumberField
            label="Parte financiada (%)"
            step={5}
            value={Math.round((draft.financeShare ?? decision.financeShare) * 100)}
            onChange={(value) => update({ financeShare: value / 100 })}
            hint={`De 0 a ${percent(CONSTRUCTION.maxFinance)} ${
              b ? 'das obras começadas neste mês' : 'dos imóveis comprados neste mês'
            }. O financiamento paga essa parte agora; os juros saem todo mês sobre o que falta pagar.`}
          />
        )}
        <p className="small-text">
          Juros do financiamento neste mês: <strong>{percent(c.rate)} ao mês</strong> (mudam com os eventos).
          {biz.rateDemand ? ` Com eles, a procura fica ${times(c.demandMult)} do normal.` : ''}
        </p>
        {(b || r) && (
          <p className="hint">
            Dívida do financiamento: {money(debt)}. Ela sai do valuation, mesmo que as parcelas passem do fim da partida
            {b ? '; cada casa vendida quita a parte financiada dela.' : `; os imóveis são pagos em ${CONSTRUCTION.termMonths} meses.`}
          </p>
        )}
      </Panel>

      {b && (
        <Panel title="Obras e casas prontas" right={<span className="hint">{int(b.stock)} prontas para vender</span>}>
          {last?.builder && lastResult && (
            <p className="hint mono last-month">
              Mês {lastResult.round}: vendeu {int(last.builder.sold)} de {int(lastResult.demand)} compradores · ficaram
              prontas {int(last.builder.readyNow)} · começou {int(last.builder.started)} · em obra {int(last.builder.inProgress)}
            </p>
          )}
          {b.projects.length > 0 ? (
            <ul className="small-text fleet-lots">
              {b.projects.map((p, i) => (
                <li key={i}>
                  {int(p.units)} {p.units === 1 ? 'casa fica pronta' : 'casas ficam prontas'} no mês {p.ready}
                  {p.ready > rounds ? ' (depois do fim)' : ''} · gasto por mês {money(p.perMonth)} · já gasto {money(p.cost)} ·
                  financiado {money(p.debt)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Nenhuma obra em andamento.</p>
          )}
          <NumberField
            label="Começar casas"
            step={1}
            value={draft.produce}
            onChange={(produce) => update({ produce })}
            hint={`Até ${int(b.canStart)} (a equipe mantém ${int(b.capacity)} casas em obra e já tem ${int(
              b.inProgress,
            )}) · cada casa custa ${money(b.unitCost)} em ${b.lag} ${b.lag === 1 ? 'mês' : 'meses'} · fica pronta no mês ${
              b.readyRound
            }${b.readyRound > rounds ? ', depois do fim da partida (conta pelo custo no valuation)' : ''}`}
          />
          <p className="hint">
            Neste mês: {int(b.readyNow)} {b.readyNow === 1 ? 'casa fica pronta' : 'casas ficam prontas'} · gasto nas obras{' '}
            {money(b.buildSpend)} ({money(b.financed)} financiado) · juros {money(b.interest)}. Casa pronta parada custa{' '}
            {money(biz.holdingCost ?? 0)} por mês. Os compradores veem o acabamento das casas à venda.
          </p>
        </Panel>
      )}

      {r && (
        <Panel title="Imóveis e inquilinos" right={<span className="hint">{int(r.tenants)} de {int(r.units)} alugados</span>}>
          {last?.rental && lastResult && (
            <p className="hint mono last-month">
              Mês {lastResult.round}: saíram {int(last.rental.moveOuts)} · procuraram {int(last.rental.lookers)} · entraram{' '}
              {int(last.rental.newTenants)} · vagos {int(last.rental.vacant)}
            </p>
          )}
          <ul className="small-text fleet-lots">
            {r.lots.map((lot, i) => (
              <li key={i}>
                {int(lot.units)} {lot.units === 1 ? 'imóvel' : 'imóveis'} ·{' '}
                {lot.age > 0 ? `${int(lot.age)} ${lot.age === 1 ? 'mês' : 'meses'} desde a compra` : 'do começo da partida'} · valem{' '}
                {money(lot.value)} cada{lot.debt > 0 ? ` · faltam ${money(lot.debt)} do financiamento` : ''}
              </li>
            ))}
          </ul>
          <div className="fields">
            <NumberField
              label="Comprar imóveis"
              step={1}
              value={draft.buyProperties ?? 0}
              onChange={(buyProperties) => update({ buyProperties })}
              hint={`Preço de um imóvel: ${money(r.price)}${
                r.purchaseCash + r.financed > 0 ? ` · ${money(r.purchaseCash)} do caixa + ${money(r.financed)} financiados` : ''
              }`}
            />
            <NumberField
              label="Vender imóveis (os mais antigos)"
              step={1}
              value={draft.sellProperties ?? 0}
              onChange={(sellProperties) => update({ sellProperties })}
              hint={`A venda custa ${percent(CONSTRUCTION.saleCost)} do valor${
                r.saleValue > 0 ? ` · recebe ${money(r.saleValue - r.saleCost)} e quita ${money(r.payoff)} de dívida` : ''
              }`}
            />
          </div>
          <p className="hint">
            Saem cerca de {percent(r.churn)} dos inquilinos por mês (mais com aluguel caro); os vagos recebem quem procurar. Imóvel
            vago custa {money(biz.holdingCost ?? 0)} por mês. Parcelas deste mês: juros {money(r.interest)} e amortização{' '}
            {money(r.amortization)}. Os imóveis valem {money(r.value)} e valorizam {percent(CONSTRUCTION.appreciation)} ao mês.
          </p>
        </Panel>
      )}

      {k && (
        <Panel title="Carteira de contratos" right={<span className="hint">{int(k.portfolio)} contratos</span>}>
          {last?.broker && lastResult && (
            <p className="hint mono last-month">
              Mês {lastResult.round}: {int(last.broker.newContracts)} contratos novos · saíram {int(last.broker.lost)} · vendas{' '}
              {int(lastResult.served)} de {int(lastResult.demand)}
            </p>
          )}
          <p className="small-text">
            Cada contrato de administração paga {money(biz.adminFee ?? 0)} por mês: cerca de {money(k.adminRevenue)} neste mês.
            Saem cerca de {percent(k.churn)} por mês (mais com taxa cara), e cada venda traz{' '}
            {percent(biz.memberShare ?? 0)} de um contrato novo.
          </p>
          <p className="hint">
            Os contratos ocupam {String(Math.round(k.workload * 10) / 10).replace('.', ',')} vendas da equipe; sobram{' '}
            {int(k.salesCapacity)} vendas para atender no mês.
          </p>
        </Panel>
      )}
      {round >= rounds && (b || r) && (
        <p className="hint">Último mês: obra que não ficar pronta conta pelo custo, e a dívida do financiamento sai do valuation.</p>
      )}
    </>
  )
}
