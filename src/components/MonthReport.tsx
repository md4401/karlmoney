import { useState } from 'react'
import { BUSINESSES, CRIME, LOCATIONS, QUALITY } from '../engine/config'
import { MONTH_NAMES } from '../engine/calendar'
import { EVENTS, eventLabel } from '../engine/events'
import type { MonthResult, RankingRow, RoundRecord } from '../engine/types'
import { int, money, money2, pct, points, share, signedInt, signedMoney, trend } from '../lib/format'
import { useMode } from '../lib/modeContext'
import { Line, type Tone } from './ui'

type Row = [label: string, value: string, tone?: Tone]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Reputação 0–100 em estrelas: 72 → "3,6". */
const starText = (reputation: number) => String(Math.round(reputation / 2) / 10).replace('.', ',')

/** Multiplicador com vírgula: 1.25 → "1,25". */
const times = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

function Section({ title, rows }: { title: string; rows: (Row | false)[] }) {
  return (
    <section className="report-section">
      <h4>{title}</h4>
      <dl>
        {rows
          .filter((r): r is Row => r !== false)
          .map(([label, value, tone], i) => (
            <Line key={`${i}-${label}`} label={label} value={value} tone={tone} />
          ))}
      </dl>
    </section>
  )
}

export function MonthReport({ result, row }: { result: MonthResult; row?: RankingRow }) {
  const { reputationLabel, stars } = useMode()
  const food = result.food
  const tech = result.tech
  const subscriptions = tech !== undefined && tech.subscribers + tech.subscribersStart > 0
  const crime = result.crime
  const online = result.online
  const commodity = result.commodity
  const industry = result.industry
  const retail = result.retail
  const services = result.services
  const tourism = result.tourism
  const biz = BUSINESSES[result.business]
  const d = result.decision
  const valuationTrend = trend(result.valuationChangePct)
  // Resultados de partidas antigas não têm os campos de eventos.
  const extraRevenue = result.extraRevenue ?? 0
  const insuranceCost = result.insuranceCost ?? 0
  const eventCosts = result.eventCosts ?? 0
  const luck = result.luck ?? []
  const events = result.activeEvents ?? []
  const happenings: Row[] = [
    ...events.map((id): Row => ['Evento', EVENTS[id]?.label ?? id]),
    ...(result.dilemma ? [[`Dilema: ${result.dilemma.label}`, result.dilemma.detail] as Row] : []),
    ...luck.map((l): Row => [l.label, l.detail, l.good ? 'up' : 'down']),
  ]

  return (
    <div className="report">
      <Section
        title="Decisão"
        rows={[
          ['Local', LOCATIONS[result.location].label],
          commodity === undefined && ['Preço', money2(d.price)],
          commodity === undefined && ['Qualidade', QUALITY[d.quality].label],
          [commodity ? 'Trabalhadores' : 'Funcionários', int(d.employees)],
          biz.hasStock &&
            commodity === undefined && [
              industry ? 'Matéria-prima comprada' : retail ? 'Mercadoria comprada' : 'Estoque comprado',
              int(d.stock),
            ],
          retail !== undefined && d.promo > 0 && ['Liquidação', `${Math.round(d.promo * 100)}%`],
          industry !== undefined && ['Máquinas', int(d.machines)],
          industry !== undefined && ['Produzir', int(d.produce)],
          industry !== undefined &&
            d.volumeDiscount > 0 && ['Desconto por volume', `${Math.round(d.volumeDiscount * 100)}%`],
          commodity !== undefined && ['Começar a produzir', int(d.produce)],
          commodity !== undefined && ['Vender', int(d.sell)],
          commodity !== undefined && d.forward > 0 && ['Venda antecipada', int(d.forward)],
          commodity === undefined && [online ? 'Anúncios' : 'Marketing', money(d.marketing)],
          d.insurance && ['Seguro', 'contratado'],
          food !== undefined && !biz.deliveryOnly && ['Apps de entrega', d.apps ? 'sim' : 'não'],
          !result.submitted && [
            'Envio',
            result.round === 1 ? 'não enviou (empresa padrão)' : 'não enviou (repetida)',
            'down',
          ],
        ]}
      />
      {commodity ? (
        <Section
          title={`Produção e vendas (${biz.unitLabel})`}
          rows={[
            ['Começou a produzir', `${int(commodity.produced)} (pronto no mês ${commodity.readyRound})`],
            ['Insumos pagos', money(commodity.inputs)],
            ['Ficou pronto', int(commodity.harvested)],
            commodity.weatherLost > 0 && ['Levado pelo clima', int(commodity.weatherLost), 'down'],
            commodity.indemnity > 0 && ['Seguro pagou', money(commodity.indemnity), 'up'],
            commodity.forwardDue > 0 && [
              'Venda antecipada entregue',
              `${int(commodity.forwardDelivered)} de ${int(commodity.forwardDue)} a ${money2(commodity.forwardPrice)}`,
              commodity.forwardDelivered < commodity.forwardDue ? 'down' : 'up',
            ],
            [
              'Vendido',
              `${int(commodity.sold)} a ${money2(commodity.close)}${commodity.premium ? ' (+10% de prêmio)' : ''}`,
            ],
            ['Cotação', `abriu ${money2(commodity.open)} · fechou ${money2(commodity.close)}`],
            commodity.supplyFactor !== 1 && [
              'Vendas de todas as equipes',
              `cotação ×${times(commodity.supplyFactor)}`,
              commodity.supplyFactor < 1 ? 'down' : 'up',
            ],
            ['Estoque no fim', `${int(result.stockLeft)} (vale ${money(result.stockLeft * commodity.close)})`],
            commodity.forwardNew > 0 && [
              'Venda antecipada nova',
              `${int(commodity.forwardNew)} a ${money2(commodity.open)} (entregar no mês ${result.round + 1})`,
            ],
          ]}
        />
      ) : (
      <Section
        title={`Operação (${biz.unitLabel})`}
        rows={[
          ['Procuraram', int(result.demand)],
          ['Atendidos', int(result.served)],
          ['Não atendidos', int(result.unserved), result.unserved > 0 ? 'down' : undefined],
          ['Capacidade', int(result.capacity)],
          biz.hasStock && food === undefined && ['Estoque que sobrou', int(result.stockLeft)],
          food?.apps === true && ['Pelos apps', int(food.appOrders)],
          food !== undefined &&
            food.wasted > 0 && ['Comida que estragou', `${int(food.wasted)} (${money(food.wasteCost)})`, 'down'],
          tech !== undefined &&
            tech.developing &&
            !tech.launchedNow && [
              'Produto',
              `em desenvolvimento: ${int(tech.devProgress)} de ${int(tech.devEffort)} pessoas-mês`,
            ],
          tech?.launchedNow === true && ['Produto', 'ficou pronto: vende a partir do próximo mês', 'up'],
          subscriptions && ['Assinantes no início', int(tech.subscribersStart)],
          subscriptions && ['Cancelaram', int(tech.cancelled), tech.cancelled > 0 ? 'down' : undefined],
          subscriptions && ['Novos assinantes', int(tech.newSubscribers), 'up'],
          subscriptions && ['Assinantes no fim', int(tech.subscribers), 'strong'],
          online !== undefined && ['Clientes que voltaram', int(online.returning)],
          online !== undefined && ['Clientes novos', int(online.newCustomers), 'up'],
        ]}
      />
      )}
      {industry && (
        <Section
          title="Fábrica"
          rows={[
            [
              'Máquinas',
              `${industry.machines}${industry.machinesBought ? ` (comprou ${industry.machinesBought})` : ''}${
                industry.machinesSold ? ` (vendeu ${industry.machinesSold})` : ''
              }`,
            ],
            industry.machineCash !== 0 && [
              industry.machineCash > 0 ? 'Compra de máquinas' : 'Venda de máquinas usadas',
              signedMoney(-industry.machineCash),
              industry.machineCash > 0 ? 'down' : 'up',
            ],
            ['Capacidade', `funcionários ${int(industry.workerCapacity)} · máquinas ${int(industry.machineCapacity)}`],
            [
              'Matéria-prima comprada',
              `${int(industry.rawBought)} a ${money2(industry.rawPrice)}${
                industry.bulkDiscount > 0 ? ` (−${Math.round(industry.bulkDiscount * 100)}%)` : ''
              }`,
            ],
            ['Produzido', int(industry.produced), 'strong'],
            ['Matéria-prima em estoque', int(industry.rawLeft)],
            ['Custo por unidade produzida', money2(industry.unitCost), 'strong'],
            industry.volumeDiscount > 0 && [
              'Pedidos grandes',
              `${int(industry.bigServed)} de ${int(industry.bigDemand)} com ${Math.round(industry.volumeDiscount * 100)}% de desconto`,
            ],
            ['Valor das máquinas', money(industry.machineValue)],
          ]}
        />
      )}
      {retail && (
        <Section
          title="Estoque"
          rows={[
            ['Calendário', `${MONTH_NAMES[retail.month - 1]} · procura ×${times(retail.season)}`],
            ['Sobrou do mês passado', int(retail.startUnits)],
            ['Comprado', `${int(retail.bought)} por ${money(retail.purchase)}`],
            ['Dava para vender', `até ${int(retail.sellable)}`],
            ['Vendido', `${int(retail.sold)} · custo ${money(retail.soldCost)}`, 'strong'],
            retail.promo > 0 && [
              'Liquidação',
              `${int(retail.promoUnits)} com ${Math.round(retail.promo * 100)}% · desconto ${money(retail.promoCost)}`,
            ],
            retail.lostUnits > 0 && [
              'Perdido (validade e quebra)',
              `${int(retail.lostUnits)} · ${money(retail.lostCost)}`,
            ],
            (retail.oldUnits > 0 || retail.staleUnits > 0) && [
              'Estoque parado',
              `${int(retail.oldUnits)} continuam · ${int(retail.staleUnits)} perdidas (${money(retail.writeDown)})`,
              retail.staleUnits > 0 ? 'down' : undefined,
            ],
            ['Estoque no fim do mês', `${int(retail.stockUnits)} · ${money(retail.stockValue)}`],
            ['Giro no mês', `${times(retail.turnover)}×`, 'strong'],
            ['Dias de estoque', int(retail.daysOfStock)],
          ]}
        />
      )}
      {tourism && (
        <Section
          title="Temporada e reservas"
          rows={[
            ['Calendário', `${MONTH_NAMES[tourism.month - 1]} · procura ×${times(tourism.season)}`],
            ['Reservas para este mês', int(tourism.booked)],
            ['Cancelaram', int(tourism.cancelled), tourism.cancelled > 0 ? 'down' : undefined],
            tourism.heldByCancellations > 0 && [
              'Vagas paradas (cancelamento em cima da hora)',
              int(tourism.heldByCancellations),
              'down',
            ],
            ['Chegaram com reserva', `${int(tourism.servedBooked)} atendidos de ${int(tourism.arrived)}`],
            tourism.overbooked > 0 && [
              'Sem vaga (overbooking)',
              `${int(tourism.overbooked)} · compensação ${money(tourism.compensation)}`,
              'down',
            ],
            ['Sem reserva', `${int(tourism.servedWalkIns)} atendidos de ${int(tourism.walkIns)}`],
            tourism.refunds > 0 && ['Sinal devolvido', money(-tourism.refunds)],
            tourism.keptDeposits > 0 && ['Sinal que ficou (cancelamentos)', money(tourism.keptDeposits), 'up'],
            [
              'Reservas para o próximo mês',
              `${int(tourism.newBookings)} de ${int(tourism.requests)} pedidas · sinal ${money(tourism.newDeposits)}`,
              'strong',
            ],
            [
              'Regras das reservas',
              `${tourism.policy === 'flexivel' ? 'flexível' : 'rígida'} · overbooking ${Math.round(tourism.overbooking * 100)}%`,
            ],
          ]}
        />
      )}
      {services && (
        <Section
          title="Clientes e equipe"
          rows={[
            ['Mensalistas no começo', int(services.membersStart)],
            ['Cancelaram', int(services.cancelled), services.cancelled > 0 ? 'down' : undefined],
            services.membersLeaving > 0 && ['Saíram com os funcionários', int(services.membersLeaving), 'down'],
            ['Mensalistas atendidos', int(services.servedMembers)],
            ['Clientes novos', `${int(services.servedNew)} de ${int(services.newClients)} atendidos`],
            ['Novos mensalistas', int(services.newMembers), 'up'],
            ['Mensalistas no fim', int(services.members), 'strong'],
            ['Carga da equipe', `${Math.round(services.load * 100)}% da capacidade`],
            services.raiseRequested && [
              'Pedido de aumento',
              services.raiseAccepted
                ? `aceito: salários +${Math.round((services.salaryMult - 1) * 100)}% no total`
                : `recusado: ${int(services.quitters)} funcionários saíram`,
              services.raiseAccepted ? undefined : 'down',
            ],
            !services.raiseRequested &&
              services.salaryMult > 1 && ['Aumentos dados', `salários +${Math.round((services.salaryMult - 1) * 100)}%`],
            services.extraSalaries !== 0 && ['Salários pelos aumentos e pela qualidade', money(-services.extraSalaries)],
            services.nextRaiseRequest && ['Próximo mês', 'a equipe vai pedir aumento', 'down'],
          ]}
        />
      )}
      <Section
        title="Eventos e imprevistos"
        rows={happenings.length ? happenings : [['Nada aconteceu', '—']]}
      />
      <Section
        title="Resultado do mês"
        rows={[
          ['Receita', money(result.revenue), 'up'],
          extraRevenue > 0 && ['Receita extra', money(extraRevenue), 'up'],
          crime === undefined && ['Impostos', money(-result.taxes)],
          [biz.spaceLabel, money(-result.rent)],
          ['Salários', money(-result.salaries)],
          [
            commodity
              ? 'Custo do que foi vendido'
              : industry
                ? 'Matéria-prima e energia usadas'
                : retail
                  ? 'Custo do vendido, perdas e estoque parado'
                  : biz.hasStock
                  ? 'Mercadoria'
                  : 'Custo variável',
            money(-result.goods),
          ],
          commodity === undefined && [online ? 'Anúncios' : 'Marketing', money(-result.marketing)],
          result.interest > 0 && ['Juros', money(-result.interest)],
          result.relocationFee > 0 && ['Troca de local', money(-result.relocationFee)],
          insuranceCost > 0 && ['Seguro', money(-insuranceCost)],
          food !== undefined && food.appFee > 0 && ['Taxa dos apps', money(-food.appFee)],
          online !== undefined && online.platformFee > 0 && ['Taxa da plataforma', money(-online.platformFee)],
          commodity !== undefined && commodity.storage > 0 && ['Armazenagem', money(-commodity.storage)],
          commodity !== undefined && commodity.freight > 0 && ['Frete', money(-commodity.freight)],
          commodity !== undefined &&
            commodity.forwardPenalty > 0 && ['Multa da venda antecipada', money(-commodity.forwardPenalty), 'down'],
          crime !== undefined &&
            crime.bribe + crime.security + (crime.attack?.cost ?? 0) > 0 && [
              'Propina, seguranças e ataque',
              money(-(crime.bribe + crime.security + (crime.attack?.cost ?? 0))),
            ],
          eventCosts !== 0 && ['Imprevistos e dilema', money(-eventCosts), eventCosts > 0 ? 'down' : 'up'],
          ['Lucro / prejuízo', signedMoney(result.profit), result.profit >= 0 ? 'up' : 'down'],
        ]}
      />
      {online && (
        <Section
          title="Clientes e anúncios"
          rows={[
            ['Anúncios', money(d.marketing)],
            ['Preço dos anúncios', `×${times(online.adIndex)} do normal`],
            ['Gasto médio das empresas', money(online.adSpend)],
            [
              'Anúncio por cliente novo',
              d.marketing <= 0
                ? 'sem anúncio'
                : online.newCustomers > 0
                  ? money2(online.costPerCustomer)
                  : 'nenhum cliente novo',
            ],
            online.adRevenue > 0 && ['Receita de anúncios (na receita extra)', money(online.adRevenue), 'up'],
          ]}
        />
      )}
      {crime && (
        <Section
          title="Submundo"
          rows={[
            ['Dinheiro sujo no início', money(crime.dirtyStart)],
            crime.coveredByClean > 0 && ['Prejuízo pago com caixa limpo', money(-crime.coveredByClean), 'down'],
            crime.frontCost > 0 && [`Fachada: ${CRIME.fronts[crime.front].label}`, money(-crime.frontCost)],
            crime.laundered > 0 && ['Lavado', `${money(crime.laundered)} (taxa ${money(crime.launderFee)})`, 'up'],
            crime.raid && [
              'Batida policial',
              `apreenderam ${money(crime.confiscated)}${
                crime.seizedStock > 0 ? ` e ${int(crime.seizedStock)} do estoque` : ''
              } · advogado ${money(crime.raidFine)}`,
              'down',
            ],
            crime.bribe > 0 && [
              'Propina',
              crime.bribeReported ? `${money(crime.bribe)} · denunciada` : money(crime.bribe),
              crime.bribeReported ? 'down' : undefined,
            ],
            crime.security > 0 && ['Seguranças', money(crime.security)],
            crime.attack !== null && [
              'Ataque',
              crime.attack.noRivals
                ? 'sem rivais no local'
                : `${plural(crime.attack.wins, 'vitória', 'vitórias')}, ${plural(crime.attack.losses, 'derrota', 'derrotas')}`,
              crime.attack.wins > crime.attack.losses ? 'up' : crime.attack.losses > 0 ? 'down' : undefined,
            ],
            crime.defended + crime.lostDefense > 0 && [
              'Ataques recebidos',
              `defendeu ${crime.defended} · perdeu ${crime.lostDefense}`,
              crime.lostDefense > 0 ? 'down' : 'up',
            ],
            ['Dinheiro sujo no fim', money(crime.dirty), 'strong'],
            [
              'Atenção da polícia',
              `${crime.heatStart} → ${crime.heat}`,
              crime.heat > crime.heatStart ? 'down' : crime.heat < crime.heatStart ? 'up' : undefined,
            ],
          ]}
        />
      )}
      <Section
        title="Caixa e dívida"
        rows={[
          result.setupCost > 0 && ['Investimento inicial', money(-result.setupCost)],
          result.amortization > 0 && ['Parcelas pagas', money(-result.amortization)],
          result.loanReceived > 0 && ['Empréstimo recebido', signedMoney(result.loanReceived)],
          result.investmentReceived > 0 && [
            'Investimento recebido',
            `${signedMoney(result.investmentReceived)} (${share(result.investorStakeAdded)})`,
          ],
          result.emergencyLoan > 0 && ['Empréstimo emergencial', signedMoney(result.emergencyLoan), 'down'],
          ['Caixa', money(result.cash), 'strong'],
          ['Dívida', money(result.debt), result.debt > 0 ? 'down' : undefined],
        ]}
      />
      <Section
        title="Indicadores"
        rows={[
          [
            reputationLabel,
            `${result.reputation} (${signedInt(result.reputationDelta)})${stars ? ` · ★ ${starText(result.reputation)}` : ''}`,
            result.reputationDelta > 0 ? 'up' : result.reputationDelta < 0 ? 'down' : undefined,
          ],
          ['Valuation', money(result.valuation), 'strong'],
          ['Variação do valuation', pct(result.valuationChangePct), valuationTrend === 'flat' ? undefined : valuationTrend],
          ['Participação da equipe', share(result.teamShare)],
          !!row && ['Pontos', points(row.points), 'strong'],
          !!row && ['Posição', `${row.position}º`, 'strong'],
        ]}
      />
    </div>
  )
}

