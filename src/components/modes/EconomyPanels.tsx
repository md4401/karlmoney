import { ECONOMY } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money, money2 } from '../../lib/format'
import { NumberField, Panel } from '../ui'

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

/** Economia completa: o que a empresa oferta no mercado entre equipes e o insumo que ela compra. */
export function EconomyPanels({ round, rounds, draft, preview, lastResult, update }: Props) {
  const e = preview.economy
  if (!e) return null
  const last = lastResult?.economy
  const lastMonth = lastResult?.round ?? round - 1

  return (
    <>
      {e.product && (
        <Panel
          title={`Vender ${e.productLabel} para as outras equipes`}
          right={<span className="hint">produz até {int(e.canOffer)}</span>}
        >
          {last && last.offered > 0 && (
            <p className="hint mono last-month">
              Mês {lastMonth}: ofertou {int(last.offered)} · vendeu {int(last.soldTeams)} para equipes e{' '}
              {int(last.soldExternal)} para o comprador de fora · {money2(last.marketPrice)} em média
            </p>
          )}
          <div className="fields">
            <NumberField
              label={`Ofertar (${e.productLabel})`}
              step={10}
              value={draft.offer}
              onChange={(offer) => update({ offer })}
              hint={`Até ${int(e.canOffer)} neste mês${
                e.input ? ` (a equipe dá conta de ${int(e.capacity)} e tem ${int(e.inputUnits)} de insumo)` : ''
              } · a empresa produz o que oferta`}
            />
            <NumberField
              label="Preço mínimo"
              step={1}
              value={draft.minPrice}
              onChange={(minPrice) => update({ minPrice })}
              hint={`Referência ${money2(e.reference)} · de ${money2(e.reference * ECONOMY.minPriceRatio)} a ${money2(
                e.reference * ECONOMY.maxPriceRatio,
              )} · quem pede menos vende primeiro, e a venda sai pelo preço de quem vende`}
            />
          </div>
          <p className="hint">
            O que não for vendido para as equipes vai para o comprador de fora por {money2(e.sellExternal)} a unidade
            (você produz e vende tudo o que ofertar). Vender tudo para as equipes dá reputação; entregar quase tudo lá
            fora tira.
          </p>
        </Panel>
      )}

      {e.input && (
        <Panel
          title={`Comprar ${e.inputLabel} das outras equipes`}
          right={<span className="hint">{int(e.inputUnits)} em estoque</span>}
        >
          {last && (last.ordered > 0 || last.arrived > 0) && (
            <p className="hint mono last-month">
              Mês {lastMonth}: pediu {int(last.ordered)} · veio {int(last.boughtTeams)} das equipes e{' '}
              {int(last.boughtExternal)} do fornecedor de fora · pagou {money(last.purchaseCost)}
            </p>
          )}
          <p className="small-text">
            Insumo em estoque: <strong>{int(e.inputUnits)}</strong>
            {e.arrived > 0 ? ` (${int(e.arrived)} chegaram agora)` : ''} · custo médio {money2(e.inputAvgCost)} ·{' '}
            {e.consumer ? 'cada unidade vendida usa 1 de insumo' : 'cada unidade produzida usa 1 de insumo'}. O que fica
            parado perde {Math.round(ECONOMY.inputLoss * 100)}% por mês.
          </p>
          <div className="fields">
            <NumberField
              label={`Comprar (${e.inputLabel})`}
              step={10}
              value={draft.order}
              onChange={(order) => update({ order })}
              hint={
                round >= rounds
                  ? 'No último mês não adianta comprar: a entrega chegaria depois do fim da partida'
                  : `Chega no mês ${round + ECONOMY.deliveryLag}, para usar a partir de lá`
              }
            />
            <NumberField
              label="Preço máximo"
              step={1}
              value={draft.maxPrice}
              onChange={(maxPrice) => update({ maxPrice })}
              hint={`Referência ${money2(e.inputReference)} · quem paga mais compra primeiro · o fornecedor de fora cobra ${money2(
                e.buyExternal,
              )} (só entra se o seu preço máximo alcançar)`}
            />
          </div>
          <p className="hint">
            A compra sai do caixa neste mês: até {money(e.purchaseMax)} se tudo vier pelo preço máximo. Pagar pelo preço
            de quem vende costuma sair bem mais barato que o fornecedor de fora.
          </p>
        </Panel>
      )}

      {!e.product && !e.input && <p className="hint">Esta empresa vende direto para os clientes da cidade.</p>}
    </>
  )
}
