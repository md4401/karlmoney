import { useEffect, useMemo, useState } from 'react'
import {
  AFFINITY,
  BUSINESSES,
  CONSTRUCTION,
  CRIME,
  ECONOMY,
  INSURANCE_COVERAGE,
  LOCATIONS,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  QUALITY_IDS,
  RETAIL,
  SERVICES,
  START_CASH,
  TRANSPORT,
} from '../engine/config'
import { MONTH_NAMES, monthLabel } from '../engine/calendar'
import { dilemmaDef, dilemmaNumbers } from '../engine/dilemmas'
import type { MonthContext } from '../engine/game'
import { modeConfig } from '../engine/modes'
import { previewMonth } from '../engine/preview'
import {
  allowedLocations,
  buildLag,
  defaultDecision,
  devEffortFor,
  frontUpgradeCost,
  harvestLag,
  lastFinancingRound,
  spaceCost,
} from '../engine/rules'
import type { Decision, MonthResult, TeamState } from '../engine/types'
import { clock, int, money, money2, share, signedMoney } from '../lib/format'
import { CommodityPanels } from './modes/CommodityPanels'
import { ConstructionPanels } from './modes/ConstructionPanels'
import { EconomyPanels } from './modes/EconomyPanels'
import { IndustryPanels } from './modes/IndustryPanels'
import { RetailPanels } from './modes/RetailPanels'
import { ServicesPanels } from './modes/ServicesPanels'
import { TourismPanels } from './modes/TourismPanels'
import { TransportPanels } from './modes/TransportPanels'
import { Line, Notice, NumberField, Panel, Segmented } from './ui'

export interface SavedDecision {
  decision: Decision
  by: string | null
  device: string | null
  at: string
}

function level(value: number, low: number, high: number): string {
  return value <= low ? 'baixa' : value <= high ? 'média' : 'alta'
}

const percent = (fraction: number) => `${String(Math.round(fraction * 1000) / 10).replace('.', ',')}%`
const decimal = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

/** Varejo: vendas previstas; a liquidação dá desconto no que sobrou do mês passado, que vende primeiro. */
const retailSales = (units: number, leftover: number, price: number, promo: number, taxRate: number) =>
  Math.round((units - Math.min(units, leftover) * promo) * price * (1 - taxRate))

