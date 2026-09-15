import { BUSINESSES, INDUSTRY } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, MonthResult } from '../../engine/types'
import { int, money, money2 } from '../../lib/format'
import { NumberField, Panel } from '../ui'

const percent = (fraction: number) => `${String(Math.round(fraction * 1000) / 10).replace('.', ',')}%`

interface Props {
  /** O que a equipe digitou e a decisão já corrigida pelas regras. */
  draft: Decision
  decision: Decision
  preview: MonthPreview
  lastResult?: MonthResult
  update: (patch: Partial<Decision>) => void
}

/** Indústria: máquinas, produção e desconto por volume. */
export function IndustryPanels({ draft, decision, preview, lastResult, update }: Props) {
  const f = preview.industry
  if (!f) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.industry
  const resale = Math.round((biz.machinePrice ?? 0) * INDUSTRY.resale)
  const step = Math.max(1, Math.round(biz.baseDemand / 20))
  const limit =
    f.rawAvailable < f.capacity ? 'a matéria-prima' : f.workerCapacity <= f.machineCapacity ? 'os funcionários' : 'as máquinas'
  const machineHint =
    f.machineSpend > 0 ? ` · compra: ${money(f.machineSpend)}` : f.machineSpend < 0 ? ` · venda: +${money(-f.machineSpend)}` : ''

  return (
    <>
      <Panel
        title="Fábrica"
        right={
          <span className="hint">
            produz até {int(Math.min(f.capacity, f.rawAvailable))} {biz.unitLabel}
          </span>
        }
      >
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: produziu {int(last.produced)} · pedidos {int(lastResult.demand)} · atendidos{' '}
            {int(lastResult.served)} · custo por unidade {money2(last.unitCost)}
          </p>
        )}
        <div className="fields">
          <NumberField
            label="Máquinas"
            step={1}
            value={draft.machines}
            onChange={(machines) => update({ machines })}
            hint={`Tem ${int(f.machinesBefore)} · cada uma produz ${int(biz.machineOutput ?? 0)} por mês · nova ${money(
              f.machinePrice,
            )} · usada sai por ${money(resale)} · máx. ${INDUSTRY.maxMachines}${machineHint}`}
          />
          <NumberField
            label="Produzir"
            step={step}
            value={draft.produce}
            onChange={(produce) => update({ produce })}
            hint={`Funcionários produzem ${int(f.workerCapacity)} e máquinas ${int(f.machineCapacity)}; há matéria-prima para ${int(
              f.rawAvailable,
            )}. Hoje o limite é ${limit}. Energia: ${money(f.energy)}.`}
          />
        </div>
        <p className="hint">
          Matéria-prima: {money2(f.rawPrice)} por unidade
          {f.bulkDiscount > 0 ? ` (com ${percent(f.bulkDiscount)} de desconto)` : ''}; em estoque {int(f.rawStock)}.
          {f.nextTier
            ? ` Comprando ${int(f.nextTier.units)} ou mais, o desconto é de ${percent(f.nextTier.discount)}.`
            : ' Esta compra já tem o maior desconto.'}{' '}
          Produtos prontos em estoque: {int(f.finishedStock)}.
        </p>
      </Panel>

      <Panel title="Atacado">
        <NumberField
          label="Desconto por volume (%)"
          step={5}
          value={Math.round(draft.volumeDiscount * 100)}
          onChange={(value) => update({ volumeDiscount: value / 100 })}
          hint={`De 0 a ${percent(INDUSTRY.maxVolumeDiscount)}. Cada 10% de desconto traz pedidos grandes de ${percent(
            0.1 * INDUSTRY.bigBuyers,
          )} dos pedidos normais, que pagam o preço com o desconto.${
            last && last.volumeDiscount > 0
              ? ` No mês passado: ${int(last.bigServed)} de ${int(last.bigDemand)} pedidos grandes atendidos.`
              : ''
          }`}
        />
      </Panel>
    </>
  )
}
