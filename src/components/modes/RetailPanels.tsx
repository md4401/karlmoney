import { MONTH_NAMES } from '../../engine/calendar'
import { BUSINESSES, RETAIL, RETAIL_DATES } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import { stockToSell } from '../../engine/sectors/retail'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money } from '../../lib/format'
import { NumberField, Panel } from '../ui'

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

/** Varejo: calendário do negócio, estoque que sobrou do mês passado e liquidação. */
export function RetailPanels({ draft, decision, preview, lastResult, update }: Props) {
  const r = preview.retail
  if (!r) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.retail
  const month = MONTH_NAMES[r.month - 1]
  const example = Math.max(100, Math.round(biz.baseDemand / 100) * 100)

  return (
    <>
      <Panel
        title="Calendário e estoque"
        right={
          <span className="hint">
            {month}: procura {times(r.season)}
          </span>
        }
      >
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: vendeu {int(last.sold)} (dava para vender {int(last.sellable)}) · giro{' '}
            {decimal(last.turnover)}× · estoque para {int(last.daysOfStock)} dias
            {last.writeDown > 0 ? ` · estoque parado perdeu ${money(last.writeDown)}` : ''}
          </p>
        )}
        <p className="small-text">
          <strong>{capitalize(month)}</strong>: {RETAIL_DATES[r.month]}. A procura de {biz.label.toLowerCase()} fica{' '}
          {times(r.season)} do normal. Em {MONTH_NAMES[r.nextMonth - 1]}: {times(r.nextSeason)}.
        </p>
        <p className="hint">
          A loja vende no máximo {percent(r.sellThrough)} da mercadoria comprada no mês: para vender {int(example)}{' '}
          {biz.unitLabel}, compre {int(stockToSell(biz, example))}. Com o estoque deste mês dá para vender até{' '}
          {int(r.sellable)}.
        </p>
        <p className="hint">
          {r.stockUnits > 0
            ? `Sobrou do mês passado: ${int(r.stockUnits)} ${biz.unitLabel} (${money(r.stockValue)}). Vende primeiro, mas só ${percent(
                r.leftoverSellThrough,
              )} dele sai no mês (até ${int(r.leftoverSellable)}). Do que continuar parado, ${percent(
                biz.agingLoss ?? 0,
              )} sai de moda, vence ou estraga no mês (até ${money(r.agingRisk)}).`
            : 'Não sobrou estoque do mês passado: tudo o que comprar agora é estoque novo.'}
        </p>
      </Panel>

      <Panel title="Liquidação do estoque parado">
        <NumberField
          label="Liquidação (%)"
          step={5}
          value={Math.round(draft.promo * 100)}
          onChange={(value) => update({ promo: value / 100 })}
          hint={`De 0 a ${percent(RETAIL.maxPromo)}. ${
            r.stockUnits <= 0
              ? 'Só vale quando sobra estoque do mês passado.'
              : `Desconto só no que sobrou do mês passado, e cada venda com desconto perde margem: use quando o estoque parado não vai vender a tempo. O que sobrou vende na metade do ritmo; cada ponto de liquidação acelera (com ${percent(
                  1 - RETAIL.leftoverPace,
                )}, vende no ritmo normal).${
                  decision.promo > 0
                    ? ` Agora ${percent(r.clearance)} da loja está em liquidação: o preço médio cai e vêm mais clientes.`
                    : ''
                }`
          }`}
        />
      </Panel>
    </>
  )
}