/** Varejo: os dois meses de maior procura do negócio. */
const bestMonths = (season: number[] | undefined) =>
  season
    ? season
        .map((value, i) => ({ value, i }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 2)
        .map(({ i }) => MONTH_NAMES[i])
        .join(' e ')
    : '—'

const sameTime = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(a && b && Date.parse(a) === Date.parse(b))

interface Props {
  round: number
  team: TeamState | null
  ctx: MonthContext
  initial: Decision
  /** Última decisão gravada por qualquer celular da equipe. */
  saved?: SavedDecision
  deviceId: string
  lastResult?: MonthResult
  /** Grava a decisão e devolve o horário do servidor. */
  onSubmit: (decision: Decision) => Promise<string>
  /** O tempo do mês acabou: não dá mais para enviar. */
  locked?: boolean
  /** Crime: as outras empresas da partida (para contar os rivais do local). */
  others?: TeamState[]
}

export function DecisionForm({
  round,
  team,
  ctx,
  initial,
  saved,
  deviceId,
  lastResult,
  onSubmit,
  locked,
  others = [],
}: Props) {
  const [draft, setDraft] = useState<Decision>(initial)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  // Versão da decisão gravada em que o rascunho se baseia, para perceber envios de outros celulares.
  const [baseAt, setBaseAt] = useState<string | null>(saved?.at ?? null)
  const [dirty, setDirty] = useState(false)
  const [incoming, setIncoming] = useState<SavedDecision | null>(null)

  const preview = useMemo(() => previewMonth(team, draft, round, ctx), [team, draft, round, ctx])
  const decision = preview.decision
  const biz = BUSINESSES[decision.business]
  const mode = modeConfig(ctx.settings.mode)
  const crime = mode.mechanics.crime === true
  const online = mode.mechanics.adAuction === true
  const commodity = mode.mechanics.commodities === true
  const industry = mode.mechanics.industry === true
  const retailMode = mode.mechanics.retail === true
  const servicesMode = mode.mechanics.services === true
  const tourismMode = mode.mechanics.tourism === true
  const transportMode = mode.mechanics.transport === true
  const constructionMode = mode.mechanics.construction === true
  const economyMode = mode.mechanics.economy === true
  const currentFront = team?.front ?? 'nenhuma'
  const rivals = others.filter((t) => t.location === decision.location).length
  const dilemma = ctx.settings.dilemmas && ctx.dilemma !== 'none' ? dilemmaDef(ctx.dilemma, ctx.settings.mode) : null
  const numbers = dilemmaNumbers(biz, team?.valuation ?? START_CASH)
  const customers = team?.customers ?? 0
  // Matéria-prima: o que deve entrar com as vendas do mês, pela cotação de hoje (sem impostos e frete).
  const expectedSales = preview.commodity
    ? Math.round(
        Math.min(decision.sell, preview.commodity.sellable) *
          preview.commodity.open *
          (1 - preview.commodity.freightRate - preview.taxRate),
      )
    : preview.industry
      ? // Indústria: os pedidos do mês passado (ou a procura base no mês 1), até o que houver pronto.
        Math.round(
          Math.min(
            preview.stockAvailable,
            lastResult?.demand ??
              biz.baseDemand * LOCATIONS[decision.location].movement * (AFFINITY[decision.business][decision.location] ?? 1),
          ) *
            decision.price *
            (1 - preview.taxRate),
        )
      : preview.retail
        ? // Varejo: a procura do mês passado corrigida pelo calendário (ou a procura base no mês 1), até o que dá
          // para vender com o estoque do mês.
          retailSales(
            Math.min(
              preview.retail.sellable,
              lastResult?.retail
                ? (lastResult.demand * preview.retail.season) / lastResult.retail.season
                : biz.baseDemand *
                    LOCATIONS[decision.location].movement *
                    (AFFINITY[decision.business][decision.location] ?? 1) *
                    preview.retail.season,
            ),
            preview.retail.leftoverSellable,
            decision.price,
            decision.promo,
            preview.taxRate,
          )
        : 0
  const onlineHint = online
    ? [
        customers > 0
          ? `Devem voltar cerca de ${int(preview.returningCustomers)} dos ${int(customers)} clientes atendidos no mês passado, sem anúncio. Eles também precisam de capacidade${
              biz.hasStock ? ' e estoque' : ''
            }.`
          : 'Todos os clientes deste mês são novos. A partir do próximo, parte dos atendidos volta a comprar sem anúncio.',
        lastResult?.online &&
          (lastResult.decision.marketing > 0 && lastResult.online.newCustomers > 0
            ? `No mês passado vieram ${int(lastResult.online.newCustomers)} clientes novos, e o anúncio custou ${money2(
                lastResult.online.costPerCustomer,
              )} por cliente novo.`
            : `No mês passado vieram ${int(lastResult.online.newCustomers)} clientes novos.`),
        `A plataforma fica com ${percent(preview.platformFeeRate)} das vendas${
          biz.adRevenue ? `, e cada membro rende ${money2(biz.adRevenue)} de anúncios ao canal` : ''
        }.`,
      ]
        .filter(Boolean)
        .join(' ')
    : ''

  useEffect(() => {
    if (!saved || sameTime(saved.at, baseAt)) return
    if (saved.device === deviceId) {
      setBaseAt(saved.at)
      return
    }
    if (!dirty) {
      setDraft(saved.decision)
      setBaseAt(saved.at)
      setFeedback({
        kind: 'ok',
        text: `${saved.by ?? 'Outro celular'} enviou novas decisões às ${clock(saved.at)}. O formulário foi atualizado.`,
      })
    } else {
      setIncoming(saved)
    }
  }, [saved, baseAt, deviceId, dirty])

  function update(patch: Partial<Decision>) {
    setDraft((prev) => ({ ...prev, ...patch }))
    setDirty(true)
    setFeedback(null)
  }

  async function submit() {
    setBusy(true)
    setFeedback(null)
    try {
      const at = await onSubmit(decision)
      setDraft(decision)
      setBaseAt(at)
      setDirty(false)
      setIncoming(null)
      setFeedback({ kind: 'ok', text: `Decisões do mês ${round} enviadas. Dá para alterar até o mês fechar.` })
    } catch (e) {
      setFeedback({ kind: 'error', text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <div className="decision-head">
        <span>Decisões · {monthLabel(ctx.settings, round, 'mês')}</span>
        <span className="hint">{saved ? '✓ enviadas' : 'ainda não enviadas'}</span>
      </div>
      {incoming && (
        <div className="notice info stack-sm">
          <span>
            {incoming.by ?? 'Outro celular'} enviou outras decisões às {clock(incoming.at)} enquanto você editava.
          </span>
          <div className="row">
            <button
              type="button"
              className="btn small"
              onClick={() => {
                setDraft(incoming.decision)
                setBaseAt(incoming.at)
                setDirty(false)
                setIncoming(null)
              }}
            >
              Ver as decisões enviadas
            </button>
            <button
              type="button"
              className="btn small ghost"
              onClick={() => {
                setBaseAt(incoming.at)
                setIncoming(null)
              }}
            >
              Continuar editando
            </button>
          </div>
        </div>
      )}

      {!team && (
        <Panel title="Tipo de negócio">
          <div className="cards">
            {mode.businesses.map((id) => {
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
                    <span>{commodity ? 'Cotação de referência' : 'Preço de referência'}</span>
                    <b>{money2(b.refPrice)}</b>
                    <span>Investimento inicial</span>
                    <b>{money(b.setupCost)}</b>
                    <span>{commodity ? 'Salário por trabalhador' : 'Salário por funcionário'}</span>
                    <b>{money(b.salary)}</b>
                    <span>
                      {commodity ? 'Produz por trabalhador' : industry ? 'Produz por funcionário' : 'Atende por funcionário'}
                    </span>
                    <b>{decimal(b.capacityPerEmployee)}</b>
                    <span>{commodity ? 'Máx. trabalhadores' : 'Máx. funcionários'}</span>
                    <b>{b.maxEmployees}</b>
                    <span>Estoque</span>
                    <b>
                      {!b.hasStock
                        ? 'não tem'
                        : commodity
                          ? `perde ${percent(b.stockLoss)} ao mês`
                          : mode.mechanics.spoilage
                          ? 'estraga no fim do mês'
                          : b.stockLoss >= 0.5
                            ? 'perecível'
                            : 'durável'}
                    </b>
                    {!commodity && (
                      <>
                        <span>Onde</span>
                        <b>{b.deliveryOnly ? 'só delivery' : b.online ? 'online' : 'ponto físico'}</b>
                      </>
                    )}
                    {mode.mechanics.deliveryApps && !b.deliveryOnly && (
                      <>
                        <span>Força nos apps</span>
                        <b>×{decimal(b.appAffinity ?? 1)}</b>
                      </>
                    )}
                    {mode.mechanics.development && b.devEffort !== undefined && (
                      <>
                        <span>Fica pronto com</span>
                        <b>{devEffortFor(b, ctx.settings.rounds, ctx.settings.mode)} pessoas-mês</b>
                      </>
                    )}
                    {mode.mechanics.subscriptions && b.churn !== undefined && (
                      <>
                        <span>Cancelam por mês</span>
                        <b>{percent(b.churn)}</b>
                      </>
                    )}
                    {online && (
                      <>
                        <span>Taxa da plataforma</span>
                        <b>{percent(b.platformFee ?? 0)}</b>
                        <span>Clientes que voltam</span>
                        <b>{percent(b.repeatRate ?? 0)}</b>
                        <span>Procura sem anúncio</span>
                        <b>{level(b.organicReach ?? 0.3, 0.25, 0.5)}</b>
                      </>
                    )}
                    {commodity && (
                      <>
                        <span>Fica pronto em</span>
                        <b>
                          {harvestLag(b, ctx.settings.rounds)} {harvestLag(b, ctx.settings.rounds) === 1 ? 'mês' : 'meses'}
                        </b>
                        <span>Armazenagem</span>
                        <b>{money2(b.storageCost ?? 0)} ao mês</b>
                        <span>Oscilação da cotação</span>
                        <b>±{percent(b.volatility)} ao mês</b>
                      </>
                    )}
                    {industry && (
                      <>
                        <span>Matéria-prima por unidade</span>
                        <b>{money2(b.rawCost ?? 0)}</b>
                        <span>Máquina nova</span>
                        <b>
                          {money(b.machinePrice ?? 0)} · produz {int(b.machineOutput ?? 0)}
                        </b>
                        <span>Começa com</span>
                        <b>
                          {b.startMachines ?? 1} {(b.startMachines ?? 1) === 1 ? 'máquina' : 'máquinas'}
                        </b>
                      </>
                    )}
                    {retailMode && (
                      <>
                        <span>Margem da mercadoria</span>
                        <b>{percent(1 - b.unitCost / b.refPrice)}</b>
                        <span>Estoque parado perde</span>
                        <b>{percent(b.agingLoss ?? 0)} ao mês</b>
                        <span>Melhores meses</span>
                        <b>{bestMonths(b.season)}</b>
                      </>
                    )}
                    {servicesMode && (
                      <>
                        <span>Viram mensalistas</span>
                        <b>{percent(b.memberShare ?? 0)}</b>
                        <span>Mensalistas cancelam</span>
                        <b>{percent(b.churn ?? 0)} ao mês</b>
                      </>
                    )}
                    {tourismMode && (
                      <>
                        <span>Reservam antes</span>
                        <b>{percent(b.bookingShare ?? 0)}</b>
                        <span>Melhores meses</span>
                        <b>{bestMonths(b.season)}</b>
                      </>
                    )}
                    {economyMode && (
                      <>
                        <span>Vende</span>
                        <b>{b.chainOutput ? `${ECONOMY.label[b.chainOutput]} para as equipes` : 'para os clientes'}</b>
                        <span>Compra</span>
                        <b>
                          {b.chainInput
                            ? `${ECONOMY.label[b.chainInput]} (${money2(ECONOMY.reference[b.chainInput])} de referência)`
                            : 'nada: produz do zero'}
                        </b>
                        <span>Produz por funcionário</span>
                        <b>{int(b.capacityPerEmployee)} ao mês</b>
                      </>
                    )}
                    {constructionMode &&
                      (b.buildMonths ? (
                        <>
                          <span>Obra fica pronta em</span>
                          <b>
                            {buildLag(b, ctx.settings.rounds)} {buildLag(b, ctx.settings.rounds) === 1 ? 'mês' : 'meses'}
                          </b>
                          <span>Começa com</span>
                          <b>{int(b.startHomes ?? 0)} casas prontas</b>
                          <span>Casa pronta parada custa</span>
                          <b>{money(b.holdingCost ?? 0)} ao mês</b>
                        </>
                      ) : b.propertyPrice ? (
                        <>
                          <span>Imóvel custa</span>
                          <b>{money(b.propertyPrice)}</b>
                          <span>Começa com</span>
                          <b>{int(b.startProperties ?? 0)} imóveis</b>
                          <span>Inquilinos saem</span>
                          <b>{percent(b.churn ?? 0)} ao mês</b>
                        </>
                      ) : b.adminFee ? (
                        <>
                          <span>Contratos de administração</span>
                          <b>começa com {int(b.startPortfolio ?? 0)}</b>
                          <span>Cada contrato paga</span>
                          <b>{money(b.adminFee)} ao mês</b>
                          <span>Vendas que viram contrato</span>
                          <b>{percent(b.memberShare ?? 0)}</b>
                        </>
                      ) : (
                        <>
                          <span>Juros afastam clientes</span>
                          <b>{level(b.rateDemand ?? 0, 0.6, 1.2)}</b>
                        </>
                      ))}
                    {transportMode &&
                      (b.ridesPerDriver ? (
                        <>
                          <span>Motoristas parceiros</span>
                          <b>começa com {int(b.startDrivers ?? 0)}</b>
                          <span>Corridas por motorista</span>
                          <b>até {int(b.ridesPerDriver)} ao mês</b>
                          <span>Combustível</span>
                          <b>pago pelos motoristas</b>
                        </>
                      ) : (
                        <>
                          <span>Começa com</span>
                          <b>
                            {int(b.startVehicles ?? 0)} {b.vehicleLabel?.[1]} com {TRANSPORT.startAge} meses de uso
                          </b>
                          <span>Veículo novo</span>
                          <b>
                            {money(b.vehiclePrice ?? 0)} · faz {int(b.vehicleTrips ?? 0)}
                          </b>
                          <span>Combustível</span>
                          <b>
                            {(b.fuelPerUnit ?? 0) > 0
                              ? `${decimal(b.fuelPerUnit ?? 0)} ${(b.fuelPerUnit ?? 0) < 2 ? 'litro' : 'litros'} por ${b.unitLabel.replace(
                                  /s$/,
                                  '',
                                )}`
                              : 'pago pelo cliente'}
                          </b>
                        </>
                      ))}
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
                  {commodity ? (
                    <>
                      <span>Produtividade</span>
                      <b>×{decimal(AFFINITY[decision.business][id] ?? 0)}</b>
                      <span>{biz.spaceLabel}</span>
                      <b>{money(spaceCost(biz, loc))}</b>
                      <span>Frete</span>
                      <b>{percent(loc.freightRate ?? 0)} das vendas</b>
                    </>
                  ) : (
                    <>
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
                      {loc.taxAdd !== undefined && (
                        <>
                          <span>Impostos</span>
                          <b>{Math.round(loc.taxAdd * 100)} pontos</b>
                        </>
                      )}
                      {loc.inputCost !== undefined && (
                        <>
                          <span>Matéria-prima</span>
                          <b>{Math.round((loc.inputCost - 1) * 100)}%</b>
                        </>
                      )}
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </Panel>

      {dilemma && (
        <Panel title="Dilema do mês" className="dilemma-panel">
          <h4 className="dilemma-title">{dilemma.label}</h4>
          <p className="dilemma-text">{dilemma.text(numbers, biz)}</p>
          <Segmented
            value={decision.dilemma}
            options={[
              ['accept', dilemma.acceptLabel],
              ['decline', dilemma.declineLabel],
            ]}
            onChange={(choice) => update({ dilemma: choice })}
          />
        </Panel>
      )}

      {commodity ? (
        <CommodityPanels
          round={round}
          rounds={ctx.settings.rounds}
          draft={draft}
          decision={decision}
          preview={preview}
          lastResult={lastResult}
          update={update}
        />
      ) : (
      <Panel title="Operação do mês">
        {lastResult && (
          <p className="hint mono last-month">
            Mês {lastResult.round}: procuraram {int(lastResult.demand)} · atendidos {int(lastResult.served)} · não
            atendidos {int(lastResult.unserved)}
            {lastResult.food?.wasted ? ` · estragaram ${int(lastResult.food.wasted)}` : ''}
            {lastResult.tech && lastResult.tech.subscribers > 0
              ? ` · assinantes ${int(lastResult.tech.subscribers)} (cancelaram ${int(lastResult.tech.cancelled)})`
              : ''}
            {lastResult.crime ? ` · atenção ${lastResult.crime.heat}${lastResult.crime.raid ? ' · teve batida' : ''}` : ''}
            {lastResult.online ? ` · voltaram ${int(lastResult.online.returning)}` : ''}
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
          <Segmented
            label="Qualidade"
            value={decision.quality}
            options={QUALITY_IDS.map((q) => [q, QUALITY[q].label])}
            onChange={(quality) => update({ quality })}
            hint={`Custo ×${decimal(
              // Varejo: entre marcas, a diferença de custo é menor.
              retailMode
                ? 1 + (QUALITY[decision.quality].costMult - 1) * RETAIL.qualityCost
                : QUALITY[decision.quality].costMult,
            )} · capacidade de atendimento ×${decimal(QUALITY[decision.quality].capacityMult)}${
              // Serviços: profissionais premium ganham mais.
              servicesMode
                ? ` · salários ×${decimal(SERVICES.qualitySalary[decision.quality])}`
                : // Transporte: a qualidade muda também o combustível, os salários e o desgaste da frota.
                  transportMode
                  ? ` · combustível ×${decimal(QUALITY[decision.quality].costMult)} · salários ×${decimal(
                      TRANSPORT.qualitySalary[decision.quality],
                    )} · desgaste ×${decimal(TRANSPORT.qualityWear[decision.quality])}`
                  : // Construção: acabamento melhor custa mais na obra, pede equipe mais cara e segura mais inquilinos.
                    constructionMode
                    ? ` · salários ×${decimal(CONSTRUCTION.qualitySalary[decision.quality])}${
                        biz.buildMonths
                          ? ` · acabamento ×${decimal(
                              1 + (QUALITY[decision.quality].costMult - 1) * (biz.qualityCostSpread ?? 1),
                            )}`
                          : ''
                      }${biz.churn ? ` · saídas ×${decimal(CONSTRUCTION.qualityChurn[decision.quality])}` : ''}`
                    : ''
            }`}
          />
          <NumberField
            label="Funcionários"
            step={1}
            value={draft.employees}
            onChange={(employees) => update({ employees })}
            hint={`Capacidade: ${
              // Construtora: a equipe não atende clientes, toca as casas em obra.
              preview.construction?.builder
                ? `${int(preview.construction.builder.capacity)} casas em obra`
                : `${int(preview.capacity)} ${biz.unitLabel}`
            } · máx. ${biz.maxEmployees} funcionários${
              preview.monthsToLaunch > 0 ? ' · cada um soma 1 pessoa-mês ao produto' : ''
            }`}
          />
          {biz.hasStock && (
            <NumberField
              label={
                industry
                  ? 'Comprar matéria-prima (unidades)'
                  : retailMode
                    ? `Comprar mercadoria (${biz.unitLabel})`
                    : mode.mechanics.spoilage
                    ? 'Comprar comida (porções)'
                    : 'Comprar estoque (unidades)'
              }
              step={50}
              value={draft.stock}
              onChange={(stock) => update({ stock })}
              hint={
                preview.industry
                  ? `Em estoque: ${int(preview.industry.rawStock)} · ${money2(preview.industry.rawPrice)} cada${
                      preview.industry.bulkDiscount > 0 ? ` (${percent(preview.industry.bulkDiscount)} de desconto)` : ''
                    } · cada unidade produzida gasta 1`
                  : preview.retail
                  ? `Sobrou: ${int(preview.retail.stockUnits)} (vende primeiro) · a loja vende até ${percent(
                      preview.retail.sellThrough,
                    )} do que tem: até ${int(preview.retail.sellable)} ${biz.unitLabel} · ${money2(
                      preview.retail.unitCost,
                    )} cada`
                  : mode.mechanics.spoilage
                  ? `Estraga no fim do mês: compre perto da procura · ${money2(
                      biz.unitCost * QUALITY[decision.quality].costMult,
                    )} cada`
                  : `Sobrou: ${int(team?.stockUnits ?? 0)} · disponível: ${int(preview.stockAvailable)} · ${money2(
                      biz.unitCost * QUALITY[decision.quality].costMult,
                    )} cada`
              }
            />
          )}
          <NumberField
            label={online ? 'Anúncios' : 'Marketing'}
            prefix="R$"
            step={500}
            value={draft.marketing}
            onChange={(marketing) => update({ marketing })}
            hint={
              !online
                ? undefined
                : lastResult?.online
                  ? `No mês passado os anúncios custaram ×${decimal(lastResult.online.adIndex)} do normal: as empresas gastaram ${money(
                      lastResult.online.adSpend,
                    )} em média.`
                  : 'Os anúncios ficam mais caros quando as empresas gastam mais com eles, em média.'
            }
          />
        </div>
      </Panel>
      )}

      {industry && (
        <IndustryPanels draft={draft} decision={decision} preview={preview} lastResult={lastResult} update={update} />
      )}

      {retailMode && (
        <RetailPanels draft={draft} decision={decision} preview={preview} lastResult={lastResult} update={update} />
      )}

      {servicesMode && (
        <ServicesPanels decision={decision} preview={preview} lastResult={lastResult} update={update} />
      )}

      {tourismMode && (
        <TourismPanels draft={draft} decision={decision} preview={preview} lastResult={lastResult} update={update} />
      )}

      {transportMode && (
        <TransportPanels draft={draft} decision={decision} preview={preview} lastResult={lastResult} update={update} />
      )}

      {economyMode && (
        <EconomyPanels
          round={round}
          rounds={ctx.settings.rounds}
          draft={draft}
          decision={decision}
          preview={preview}
          lastResult={lastResult}
          update={update}
        />
      )}

      {constructionMode && (
        <ConstructionPanels
          round={round}
          rounds={ctx.settings.rounds}
          draft={draft}
          decision={decision}
          preview={preview}
          lastResult={lastResult}
          update={update}
        />
      )}

      {online && (
        <Panel title="Clientes e anúncios">
          <p className="hint">{onlineHint}</p>
        </Panel>
      )}

      {crime && (
        <Panel title="Polícia" right={<span className="hint">Atenção {int(preview.heat)}/100</span>}>
          <div
            className={`heat-bar ${preview.heat >= 60 ? 'danger' : preview.heat >= 35 ? 'warn' : ''}`}
            aria-hidden
          >
            <i style={{ width: `${preview.heat}%` }} />
          </div>
          <p className="hint">
            Chance de batida neste mês: {percent(preview.raidChance)}. Na batida, a capacidade cai 30%, a polícia leva{' '}
            {percent(preview.seizeShare)} do dinheiro sujo que não foi lavado e do estoque, o advogado custa{' '}
            {money(CRIME.raidLawyer)} e o respeito cai 5. Negócio grande, divulgação e ataques aumentam a atenção.
          </p>
          <div className="fields">
            <NumberField
              label="Propina"
              prefix="R$"
              step={500}
              value={draft.bribe}
              onChange={(bribe) => update({ bribe })}
              hint={
                decision.bribe > 0
                  ? `Tira ${int(preview.bribeHeat)} de atenção · risco de denúncia ${percent(preview.bribeRisk)} (atenção +${CRIME.reportHeat} e respeito −3)`
                  : `Cada ${money(CRIME.bribePerHeat)} tira 1 de atenção; quanto maior a propina, maior o risco de denúncia.`
              }
            />
            <NumberField
              label="Seguranças"
              prefix="R$"
              step={1000}
              value={draft.security}
              onChange={(security) => update({ security })}
              hint={`Cada ${money(CRIME.securityStep)} reduz a apreensão em 5 pontos (até 20%) e ajuda a vencer ataques e defesas.`}
            />
          </div>
        </Panel>
      )}

      {crime && (
        <Panel title="Dinheiro sujo" right={<span className="hint">{money(preview.dirtyCash)} sujos</span>}>
          <p className="hint">
            O lucro do crime vira dinheiro sujo: não entra no caixa nem nos pontos até ser lavado e vale metade no
            valuation. Prejuízo sai do caixa limpo.
          </p>
          <div className="field">
            <span className="field-label">Empresa de fachada</span>
            <div className="cards">
              {CRIME.frontOrder.map((id) => {
                const f = CRIME.fronts[id]
                const below = CRIME.frontOrder.indexOf(id) < CRIME.frontOrder.indexOf(currentFront)
                return (
                  <button
                    type="button"
                    key={id}
                    className={`card-option ${decision.front === id ? 'active' : ''}`}
                    disabled={below}
                    onClick={() => update({ front: id })}
                  >
                    <strong>{f.label}</strong>
                    <span className="kv">
                      <span>Lava por mês</span>
                      <b>até {money(f.capacity)}</b>
                      <span>Taxa</span>
                      <b>{percent(f.fee)}</b>
                      <span>Custo</span>
                      <b>{id === currentFront ? 'a sua' : below ? '—' : money(frontUpgradeCost(currentFront, id))}</b>
                    </span>
                  </button>
                )
              })}
            </div>
            <span className="hint">Trocar vende a fachada antiga pela metade do preço. Não dá para voltar a uma menor.</span>
          </div>
          <NumberField
            label="Lavar neste mês"
            prefix="R$"
            step={1000}
            value={draft.launder}
            onChange={(launder) => update({ launder })}
            hint={`Até ${money(preview.launderCapacity)} por mês · taxa de ${percent(preview.launderFeeRate)}: R$ 10.000 lavados viram ${money(
              Math.round(10_000 * (1 - preview.launderFeeRate)),
            )} no caixa. Conta o dinheiro sujo depois do lucro do mês.`}
          />
        </Panel>
      )}

      {crime && (
        <Panel title="Território">
          <Segmented
            value={decision.attack ? 'yes' : 'no'}
            options={[
              ['no', 'Ficar na paz'],
              ['yes', 'Atacar os rivais'],
            ]}
            onChange={(v) => update({ attack: v === 'yes' })}
            hint={
              rivals === 0
                ? 'Nenhuma empresa conhecida no local escolhido. Sem rivais, o ataque não acontece e não custa nada.'
                : `${rivals} ${rivals === 1 ? 'empresa' : 'empresas'} no local escolhido. Ataque: ${money(CRIME.attackCost)} e atenção +${CRIME.attackHeat}. Contra cada rival, a chance de vencer começa em 50% e sobe com seguranças e respeito a mais que o dele (de 20% a 80%). Vencer: procura +12% por rival (até +36%) e respeito +3; o rival perde 25% da procura. Perder: respeito −4.`
            }
          />
        </Panel>
      )}

      {preview.devEffort > 0 && (
        <Panel
          title="Produto"
          right={
            <span className="hint">
              {int(preview.devProgress)}/{int(preview.devEffort)} pessoas-mês
            </span>
          }
        >
          <div className="dev-progress" aria-hidden>
            <i style={{ width: `${(100 * preview.devProgress) / preview.devEffort}%` }} />
          </div>
          <p className="hint">
            {preview.monthsToLaunch === 0
              ? 'Produto pronto: já está vendendo.'
              : `Em desenvolvimento: sem vendas até ficar pronto. Cada funcionário soma 1 pessoa-mês; com ${
                  decision.employees
                } ${decision.employees === 1 ? 'funcionário' : 'funcionários'}, fica pronto ${
                  preview.monthsToLaunch === 1 ? 'no fim deste mês e vende no próximo' : `em ${preview.monthsToLaunch} meses`
                }. Metade dos salários desse trabalho vira valor do produto.`}
          </p>
        </Panel>
      )}

      {preview.churnRate > 0 && preview.monthsToLaunch === 0 && (
        <Panel title="Assinantes">
          <p className="hint">
            O mês começa com {int(preview.subscribers)} assinantes, e cerca de {percent(preview.churnRate)} devem cancelar
            (≈ {int(Math.round(preview.subscribers * preview.churnRate))}). Cancelam mais com preço alto, qualidade
            econômica e reputação baixa. Assinantes antigos e novos precisam de capacidade: {int(preview.capacity)}. O
            mercado comporta cerca de {int(biz.marketSize ?? 0)}: perto disso, entram poucos novos.
          </p>
        </Panel>
      )}

      {mode.mechanics.deliveryApps && (
        <Panel title="Apps de entrega">
          {biz.deliveryOnly ? (
            <p className="hint">
              A cozinha vende só pelos apps: eles ficam com {percent(preview.appFeeRate)} de todas as vendas. Com a sua
              avaliação atual, a procura fica ×{decimal(preview.appBoost)}.
            </p>
          ) : (
            <Segmented
              value={decision.apps ? 'yes' : 'no'}
              options={[
                ['yes', 'Vender pelos apps'],
                ['no', 'Só no balcão'],
              ]}
              onChange={(v) => update({ apps: v === 'yes' })}
              hint={`Com a sua avaliação atual: procura +${percent(preview.appBoost - 1)}. Os apps ficam com ${percent(
                preview.appFeeRate,
              )} das vendas feitas por eles (cerca de ${percent((preview.appBoost - 1) / preview.appBoost)} das suas vendas).`}
            />
          )}
        </Panel>
      )}

      {round <= lastFinancingRound(ctx.settings.rounds) && (
        <Panel title="Financiamento (opcional)">
          <div className="fields">
            <NumberField
              label="Empréstimo bancário"
              prefix="R$"
              step={1000}
              value={draft.loan}
              onChange={(loan) => update({ loan })}
              hint={`Máx. ${money(preview.maxLoan)} · juros ${percent(preview.bankRate)} ao mês · parcelas até o mês ${ctx.settings.rounds}`}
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

      {ctx.settings.luck && !crime && (
        <Panel title="Seguro contra imprevistos">
          <Segmented
            value={decision.insurance ? 'yes' : 'no'}
            options={[
              ['yes', `Contratar (${money(preview.insurancePremium)})`],
              ['no', 'Sem seguro'],
            ]}
            onChange={(v) => update({ insurance: v === 'yes' })}
            hint={`Cobre ${percent(INSURANCE_COVERAGE)} do prejuízo com equipamento quebrado e furto no estoque${
              commodity ? ` e ${percent(INSURANCE_COVERAGE)} da produção que o clima levar (pela cotação do mês)` : ''
            }${transportMode ? '; não cobre as quebras dos veículos, que vêm do desgaste' : ''}. Vale só para este mês.`}
          />
        </Panel>
      )}

      <Panel title="Previsão de gastos do mês" className="preview">
        <dl>
          {preview.setupCost > 0 && <Line label="Investimento inicial" value={money(-preview.setupCost)} />}
          <Line label={biz.spaceLabel} value={money(-preview.rent)} />
          <Line label="Salários" value={money(-preview.salaries)} />
          {biz.hasStock ? (
            <Line
              label={
                commodity
                  ? 'Insumos da produção'
                  : industry
                    ? 'Matéria-prima e energia'
                    : mode.mechanics.spoilage
                      ? 'Compra de comida'
                      : retailMode
                        ? 'Compra de mercadoria'
                        : 'Compra de estoque'
              }
              value={money(-preview.goods)}
            />
          ) : (
            <Line
              label={
                preview.transport?.fleet
                  ? `Custo por ${biz.unitLabel.replace(/s$/, '')} (com combustível)`
                  : preview.construction?.builder
                    ? 'Custo de cada casa'
                    : preview.construction?.rental
                      ? 'Manutenção de cada imóvel'
                      : preview.economy && !preview.economy.consumer
                        ? `Custo de produção por ${biz.unitLabel.replace(/s$/, '')}`
                        : 'Custo por cliente atendido'
              }
              value={money2(preview.variableCostPerUnit)}
            />
          )}
          {!commodity && <Line label={online ? 'Anúncios' : 'Marketing'} value={money(-preview.marketing)} />}
          {preview.interest + preview.amortization > 0 && (
            <Line label="Parcelas e juros" value={money(-(preview.interest + preview.amortization))} />
          )}
          {preview.relocationFee > 0 && <Line label="Troca de local" value={money(-preview.relocationFee)} />}
          {preview.insuranceCost > 0 && <Line label="Seguro" value={money(-preview.insuranceCost)} />}
          {preview.dilemmaCost > 0 && <Line label={`Dilema: ${dilemma?.label}`} value={money(-preview.dilemmaCost)} />}
          {preview.crimeCosts > 0 && <Line label="Propina, seguranças e ataque" value={money(-preview.crimeCosts)} />}
          {preview.frontCost > 0 && <Line label="Empresa de fachada" value={money(-preview.frontCost)} />}
          {preview.industry && preview.industry.machineSpend !== 0 && (
            <Line
              label={preview.industry.machineSpend > 0 ? 'Máquinas novas' : 'Venda de máquinas usadas'}
              value={money(-preview.industry.machineSpend)}
            />
          )}
          {preview.transport?.fleet && preview.transport.fleet.purchase > 0 && (
            <Line label="Veículos novos" value={money(-preview.transport.fleet.purchase)} />
          )}
          {preview.transport?.fleet && preview.transport.fleet.saleValue > 0 && (
            <Line label="Venda de veículos usados" value={signedMoney(preview.transport.fleet.saleValue)} tone="up" />
          )}
          {preview.transport?.fleet && preview.transport.fleet.maintenanceCost > 0 && (
            <Line label="Manutenção da frota" value={money(-preview.transport.fleet.maintenanceCost)} />
          )}
          {preview.construction?.builder && preview.construction.builder.buildSpend > 0 && (
            <Line
              label="Obras do mês (fora o financiado)"
              value={money(-(preview.construction.builder.buildSpend - preview.construction.builder.financed))}
            />
          )}
          {preview.construction?.rental && preview.construction.rental.purchaseCash > 0 && (
            <Line label="Imóveis novos (fora o financiado)" value={money(-preview.construction.rental.purchaseCash)} />
          )}
          {preview.construction?.rental && preview.construction.rental.saleValue > 0 && (
            <>
              <Line label="Venda de imóveis" value={signedMoney(preview.construction.rental.saleValue)} tone="up" />
              <Line label="Custo da venda e quitação" value={money(-(preview.construction.rental.saleCost + preview.construction.rental.payoff))} />
            </>
          )}
          {preview.construction?.rental &&
            preview.construction.rental.interest + preview.construction.rental.amortization > 0 && (
              <Line
                label="Parcelas do financiamento"
                value={money(-(preview.construction.rental.interest + preview.construction.rental.amortization))}
              />
            )}
          {preview.construction?.builder && preview.construction.builder.interest > 0 && (
            <Line label="Juros do financiamento" value={money(-preview.construction.builder.interest)} />
          )}
          {preview.economy && preview.economy.purchaseMax > 0 && (
            <Line
              label={`Compra de ${preview.economy.inputLabel} (chega no mês que vem)`}
              value={money(-preview.economy.purchaseMax)}
            />
          )}
          <Line total label="Total de gastos" value={money(-preview.totalSpend)} />
          <Line label="Caixa atual" value={money(preview.cashNow)} />
          {preview.inflow > 0 && <Line label="Dinheiro que entra" value={signedMoney(preview.inflow)} tone="up" />}
          <Line
            total
            label="Caixa antes das vendas"
            value={money(preview.cashAfterSpend)}
            tone={preview.cashAfterSpend < 0 ? 'down' : undefined}
          />
          {(preview.commodity || preview.industry || preview.retail) && (
            <Line
              label={
                preview.commodity
                  ? 'Vendas previstas pela cotação de hoje'
                  : preview.retail
                    ? 'Vendas previstas (procura do mês passado com o calendário)'
                    : 'Vendas previstas (se os pedidos se repetirem)'
              }
              value={signedMoney(expectedSales)}
              tone="up"
            />
          )}
        </dl>
        {crime ? (
          <p className="hint">
            Os valores já consideram os eventos do mês. No crime não há impostos: o lucro vira dinheiro sujo e o
            prejuízo sai do caixa limpo{biz.hasStock ? '' : '; sobre as vendas ainda há o custo por cliente atendido'}.
          </p>
        ) : (
          <p className="hint">
            Os valores já consideram os eventos do mês. Sobre a receita: impostos de {percent(preview.taxRate)}
            {biz.hasStock ? '' : ' + custo por cliente atendido'}
            {preview.appShare > 0 ? ` + taxa de ${percent(preview.appFeeRate)} sobre as vendas feitas pelos apps` : ''}
            {preview.platformFeeRate > 0 ? ` + taxa da plataforma de ${percent(preview.platformFeeRate)}` : ''}
            {preview.commodity
              ? ` + frete de ${percent(preview.commodity.freightRate)} do que vender + armazenagem do que sobrar no estoque`
              : ''}
            .
          </p>
        )}
        {preview.cashAfterSpend + expectedSales < 0 && (
          <p className="hint warn">Caixa negativo no fim do mês vira empréstimo emergencial com juros de 8% ao mês.</p>
        )}
      </Panel>

      <div className="sticky-submit">
        {feedback && <Notice kind={feedback.kind}>{feedback.text}</Notice>}
        {locked && <Notice kind="error">O tempo acabou: as decisões estão travadas até o mês fechar.</Notice>}
        <button type="button" className="btn primary block" disabled={busy || locked} onClick={submit}>
          {busy ? 'Enviando…' : saved ? `Atualizar decisões do mês ${round}` : `Enviar decisões do mês ${round}`}
        </button>
      </div>
    </div>
  )
}