export function ReportBrowser({ history, defaultRound }: { history: RoundRecord[]; defaultRound?: number }) {
  const [round, setRound] = useState(defaultRound ?? history[history.length - 1]?.round ?? 1)
  const record = history.find((h) => h.round === round) ?? history[history.length - 1]
  const [teamId, setTeamId] = useState(record?.ranking[0]?.teamId ?? '')
  if (!record) return <p className="muted">Sem resultados ainda.</p>

  const result = record.results[teamId] ?? record.results[record.ranking[0]?.teamId]
  const row = record.ranking.find((r) => r.teamId === result?.teamId)

  return (
    <div className="stack">
      <div className="fields">
        <label className="field">
          <span className="field-label">Mês</span>
          <select value={record.round} onChange={(e) => setRound(Number(e.target.value))}>
            {history.map((h) => (
              <option key={h.round} value={h.round}>
                Mês {h.round} · {eventLabel(h.event)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Equipe</span>
          <select value={result?.teamId} onChange={(e) => setTeamId(e.target.value)}>
            {record.ranking.map((r) => (
              <option key={r.teamId} value={r.teamId}>
                {r.position}º · {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {result && <MonthReport result={result} row={row} />}
    </div>
  )
}

export function HistoryTable({ history, teamId }: { history: RoundRecord[]; teamId: string }) {
  const { reputationLabel } = useMode()
  const rows = history.filter((h) => h.results[teamId])
  if (!rows.length) return null
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th className="left">Mês</th>
            <th>Receita</th>
            <th>Lucro</th>
            <th>Caixa</th>
            <th>{reputationLabel}</th>
            <th>Valuation</th>
            <th>Pontos</th>
            <th>Posição</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => {
            const r = h.results[teamId]
            const rank = h.ranking.find((x) => x.teamId === teamId)
            return (
              <tr key={h.round}>
                <td className="left">{h.round}</td>
                <td>{money(r.revenue + (r.extraRevenue ?? 0))}</td>
                <td className={r.profit >= 0 ? 'up' : 'down'}>{signedMoney(r.profit)}</td>
                <td>{money(r.cash)}</td>
                <td>{r.reputation}</td>
                <td>{money(r.valuation)}</td>
                <td>{rank ? points(rank.points) : '—'}</td>
                <td>{rank ? `${rank.position}º` : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
