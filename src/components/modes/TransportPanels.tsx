import { BUSINESSES, TRANSPORT } from '../../engine/config'
import type { MonthPreview } from '../../engine/preview'
import type { Decision, Maintenance, MonthResult } from '../../engine/types'
import { int, money, money2 } from '../../lib/format'
import { NumberField, Panel, Segmented } from '../ui'

/** 12.5 → "12,5"; 0.13 → "0,13". */
const decimal = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')
const percent = (fraction: number) => `${decimal(fraction * 100)}%`
const whole = (fraction: number) => `${Math.round(fraction * 100)}%`
const liters = (value: number) => `${decimal(value)} ${value < 2 ? 'litro' : 'litros'}`
const times = (value: number) => `×${decimal(value)}`

const MAINTENANCE_LABEL: Record<Maintenance, string> = {
  nenhuma: 'Nenhuma',
  preventiva: 'Preventiva',
  completa: 'Completa',
}

interface Props {
  /** O que a equipe digitou e a decisão já corrigida pelas regras. */
  draft: Decision
  decision: Decision
  preview: MonthPreview
  lastResult?: MonthResult
  update: (patch: Partial<Decision>) => void
}

/** Transporte e logística: combustível do mês, frota e manutenção ou, no app de corrida, os motoristas parceiros. */
export function TransportPanels({ draft, decision, preview, lastResult, update }: Props) {
  const t = preview.transport
  if (!t) return null
  const biz = BUSINESSES[decision.business]
  const last = lastResult?.transport
  const one = biz.unitLabel.replace(/s$/, '')
  const [vehicle, vehicles] = biz.vehicleLabel ?? ['veículo', 'veículos']
  const count = (n: number) => `${decimal(n)} ${n === 1 ? vehicle : vehicles}`
  const fleet = t.fleet
  const drivers = t.drivers

  const fuelChange = last
    ? t.fuel === last.fuelPrice
      ? ' (igual ao mês passado)'
      : ` (${t.fuel > last.fuelPrice ? 'subiu' : 'desceu'} ${money2(Math.abs(t.fuel - last.fuelPrice))} desde o mês passado)`
    : ''
  const fuelHint = drivers
    ? `O combustível é dos motoristas: cada ${one} gasta ${liters(biz.fuelPerUnit ?? 0)}. Com ele caro, mais gente deixa o carro em casa: procura ${times(t.demandMult)}.`
    : (biz.fuelPerUnit ?? 0) > 0
      ? `Cada ${one} gasta ${liters(biz.fuelPerUnit ?? 0)}: ${money2(fleet?.fuelPerUnit ?? 0)} de combustível com a qualidade e o desgaste da frota de hoje (frota gasta usa até ${percent(TRANSPORT.wearFuel)} a mais).`
      : `O cliente paga o combustível, mas combustível caro diminui a procura: hoje ${times(t.demandMult)}.`

  return (
    <>
      <Panel title="Combustível" right={<span className="hint">{money2(t.fuel)} o litro</span>}>
        {last && lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: {money2(last.fuelPrice)} o litro ·{' '}
            {last.fleet
              ? `gastou ${money(last.fuelCost)} (${int(last.fuelLiters)} litros)`
              : `os motoristas usaram ${int(last.fuelLiters)} litros`}
          </p>
        )}
        <p className="small-text">
          Hoje o litro custa <strong>{money2(t.fuel)}</strong>
          {fuelChange}. Previsão para o mês seguinte: {money2(t.forecast)} (pode errar).
        </p>
        <p className="hint">{fuelHint}</p>
      </Panel>

      {fleet && (
        <Panel
          title="Frota e manutenção"
          right={
            <span className="hint">
              {count(fleet.vehicles)} · desgaste {decimal(fleet.wear)}%
            </span>
          }
        >
          {last?.fleet && lastResult && (
            <p className="hint mono last-month">
              Mês {lastResult.round}: quebraram {decimal(last.fleet.broken)} · consertos {money(last.fleet.repairCost)} ·
              manutenção {money(last.fleet.maintenanceCost)} · depreciação {money(last.fleet.depreciation)} · uso da frota{' '}
              {percent(last.fleet.utilization)}
            </p>
          )}
          <ul className="small-text fleet-lots">
            {fleet.lots.map((lot, i) => (
              <li key={i}>
                {count(lot.units)} · {int(lot.age)} {lot.age === 1 ? 'mês' : 'meses'} de uso · desgaste {decimal(lot.wear)}% ·
                chance de quebra {percent(lot.breakChance)} · vale {money(lot.value)} cada
              </li>
            ))}
            {fleet.lots.length === 0 && <li>Sem veículos.</li>}
          </ul>
          <div className="fields">
            <NumberField
              label={`Comprar ${vehicles} novos`}
              step={1}
              value={draft.buyVehicles ?? 0}
              onChange={(buyVehicles) => update({ buyVehicles })}
              hint={`Novo: ${money(fleet.price)} cada · faz até ${int(biz.vehicleTrips ?? 0)} ${biz.unitLabel} por mês${
                fleet.bought > 0 ? ` · compra: ${money(fleet.purchase)}` : ''
              }`}
            />
            <NumberField
              label={`Vender ${vehicles} usados`}
              step={1}
              value={draft.sellVehicles ?? 0}
              onChange={(sellVehicles) => update({ sellVehicles })}
              hint={`Vende os mais desgastados por ${percent(TRANSPORT.resale)} do valor${
                fleet.sold > 0 ? `: recebe ${money(fleet.saleValue)} por ${count(fleet.sold)}` : ''
              }`}
            />
          </div>
          <Segmented<Maintenance>
            label="Manutenção"
            value={decision.maintenance}
            options={(['nenhuma', 'preventiva', 'completa'] as const).map((m) => [m, MAINTENANCE_LABEL[m]])}
            onChange={(maintenance) => update({ maintenance })}
            hint={
              decision.maintenance === 'nenhuma'
                ? 'Nenhuma: não custa nada, mas o desgaste do mês acontece inteiro: mais quebras, mais combustível e a frota perde mais valor.'
                : `${MAINTENANCE_LABEL[decision.maintenance]}: ${money(
                    (biz.upkeep ?? 0) * TRANSPORT.maintenance[decision.maintenance].cost,
                  )} por ${vehicle} (${money(fleet.maintenanceCost)} no mês) · desgaste ${percent(
                    TRANSPORT.maintenance[decision.maintenance].wear,
                  )} do normal${
                    TRANSPORT.maintenance[decision.maintenance].recover > 0
                      ? ` e recupera ${TRANSPORT.maintenance[decision.maintenance].recover} pontos`
                      : ''
                  }.`
            }
          />
          <p className="hint">
            Os {vehicles} fazem até {int(fleet.vehicleCapacity)} {biz.unitLabel} no mês (com as quebras esperadas, cerca de{' '}
            {int(fleet.expectedCapacity)}) e os funcionários atendem {int(t.staffCapacity)}. Devem quebrar{' '}
            {decimal(fleet.expectedBroken)} (chance média de {percent(fleet.breakChance)}): cada um fica parado metade do mês
            e o conserto custa {money((biz.vehiclePrice ?? 0) * TRANSPORT.repairCost)}. O seguro não cobre essas quebras.
          </p>
          <p className="hint">
            Valor da frota: {money(fleet.valueStart)}. Cada {vehicle} perde {percent(biz.ageDepreciation ?? 0)} do valor por
            mês de idade e até {percent(TRANSPORT.wearValue)} pelo desgaste; essa depreciação entra no resultado.
          </p>
        </Panel>
      )}

      {drivers && (
        <Panel title="Motoristas parceiros" right={<span className="hint">{int(drivers.drivers)} motoristas</span>}>
          {last?.drivers && lastResult && (
            <p className="hint mono last-month">
              Mês {lastResult.round}: saíram {int(last.drivers.left)} · entraram {int(last.drivers.joined)} · cada um ganhou{' '}
              {money(last.drivers.income)} · trabalharam {whole(last.drivers.hours)} do mês
            </p>
          )}
          <NumberField
            label="Comissão do app (%)"
            step={1}
            value={Math.round((draft.commission ?? decision.commission) * 100)}
            onChange={(value) => update({ commission: value / 100 })}
            hint={`De ${percent(TRANSPORT.app.minCommission)} a ${percent(TRANSPORT.app.maxCommission)} da tarifa: o app fica com ${money2(
              decision.price * decision.commission,
            )} de cada ${one} de ${money2(decision.price)}.`}
          />
          <p className="small-text">
            Com o combustível a {money2(t.fuel)}, cada motorista ganha <strong>{money2(drivers.perRide)}</strong> por {one}{' '}
            (a tarifa sem a comissão, menos combustível e custo do carro): {money(drivers.fullIncome)} no mês cheio, e eles
            esperam ganhar {money(drivers.reference)}.
          </p>
          <p className="hint">
            Assim trabalham {whole(drivers.hours)} do mês: até {int(drivers.capacity)} {biz.unitLabel} com os motoristas de
            hoje (os funcionários atendem {int(t.staffCapacity)}). Quem ganha pouco sai; se faltar motorista e o ganho atrair,
            entram novos no fim do mês.
          </p>
          {t.staffCapacity < drivers.capacity && (
            <p className="hint warn">
              Os funcionários só atendem {int(t.staffCapacity)} {biz.unitLabel}: os motoristas ficam parados, ganham menos e
              saem. Contrate para atender o que os motoristas conseguem fazer.
            </p>
          )}
        </Panel>
      )}
    </>
  )
}
