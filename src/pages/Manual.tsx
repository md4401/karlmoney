import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Panel, Segmented, Shell } from '../components/ui'
import { BOT_LEVELS, BOT_LEVEL_IDS } from '../engine/bots'
import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  CITY_BASE_TEAMS,
  COMMODITY,
  CONSTRUCTION,
  CRIME,
  CROSS_TYPE_FLOOR,
  CROSS_TYPE_PENALTY,
  DELIVERY_APPS,
  DEPRECIATION,
  ECONOMY,
  EMERGENCY_RATE,
  FIRST_DILEMMA_ROUND,
  FOOD_PAIR_PENALTY,
  INDUSTRY,
  INSURANCE_COVERAGE,
  DURATION_PRESETS,
  INTENSITY,
  LOCATIONS,
  LOCATION_IDS,
  MAX_BANK_DEBT,
  MAX_DEVICES,
  MAX_INVESTOR_STAKE,
  MAX_TEAMS,
  MIN_TEAMS,
  MKT_CARRYOVER,
  ONLINE,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  QUALITY_IDS,
  MAX_ROUNDS,
  MIN_ROUNDS,
  PACE,
  RAMP_MAX_MONTHS,
  REPUTATION_RULES,
  RETAIL,
  RETAIL_DATES,
  SAME_TYPE_GROWTH,
  SCORE_WEIGHTS,
  SERVICES,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
  TECH,
  TOURISM,
  TOURISM_DATES,
  TRANSPORT,
} from '../engine/config'
import { MONTH_NAMES } from '../engine/calendar'
import { dilemmaDef } from '../engine/dilemmas'
import { EVENTS } from '../engine/events'
import { LUCK_IDS, luckInfo } from '../engine/luck'
import { MODES, MODE_IDS } from '../engine/modes'
import { insurancePremium } from '../engine/rules'
import type { BotLevel, BusinessId, Intensity, ModeId } from '../engine/types'
import { int, money, money2 } from '../lib/format'
import { INDEX_BASE, IPO_PRICE, SHARES } from '../lib/market'

const pct = (x: number) => `${Math.round(x * 100)}%`
const num = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',')
const PROS_CONS: Record<BusinessId, [string, string]> = {
  cafeteria: ['Margem boa e cliente que volta sempre', 'Depende muito do local; estoque estraga'],
  food_truck: ['Abrir e trocar de local custa pouco', 'No máximo 4 funcionários; sofre com chuva'],
  loja: ['Venda de valor alto; estoque não estraga', 'Estoque caro; depende de um bom local'],
  academia: ['Mensalidade estável, sem estoque', 'Investimento alto e demora a encher'],
  ecommerce: ['Sem aluguel, vende para todo lugar', 'Depende muito de marketing'],
  startup: ['Receita cresce muito com o tempo', 'Começa pequena e oscila bastante'],
  lanchonete: ['Muito movimento perto da universidade e do centro', 'Margem apertada; comida que sobra estraga'],
  pizzaria: ['A que mais ganha com os apps de entrega', 'A taxa dos apps come a margem'],
  restaurante: ['Preço alto e cliente que paga pela qualidade', 'Investimento e aluguel altos; demora a encher'],
  padaria: ['Cliente do bairro volta todo dia', 'Preço baixo: precisa vender muito'],
  dark_kitchen: ['Sem salão e sem aluguel de ponto', 'Depende da avaliação e paga a taxa dos apps em tudo'],
  app: ['Assinantes ficam e a receita cresce todo mês', 'Precisa ficar pronto antes de vender; há cancelamentos'],
  saas: ['Cada empresa paga caro e quase não cancela', 'Salários altos e poucas empresas novas por mês'],
  games: ['Lançamento com procura extra e margem boa', 'Mais tempo de desenvolvimento; vendas oscilam muito'],
  eletronicos: ['Venda de valor alto; estoque quase não perde valor', 'Mercadoria cara e margem apertada'],
  assistencia: ['Sem estoque e com cliente fiel no bairro', 'Cresce devagar no começo'],
  trafico: ['Margem alta e muita procura na vida noturna', 'Chama muita atenção da polícia'],
  cassino: ['Apostador gasta muito no bairro nobre', 'Investimento e aluguel altos'],
  bar_clandestino: ['Chama pouca atenção da polícia', 'Margem menor; bebida que sobra estraga'],
  contrabando: ['Mercadoria procurada no porto e na fronteira', 'Estoque caro e atenção alta'],
  agiotagem: ['Sem estoque e com cliente que volta', 'Calotes custam caro'],
  desmanche: ['Cada carro vale muito', 'Poucos carros por funcionário'],
  loja_virtual: ['Margem boa e clientes que voltam', 'Quase todo cliente novo vem de anúncio'],
  marketplace: ['A plataforma traz compradores sem anúncio', 'Taxa alta e cliente que compara preço'],
  curso_online: ['Sem estoque e com margem alta', 'Começa devagar e pouca gente compra de novo'],
  canal_videos: ['Membros ficam e ainda rendem anúncios', 'Começa pequeno e a plataforma fica com 30%'],
  dropshipping: ['Investimento baixo e sem estoque', 'Margem apertada; entrega demorada tira avaliação'],
  graos: ['Muita produção por trabalhador no Centro-Oeste', 'Leva 2 meses e sofre com seca e praga'],
  cafe: ['Cotação que dispara com geada', 'A cotação que mais oscila'],
  gado: ['Cada boi vale muito e a cotação oscila pouco', 'Insumo caro e 2 meses de engorda'],
  mineradora: ['Pronto em 1 mês e sem perda no estoque', 'Salários altos e cotação que depende da China'],
  madeireira: ['Cotação estável e estoque que quase não perde', 'Leva 2 meses e tem fiscalização ambiental'],
  pesca: ['Pronto em 1 mês e investimento baixo', 'Perde 25% do estoque por mês: não dá para guardar'],
  fabrica_roupas: ['Máquinas baratas e muito pedido perto da capital', 'Importados baratos apertam a margem'],
  fabrica_moveis: ['Cada móvel vale muito, e o interior é bom lugar', 'Pouca produção por funcionário'],
  fabrica_bebidas: ['Uma máquina produz muito, e o verão ajuda', 'Máquina cara e estoque que perde 3% ao mês'],
  fabrica_alimentos: ['Pedidos estáveis o ano todo', 'Matéria-prima e produtos prontos que estragam'],
  supermercado: ['Procura estável e Natal forte', 'Margem baixa e perecíveis que estragam'],
  farmacia: ['Vende o ano todo, mais no inverno', 'Aluguel e salários pesam na margem'],
  loja_roupas: ['Margem alta, Natal e Dia das Mães fortes', 'Coleção parada perde valor rápido'],
  papelaria: ['Volta às aulas enche a loja', 'Meses fracos no meio do ano'],
  material_construcao: ['Estoque quase não perde valor', 'Investimento alto e meses de chuva fracos'],
  salao: ['Aluguel baixo e procura estável', 'Poucos clientes viram mensalistas'],
  estudio_fitness: ['Mensalistas fiéis e custo baixo por aluno', 'Investimento inicial alto'],
  oficina: ['Cada atendimento vale muito', 'Quase ninguém vira mensalista'],
  escola_idiomas: ['Alunos ficam meses e cancelam pouco', 'Professores caros'],
  clinica: ['Preço alto por paciente', 'Salários e investimento altos'],
  limpeza: ['Contratos longos e abertura barata', 'Cada funcionário atende poucos contratos'],
  hotel: ['Reservas garantem boa parte do mês', 'Aluguel e investimento altos'],
  pousada: ['Muito procurada na serra e na praia', 'Temporada forte e baixa temporada fraca'],
  agencia_viagens: ['Abertura barata e muitos clientes reservam', 'Margem pequena em cada pacote'],
  bar: ['Muitos clientes e pouca reserva a gerir', 'Preço baixo e procura que cai no inverno'],
  casa_shows: ['Ingressos vendidos antes e poucos cancelamentos', 'Investimento alto e shows que variam muito'],
  transportadora: ['Frete bem pago e poucos funcionários', 'Combustível pesa muito e caminhão caro'],
  entregas_moto: ['Motos baratas e muita procura no centro', 'Motos se desgastam rápido e perdem valor'],
  app_corrida: ['Não compra veículos: os carros são dos motoristas', 'Precisa manter os motoristas ganhando bem'],
  locadora: ['O cliente paga o combustível', 'Frota cara, que vale boa parte da empresa'],
  construtora: ['Cada casa vendida dá uma margem grande', 'Obras levam meses e pesam no caixa e nos juros'],
  imobiliaria: ['Contratos de administração pagam todo mês', 'Vendas caem quando os juros sobem'],
  reformas: ['Serviço rápido: o dinheiro entra no mês', 'Material caro e muitos funcionários'],
  aluguel_imoveis: ['Inquilinos ficam meses e os imóveis valorizam', 'Aluguel rende pouco perto do preço do imóvel'],
  fazenda_graos: ['Não depende de ninguém para produzir', 'Vive do preço que as fábricas aceitam pagar'],
  fazenda_algodao: ['Produz muito com poucos funcionários', 'Sem confecção comprando, sobra para o comprador de fora'],
  serraria: ['Insumo de duas pontas: marcenaria e construção', 'Custo alto por tábua'],
  industria_alimentos: ['Transforma grãos baratos em caixas caras', 'Para a produção se o grão não chegar'],
  confeccao: ['Margem grande por peça', 'Depende do algodão comprado no mês anterior'],
  marcenaria: ['Cada móvel vale muito', 'Poucos móveis por funcionário'],
  mercado: ['Vende todo mês para muita gente', 'Margem por cesta é pequena'],
  restaurante_popular: ['Preço alto por refeição', 'Muita gente na cozinha e no salão'],
  magazine: ['Margem grande em cada peça', 'Procura sobe e desce com a moda'],
  loja_moveis: ['O móvel vendido rende muito', 'Poucos clientes por mês e estoque caro parado'],
}

const BOT_DETAILS: Record<BotLevel, string> = {
  facil:
    'Abre um negócio qualquer num local qualquer, erra de −40% a +50% no estoque e nos funcionários e sorteia preço, qualidade, marketing e as respostas aos dilemas.',
  medio:
    'Escolhe um bom local para o negócio que sorteou e se planeja pela procura do mês anterior (com 5% de folga e os eventos das notícias), com preço de referência e marketing fixo. Usa os apps de entrega e compra fachada no Crime; pega empréstimo para não fechar o mês no vermelho.',
  dificil:
    'Abre entre os negócios e locais mais lucrativos pelas tabelas, calcula a procura com o próprio motor do jogo (supondo a decisão padrão das outras empresas), ajusta preço e qualidade, escolhe os dilemas pelos números e usa bem as regras do modo: equipe para o produto, fachadas maiores, propina, seguranças, ataques, o gasto com anúncios que mais compensa, a hora de vender a produção, o desconto por volume que dá mais lucro a liquidação que gira o estoque parado, a resposta aos pedidos de aumento, o overbooking das reservas, a manutenção da frota e a comissão do app de corrida.',
}

const TOC: [string, string][] = [
  ['visao', 'Visão geral'],
  ['modos', 'Modos de jogo'],
  ['bolsa', 'Bolsa e cotações'],
  ['organizador', 'Organizador'],
  ['equipes', 'Equipes'],
  ['bots', 'Bots'],
  ['decisoes', 'Decisões do mês'],
  ['funcionarios', 'Funcionários'],
  ['negocios', 'Negócios'],
  ['locais', 'Locais'],
  ['eventos', 'Eventos'],
  ['imprevistos', 'Sorte e azar'],
  ['dilemas', 'Dilemas'],
  ['ritmo', 'Ritmo pela duração'],
  ['calculo', 'Como o mês é calculado'],
  ['pontos', 'Pontuação'],
  ['dicas', 'Dicas'],
  ['problemas', 'Problemas comuns'],
]

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id}>
      <Panel>
        <h2>{title}</h2>
        {children}
      </Panel>
    </section>
  )
}

function spaceText(id: BusinessId): string {
  const space = BUSINESSES[id].space
  return space.kind === 'rent' ? `${num(space.mult)}× o aluguel` : `${money(space.amount)} fixo`
}

const intensities = Object.entries(INTENSITY) as [Intensity, { label: string; factor: number }][]

/** Números das regras especiais do modo Crime. */
function CrimeNumbers() {
  return (
    <>
      <div className="formula">
        {`atenção da polícia (0 a 100, começa em ${CRIME.startHeat}), a cada mês:
  + atenção do negócio × (atendidos ÷ procura base, de 0,3 a 2) + atenção do local
  + marketing ÷ ${int(CRIME.marketingHeatPer)} + ${CRIME.attackHeat} se atacou + ${CRIME.attackedHeat} por ataque recebido + eventos − ${CRIME.heatDecay}
  − propina ÷ ${CRIME.bribePerHeat} (até ${CRIME.maxBribeHeat}) · denunciada: +${CRIME.reportHeat} e respeito ${CRIME.reportRespect}
    risco de denúncia = ${pct(CRIME.bribeRiskBase)} + 1 ponto a cada R$ ${CRIME.bribeRiskPer} de propina (até ${pct(CRIME.maxBribeRisk)})
  − ${CRIME.raidHeatDrop} depois de uma batida
batida: chance = (atenção no começo do mês − ${CRIME.raidFrom}) ÷ 100 × intensidade × eventos (até ${pct(CRIME.maxRaidChance)})
  capacidade −${pct(1 - CRIME.raidCapacity)} · apreende ${pct(CRIME.raidSeize)} do dinheiro sujo não lavado e do estoque
  (−${pct(CRIME.securityStepSeize)} a cada ${money(CRIME.securityStep)} de seguranças, até ${pct(CRIME.raidSeizeMin)}) · advogado ${money(CRIME.raidLawyer)} · respeito ${CRIME.raidRespect}
dinheiro sujo = sujo anterior + lucro do mês (prejuízo sai do caixa limpo; não há impostos nem seguro)
lavagem = menor valor entre o pedido, o sujo e o limite da fachada; o caixa recebe o lavado − a taxa
valuation: dinheiro sujo conta ${pct(CRIME.dirtyValue)}; nos pontos, o caixa é só o limpo
ataque: ${money(CRIME.attackCost)}; contra cada rival do mesmo local, chance de vencer =
  ${pct(CRIME.winBase)} + (seus seguranças − dele) ÷ ${int(CRIME.winSecurityScale)} + (seu respeito − dele) ÷ ${CRIME.winRespectScale} (de ${pct(CRIME.minWin)} a ${pct(CRIME.maxWin)})
  vencer: procura +${pct(CRIME.winnerDemand)} por rival (até +${pct(CRIME.maxWinnerDemand)}) e respeito +${CRIME.winRespect}; o rival perde ${pct(CRIME.loserDemand)} da procura e ${Math.abs(CRIME.lostDefenseRespect)} de respeito
  perder: respeito ${CRIME.lossRespect}; o rival ganha ${CRIME.defendRespect}`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Fachada</th>
              <th>Preço</th>
              <th>Lava por mês</th>
              <th>Taxa</th>
            </tr>
          </thead>
          <tbody>
            {CRIME.frontOrder.map((id) => (
              <tr key={id}>
                <td className="left">
                  <strong>{CRIME.fronts[id].label}</strong>
                </td>
                <td>{CRIME.fronts[id].cost ? money(CRIME.fronts[id].cost) : '—'}</td>
                <td>{money(CRIME.fronts[id].capacity)}</td>
                <td>{pct(CRIME.fronts[id].fee)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Atenção por mês de cada negócio:{' '}
        {MODES.crime.businesses.map((b) => `${BUSINESSES[b].label.toLowerCase()} ${BUSINESSES[b].heat ?? 0}`).join(' · ')}
        . Trocar de fachada vende a antiga pela metade do preço.
      </p>
    </>
  )
}

/** Números das regras especiais do modo Economia completa. */
function EconomyNumbers() {
  return (
    <>
      <div className="formula">
        {`mercado entre equipes: quem oferta mais barato vende primeiro, quem paga mais compra primeiro e cada negócio sai pelo preço de quem vende
  o preço pedido fica entre ${pct(ECONOMY.minPriceRatio)} e ${pct(ECONOMY.maxPriceRatio)} da referência do produto
  o que sobrar da oferta vai para o comprador de fora, que paga ${pct(ECONOMY.externalSell)} da referência
  o que faltar vem do fornecedor de fora, que cobra ${pct(ECONOMY.externalBuy)} da referência (e só entra se o preço máximo da equipe alcançar)
compra: sai do caixa no mês em que é feita e chega ${ECONOMY.deliveryLag} mês depois · no último mês não adianta comprar
insumo: cada unidade produzida (ou vendida na loja) usa 1 de insumo · o que fica parado perde ${pct(ECONOMY.inputLoss)} por mês · entra no valuation pelo que custou
produção: a empresa produz o que ofertar, até funcionários × produção por funcionário × qualidade (a fábrica só produz com insumo)
lojas: vendem para os clientes da cidade, com preço, qualidade e marketing como nos outros modos
reputação de fazendas e fábricas: +2 quando vendem tudo para as equipes e −2 quando entregam mais para o comprador de fora do que para elas`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Vende</th>
              <th>Compra</th>
              <th>Preço de referência</th>
              <th>Custo próprio</th>
              <th>Por funcionário</th>
            </tr>
          </thead>
          <tbody>
            {MODES.economia.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{b.chainOutput ? ECONOMY.label[b.chainOutput] : 'para os clientes'}</td>
                  <td>{b.chainInput ? ECONOMY.label[b.chainInput] : '—'}</td>
                  <td>
                    {money2(b.refPrice)}
                    {b.chainInput ? <div className="sub">insumo {money2(ECONOMY.reference[b.chainInput])}</div> : null}
                  </td>
                  <td>{money2(b.unitCost)}</td>
                  <td>{int(b.capacityPerEmployee)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Números das regras especiais do modo Construção e imóveis. */
function ConstructionNumbers() {
  const builder = BUSINESSES.construtora
  return (
    <>
      <div className="formula">
        {`juros do financiamento próprio = ${pct(CONSTRUCTION.rate)} ao mês + eventos (as mudanças nos juros do banco contam ${pct(CONSTRUCTION.bankRateShare)})
financiamento: de 0 a ${pct(CONSTRUCTION.maxFinance)} das obras começadas e dos imóveis comprados no mês · a dívida sai do valuation e as parcelas podem passar do fim da partida
juros altos afastam quem precisa de financiamento: procura × (juros normais ÷ juros do mês)^sensibilidade (construtora ${num(builder.rateDemand ?? 0)}, imobiliária ${num(BUSINESSES.imobiliaria.rateDemand ?? 0)}, reformas ${num(BUSINESSES.reformas.rateDemand ?? 0)})
obra: fica pronta em 1 mês nas partidas de até ${CONSTRUCTION.shortRounds} meses, 2 nas de até ${CONSTRUCTION.mediumRounds} e ${builder.buildMonths} nas mais longas
  cada casa em obra paga custo ÷ meses de obra por mês (a parte financiada vira dívida) · a equipe toca ${num(builder.capacityPerEmployee)} casas em obra por funcionário
  casa pronta que não vende paga o custo da tabela por mês · cada casa vendida quita a parte financiada dela
  o comprador vê o acabamento das casas à venda (a qualidade de quando foram construídas), não a qualidade do mês
  reputação: +${CONSTRUCTION.fullSaleReputation} quando vende para todos os compradores do mês e até −${CONSTRUCTION.maxMissedReputation} quando faltam casas
imóveis: valorizam ${pct(CONSTRUCTION.appreciation)} ao mês (mais ou menos com os eventos) · amortização em ${CONSTRUCTION.termMonths} meses · vender custa ${pct(CONSTRUCTION.saleCost)} do valor, sai dos mais antigos e quita a dívida deles
  a empresa abre com ${pct(CONSTRUCTION.startOccupancy)} dos imóveis alugados · imóvel vago paga o custo da tabela e recebe quem procurar no mês
inquilinos (e contratos da imobiliária) que saem no mês = saída do negócio × qualidade (econômica ×${num(CONSTRUCTION.qualityChurn.economica)}, premium ×${num(CONSTRUCTION.qualityChurn.premium)}) × (preço ÷ referência)^${CONSTRUCTION.churnPriceExp} × eventos, de ${pct(CONSTRUCTION.minChurn)} a ${pct(CONSTRUCTION.maxChurn)}
imobiliária: cada contrato de administração paga a taxa da tabela todo mês e ocupa ${num(BUSINESSES.imobiliaria.adminEffort ?? 0)} venda da equipe · ${pct(BUSINESSES.imobiliaria.memberShare ?? 0)} das vendas viram contrato novo
qualidade: salários ×${num(CONSTRUCTION.qualitySalary.economica)} na econômica e ×${num(CONSTRUCTION.qualitySalary.premium)} no premium · na construtora o acabamento muda o custo da casa em ${pct(builder.qualityCostSpread ?? 1)} do normal`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Começa com</th>
              <th>Preço de referência</th>
              <th>Custo</th>
              <th>Cada funcionário</th>
              <th>Parado custa</th>
            </tr>
          </thead>
          <tbody>
            {MODES.construcao.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>
                    {b.startHomes
                      ? `${b.startHomes} casas prontas`
                      : b.startProperties
                        ? `${b.startProperties} imóveis de ${money(b.propertyPrice ?? 0)}`
                        : b.startPortfolio
                          ? `${b.startPortfolio} contratos de ${money(b.adminFee ?? 0)} ao mês`
                          : '—'}
                  </td>
                  <td>{money(b.refPrice)}</td>
                  <td>{money(b.unitCost)}</td>
                  <td>
                    {num(b.capacityPerEmployee)} {b.buildMonths ? 'casas em obra' : b.unitLabel}
                  </td>
                  <td>{b.holdingCost ? `${money(b.holdingCost)} ao mês` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Números das regras especiais do modo Transporte e logística. */
function TransportNumbers() {
  const m = TRANSPORT.maintenance
  const app = TRANSPORT.app
  const share = (x: number) => `${num(x * 100)}%`
  return (
    <>
      <div className="formula">
        {`combustível: abre o mês andando ${pct(TRANSPORT.fuelReversion)} do caminho até o alvo (${money2(TRANSPORT.fuelRef)} × eventos) e oscila até ${pct(TRANSPORT.fuelVolatility)}
capacidade = menor valor entre funcionários e veículos (viagens de cada veículo × qualidade, sem o tempo parado dos quebrados)
chance de quebra de cada veículo no mês = ${pct(TRANSPORT.breakBase)} + ${pct(TRANSPORT.breakWear)} × (desgaste ÷ 100)²
veículo quebrado: parado ${pct(TRANSPORT.breakDowntime)} do mês · conserto de ${pct(TRANSPORT.repairCost)} do preço de um novo · reputação −1 a cada ${pct(TRANSPORT.breakReputationPer)} da frota quebrada · o seguro não cobre
desgaste do mês = desgaste do negócio × (${pct(TRANSPORT.idleWear)} + ${pct(1 - TRANSPORT.idleWear)} × uso da frota) × manutenção × qualidade (econômica ×${num(TRANSPORT.qualityWear.economica)}, premium ×${num(TRANSPORT.qualityWear.premium)}) × eventos
manutenção de cada veículo: nenhuma (desgaste inteiro) · preventiva (tabela, desgaste ×${num(m.preventiva.wear)}) · completa (${num(m.completa.cost)} × tabela, desgaste ×${num(m.completa.wear)} e −${m.completa.recover} pontos)
combustível = unidades × litros por unidade (tabela) × (1 + ${pct(TRANSPORT.wearFuel)} × desgaste ÷ 100) × custo da qualidade
valor de cada veículo = preço × (1 − perda por idade)^meses × (1 − ${pct(TRANSPORT.wearValue)} × desgaste ÷ 100), sem nunca subir; a queda é a depreciação, que entra no resultado
venda de usados: os mais desgastados, por ${pct(TRANSPORT.resale)} do valor · a empresa abre com a frota da tabela, com ${TRANSPORT.startAge} meses de uso e desgaste ${TRANSPORT.startWear}
qualidade: salários ×${num(TRANSPORT.qualitySalary.economica)} na econômica e ×${num(TRANSPORT.qualitySalary.premium)} no premium
app de corrida: o app fica com a comissão (${pct(app.minCommission)} a ${pct(app.maxCommission)} da tarifa); o motorista ganha a tarifa sem a comissão − combustível − custo do carro
  parte do mês trabalhada = ${pct(app.minHours)} + ${pct(1 - app.minHours)} × ganho do mês cheio ÷ ganho esperado (${money(app.driverIncome)}; econômica ×${num(app.qualityIncome.economica)}, premium ×${num(app.qualityIncome.premium)}), até ${pct(app.maxHours)}
  saem no mês = ${pct(app.baseLeave)} ÷ (ganho do mês ÷ esperado)², de ${pct(app.minLeave)} a ${pct(app.maxLeave)} · entram quando falta motorista e o mês cheio rende mais de ${pct(app.joinFrom)} do esperado
combustível caro: procura da locadora × (preço ÷ referência)^−${num(BUSINESSES.locadora.fuelDemand ?? 0)} · do app de corrida × (preço ÷ referência)^${num(-(BUSINESSES.app_corrida.fuelDemand ?? 0))}`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Começa com</th>
              <th>Novo</th>
              <th>Faz por mês</th>
              <th>Desgaste por mês</th>
              <th>Perde por mês de idade</th>
              <th>Preventiva por veículo</th>
              <th>Combustível</th>
            </tr>
          </thead>
          <tbody>
            {MODES.transporte.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  {b.ridesPerDriver ? (
                    <>
                      <td>{b.startDrivers} motoristas</td>
                      <td>—</td>
                      <td>{int(b.ridesPerDriver)} por motorista</td>
                      <td>—</td>
                      <td>—</td>
                      <td>—</td>
                      <td>{num(b.fuelPerUnit ?? 0)} L (do motorista)</td>
                    </>
                  ) : (
                    <>
                      <td>
                        {b.startVehicles} {b.vehicleLabel?.[1]}
                      </td>
                      <td>{money(b.vehiclePrice ?? 0)}</td>
                      <td>{int(b.vehicleTrips ?? 0)}</td>
                      <td>{num(b.wearRate ?? 0)} pontos</td>
                      <td>{share(b.ageDepreciation ?? 0)}</td>
                      <td>{money(b.upkeep ?? 0)}</td>
                      <td>{(b.fuelPerUnit ?? 0) > 0 ? `${num(b.fuelPerUnit ?? 0)} L` : 'do cliente'}</td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Números das regras especiais do modo Turismo e lazer. */
function TourismNumbers() {
  return (
    <>
      <div className="formula">
        {`procura = procura base × temporada do negócio no mês (tabela) × local × eventos × …
reservas: parte da procura (tabela) reserva com um mês de antecedência e paga ${pct(TOURISM.deposit)} de sinal
  pedidas = procura do mês × temporada do mês seguinte ÷ temporada do mês × parte que reserva × política
  aceitas = até capacidade × (1 + overbooking) · overbooking de 0 a ${pct(TOURISM.maxOverbooking)} · no último mês não há reservas
política flexível: reservas ×${num(TOURISM.policy.flexivel.bookingMult)}, cancelamento ×${num(
          TOURISM.policy.flexivel.cancelMult,
        )} e o sinal volta para quem cancela; ${pct(TOURISM.lateCancelHold)} das vagas canceladas ficam paradas no mês
política rígida: reservas ×${num(TOURISM.policy.rigida.bookingMult)}, cancelamento ×${num(
          TOURISM.policy.rigida.cancelMult,
        )} e o sinal de quem cancela fica como receita
no mês: quem reservou e não cancelou chega primeiro; a vaga que sobra atende quem não reservou
sem vaga (overbooking): o sinal volta, a empresa paga ${pct(TOURISM.compensation)} do preço de compensação e a avaliação cai
o sinal entra no caixa na reserva e é dívida com o cliente (sai do valuation) até ele chegar`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Reservam antes</th>
              <th>Cancelam</th>
              {MONTH_NAMES.map((name) => (
                <th key={name}>{name.slice(0, 3)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODES.turismo.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{pct(b.bookingShare ?? 0)}</td>
                  <td>{pct(b.cancelRate ?? 0)}</td>
                  {(b.season ?? []).map((value, i) => (
                    <td key={i}>×{num(value)}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>Datas: {MONTH_NAMES.map((name, i) => `${name}, ${TOURISM_DATES[i + 1]}`).join('; ')}.</p>
    </>
  )
}

/** Números das regras especiais do modo Serviços. */
function ServicesNumbers() {
  return (
    <>
      <div className="formula">
        {`sem estoque: o produto é o tempo dos funcionários (capacidade = funcionários × atende por funcionário × qualidade)
mensalistas que continuam = mensalistas × (1 − cancelamento)
cancelamento = base do negócio × qualidade × preço ÷ referência (de 0,6 a 2) × (1,5 − reputação ÷ 100)
  qualidade: econômica ×${num(SERVICES.qualityChurn.economica)} · premium ×${num(
          SERVICES.qualityChurn.premium,
        )} · no mínimo ${pct(SERVICES.minChurn)} e no máximo ${pct(SERVICES.maxChurn)}
salários pela qualidade: econômica ×${num(SERVICES.qualitySalary.economica)} · premium ×${num(SERVICES.qualitySalary.premium)}
clientes novos × (1 − mensalistas ÷ tamanho do mercado), no mínimo ${pct(SERVICES.minNewShare)}
atendimento: mensalistas primeiro; a capacidade que sobrar atende os clientes novos
mensalistas no fim = mensalistas atendidos + clientes novos atendidos × parte que vira mensalista (tabela)
carga = atendidos ÷ capacidade: com ${pct(SERVICES.raiseLoad)} ou mais, a equipe pede aumento no mês seguinte (no máximo a cada ${
          SERVICES.raiseCooldown
        } meses, até três aumentos aceitos)
  aceitar: salários +${pct(SERVICES.raiseSalary)} de vez · reputação +${SERVICES.raiseReputation}
  recusar: ${pct(SERVICES.quitShare)} dos funcionários saem no mês (recebem o mês) e levam ${pct(
          SERVICES.quitMembers,
        )} dos mensalistas · reputação ${SERVICES.quitReputation}`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Preço</th>
              <th>Custo por atendimento</th>
              <th>Atende por funcionário</th>
              <th>Salário</th>
              <th>Viram mensalistas</th>
              <th>Cancelam por mês</th>
            </tr>
          </thead>
          <tbody>
            {MODES.servicos.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{money(b.refPrice)}</td>
                  <td>{money(b.unitCost)}</td>
                  <td>{int(b.capacityPerEmployee)}</td>
                  <td>{money(b.salary)}</td>
                  <td>{pct(b.memberShare ?? 0)}</td>
                  <td>{pct(b.churn ?? 0)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Números das regras especiais do modo Varejo. */
function RetailNumbers() {
  return (
    <>
      <div className="formula">
        {`mês do calendário = mês de início + mês da partida − 1 (depois de dezembro volta para janeiro)
procura = procura base × procura do calendário do negócio no mês × local × eventos × …
vendas = menor valor entre procura, atendimento e o que dá para vender com o estoque
  dá para vender = compra do mês × parte que vende (tabela) + o que sobrou × parte que vende × ritmo do que sobrou
  ritmo do que sobrou = ${pct(RETAIL.leftoverPace)} + liquidação (no máximo 100%)
estoque: o que sobrou do mês passado vende primeiro (do lote mais antigo para o mais novo)
custo do vendido = custo dos lotes de onde saíram as vendas
custo da mercadoria pela qualidade: econômica ×${num(1 + (QUALITY.economica.costMult - 1) * RETAIL.qualityCost)} · premium ×${num(
          1 + (QUALITY.premium.costMult - 1) * RETAIL.qualityCost,
        )}
estoque parado = o que sobrou do mês passado e continua na loja no fim do mês: uma parte se perde (tabela)
liquidação de 0 a ${pct(RETAIL.maxPromo)}: desconto nas vendas do estoque que sobrou do mês passado
  preço médio = preço × (1 − liquidação × estoque que sobrou ÷ (estoque que sobrou + compra do mês))
a mercadoria sai do caixa na compra e vira despesa quando é vendida, se perde ou fica parada
giro no mês = custo do vendido ÷ estoque médio (começo e fim do mês, pelo custo)
dias de estoque = estoque no fim do mês × 30 ÷ vendido no mês
valuation: estoque pelo custo, já sem o que perdeu parado`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Margem</th>
              <th>Parado perde</th>
              <th>Perda ao mês</th>
              <th>Compra que vende no mês</th>
              {MONTH_NAMES.map((name) => (
                <th key={name}>{name.slice(0, 3)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODES.varejo.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{pct(1 - b.unitCost / b.refPrice)}</td>
                  <td>{pct(b.agingLoss ?? 0)}</td>
                  <td>{num(b.stockLoss * 100)}%</td>
                  <td>{pct(b.sellThrough ?? 1)}</td>
                  {(b.season ?? []).map((value, i) => (
                    <td key={i}>×{num(value)}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>Datas: {MONTH_NAMES.map((name, i) => `${name}, ${RETAIL_DATES[i + 1]}`).join('; ')}.</p>
    </>
  )
}

/** Números das regras especiais do modo Indústria. */
function IndustryNumbers() {
  const [high, low] = INDUSTRY.bulkTiers
  return (
    <>
      <div className="formula">
        {`capacidade = menor valor entre funcionários × produção por funcionário × qualidade × eventos
                      e máquinas × produção por máquina × eventos
produzido = menor valor entre o que a equipe mandou produzir, a capacidade e a matéria-prima (cada unidade gasta 1)
matéria-prima = preço × qualidade × eventos × local × (1 − desconto da compra grande)
  compra de ${low.from}× a procura base do negócio ou mais: −${pct(low.discount)} · de ${high.from}× ou mais: −${pct(high.discount)}
  o custo fica no estoque e vira despesa quando a matéria-prima é usada (ou se perde)
máquinas: compra pelo preço do mês · usada sai por ${pct(INDUSTRY.resale)} do preço de uma nova
  perdem ${pct(INDUSTRY.machineDepreciation)} do valor por mês · no máximo ${INDUSTRY.maxMachines}
pedidos = normais (com a concorrência) + grandes · grandes = normais × desconto por volume × ${INDUSTRY.bigBuyers}
  pedidos grandes pagam o preço × (1 − desconto por volume) · desconto de 0 a ${pct(INDUSTRY.maxVolumeDiscount)}
custo por unidade produzida = (matéria-prima usada + energia + salários + aluguel + desgaste das máquinas) ÷ produzido
valuation: máquinas pelo valor atual + matéria-prima pelo custo + produtos prontos pelo custo de produção
no mesmo local, fábricas de negócios diferentes não disputam os pedidos`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Fábrica</th>
              <th>Matéria-prima por unidade</th>
              <th>Energia por unidade</th>
              <th>Produz por funcionário</th>
              <th>Máquina nova</th>
              <th>Produz por máquina</th>
              <th>Começa com</th>
            </tr>
          </thead>
          <tbody>
            {MODES.industria.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{money2(b.rawCost ?? 0)}</td>
                  <td>{money2(b.unitCost)}</td>
                  <td>{int(b.capacityPerEmployee)}</td>
                  <td>{money(b.machinePrice ?? 0)}</td>
                  <td>{int(b.machineOutput ?? 0)}</td>
                  <td>
                    {b.startMachines ?? 1} {(b.startMachines ?? 1) === 1 ? 'máquina' : 'máquinas'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>
        Locais: {LOCATIONS.interior_incentivo.label.toLowerCase()} tem impostos{' '}
        {Math.round((LOCATIONS.interior_incentivo.taxAdd ?? 0) * 100)} pontos;{' '}
        {LOCATIONS.perto_porto.label.toLowerCase()} tem matéria-prima{' '}
        {Math.round(((LOCATIONS.perto_porto.inputCost ?? 1) - 1) * 100)}%.
      </p>
    </>
  )
}

/** Números das regras especiais do modo Matéria-prima. */
function CommodityNumbers() {
  const businesses = MODES.materia_prima.businesses
  const regions = LOCATION_IDS.filter((l) => businesses.some((b) => AFFINITY[b][l] !== undefined))
  return (
    <>
      <div className="formula">
        {`cotação na abertura = fechamento anterior + ${pct(COMMODITY.reversion)} × (alvo − fechamento anterior) ± oscilação do produto
  alvo = cotação de referência × eventos · mês 1: alvo ± metade da oscilação
previsão do mês seguinte = a mesma conta com os eventos que continuam, errando até ${pct(COMMODITY.forecastError)} da oscilação
cotação no fechamento = abertura × (1 − ${num(COMMODITY.supplyImpact)} × (vendido ÷ normal − 1))   (de ×${num(
          COMMODITY.minSupplyFactor,
        )} a ×${num(COMMODITY.maxSupplyFactor)})
  vendido = vendas do mês + venda antecipada entregue, somando as equipes do produto
  normal = produção normal do negócio × equipes que tinham o que vender
produção: começa no mês e fica pronta depois da colheita (em partidas de até ${COMMODITY.shortGameRounds} meses, em 1 mês)
  máximo = trabalhadores × produção por trabalhador × produtividade da região × máquinas novas
  pronta = começada × clima dos eventos × clima da propriedade (±${pct(COMMODITY.harvestNoise)})
  mês 1: a propriedade vem com um mês de produção normal no estoque
venda: primeiro a venda antecipada do mês anterior, depois o que a equipe pediu, pela cotação de fechamento
  receita = vendido × fechamento + venda antecipada entregue × preço travado
  despesas = custo dos insumos do que foi vendido ou se perdeu + frete (parte do vendido) + armazenagem do estoque
  os insumos saem do caixa quando a produção começa, mas só viram despesa quando ela é vendida
  venda antecipada que faltou: multa de ${pct(COMMODITY.forwardPenalty)} do preço travado por unidade e reputação ${
          COMMODITY.forwardFailReputation
        } (entregue: +${COMMODITY.forwardReputation})
seguro: paga ${pct(INSURANCE_COVERAGE)} da produção levada pelo clima, pela cotação de abertura
valuation: estoque pela cotação de fechamento + produção a caminho pelo custo dos insumos
reputação: não sobe nem cai pelo atendimento (não há clientes)`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Produto</th>
              <th>Cotação de referência</th>
              <th>Oscilação ao mês</th>
              <th>Fica pronto em</th>
              <th>Armazenagem ao mês</th>
              <th>Perde no estoque</th>
            </tr>
          </thead>
          <tbody>
            {businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                    <div className="sub">{b.unitLabel}</div>
                  </td>
                  <td>{money2(b.refPrice)}</td>
                  <td>±{pct(b.volatility)}</td>
                  <td>
                    {b.harvestLag ?? 1} {(b.harvestLag ?? 1) === 1 ? 'mês' : 'meses'}
                  </td>
                  <td>{money2(b.storageCost ?? 0)}</td>
                  <td>{num(b.stockLoss * 100)}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Produtividade</th>
              {regions.map((l) => (
                <th key={l}>{LOCATIONS[l].label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {businesses.map((b) => (
              <tr key={b}>
                <td className="left">
                  <strong>{BUSINESSES[b].label}</strong>
                </td>
                {regions.map((l) => (
                  <td key={l}>{AFFINITY[b][l] === undefined ? '—' : `×${num(AFFINITY[b][l] ?? 0)}`}</td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="left">
                <strong>Frete (parte do vendido)</strong>
              </td>
              {regions.map((l) => (
                <td key={l}>{num((LOCATIONS[l].freightRate ?? 0) * 100)}%</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Números das regras especiais do modo Online. */
function OnlineNumbers() {
  return (
    <>
      <div className="formula">
        {`preço dos anúncios = √(gasto médio das empresas com anúncios ÷ ${int(ONLINE.refAdSpend)}) × eventos   (de ×${num(
          ONLINE.minAdIndex,
        )} a ×${num(ONLINE.maxAdIndex)})
anúncios na procura = procura sem anúncio do negócio + 0,6 × ln(1 + anúncio efetivo ÷ preço dos anúncios ÷ 1.500) × eventos
  anúncio efetivo = anúncios do mês + ${pct(MKT_CARRYOVER)} do efetivo do mês anterior
loja virtual, loja em marketplace e revenda sem estoque disputam os mesmos compradores
clientes que voltam = atendidos do mês anterior × volta do negócio × (0,8 + avaliação ÷ 250) × qualidade (até ${pct(
          ONLINE.maxReturnRate,
        )})
  qualidade: econômica ×${num(ONLINE.qualityReturn.economica)} · padrão ×1 · premium ×${num(ONLINE.qualityReturn.premium)}
  entram na procura sem disputar com a concorrência, mas precisam de capacidade e estoque
taxa da plataforma = parte da receita (eventos podem mudar)
revenda sem estoque: avaliação ${ONLINE.slowDeliveryRating} por mês pela entrega demorada (no premium, não perde)
anúncio por cliente novo = anúncios do mês ÷ (atendidos − clientes que voltaram)`}
      </div>
      <div className="table-wrap">
        <table className="text-table">
          <thead>
            <tr>
              <th className="left">Negócio</th>
              <th>Taxa da plataforma</th>
              <th>Clientes que voltam</th>
              <th>Procura sem anúncio</th>
              <th>Receita de anúncios</th>
            </tr>
          </thead>
          <tbody>
            {MODES.online.businesses.map((id) => {
              const b = BUSINESSES[id]
              return (
                <tr key={id}>
                  <td className="left">
                    <strong>{b.label}</strong>
                  </td>
                  <td>{pct(b.platformFee ?? 0)}</td>
                  <td>{pct(b.repeatRate ?? 0)}</td>
                  <td>{num(b.organicReach ?? 0.3)}</td>
                  <td>{b.adRevenue ? `${money2(b.adRevenue)} por membro` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>
        Na loja em marketplace o cliente compara preços: a sensibilidade a preço é{' '}
        {num(BUSINESSES.marketplace.priceSensitivity ?? 1)}× a do local. Sem anúncio, os negócios online do Clássico e da
        Tecnologia têm 0,3 de procura; no modo Online, vale a coluna acima.
      </p>
    </>
  )
}

/** Números das regras especiais do modo Tecnologia. */
function TechNumbers() {
  const tech = MODES.tecnologia
  return (
    <>
      <div className="formula">
        {`produto: só vende depois que o trabalho acumulado (funcionários × meses) chega ao necessário
  necessário = trabalho do negócio × duração (3 meses ×0,5 · 6 meses ×1 · 12 meses ou mais ×2)
  enquanto desenvolve: sem vendas; ${pct(TECH.devCapitalized)} dos salários desse trabalho viram valor do produto
  estúdio de games: procura +${pct(BUSINESSES.games.launchBoost ?? 0)} no primeiro mês de vendas
assinaturas: assinantes do mês = os que continuam + os novos (até a capacidade)
  novos = procura × (1 − assinantes ÷ tamanho do mercado)
  cancelam = assinantes × cancelamento do negócio × qualidade × preço × reputação × eventos
  qualidade: econômica ×${num(TECH.qualityChurn.economica)} · padrão ×1 · premium ×${num(TECH.qualityChurn.premium)}
  preço: preço ÷ referência (de ×0,6 a ×2) · reputação: 1,5 − reputação ÷ 100
  receita = assinantes do mês × mensalidade`}
      </div>
      <p>
        Trabalho para ficar pronto numa partida de 6 meses:{' '}
        {tech.businesses
          .filter((b) => BUSINESSES[b].devEffort)
          .map((b) => `${BUSINESSES[b].label.toLowerCase()} ${BUSINESSES[b].devEffort} pessoas-mês`)
          .join(' · ')}
        . Cancelamento do negócio:{' '}
        {tech.businesses
          .filter((b) => BUSINESSES[b].churn)
          .map(
            (b) =>
              `${BUSINESSES[b].label.toLowerCase()} ${pct(BUSINESSES[b].churn ?? 0)} ao mês (mercado de ${int(BUSINESSES[b].marketSize ?? 0)})`,
          )
          .join(' · ')}
        .
      </p>
    </>
  )
}

/** Números das regras especiais do modo Alimentação. */
function FoodNumbers() {
  const food = MODES.alimentacao
  return (
    <>
      <div className="formula">
        {`quem vende pelos apps: procura × (1 + ${pct(DELIVERY_APPS.demand)} × força nos apps × nota dos apps × eventos)
nota dos apps = ${num(DELIVERY_APPS.ratingMin)} + ${num(DELIVERY_APPS.ratingMax - DELIVERY_APPS.ratingMin)} × avaliação ÷ 100   (avaliação 50 = 1)
taxa dos apps = ${pct(DELIVERY_APPS.fee)} das vendas que vieram pelos apps (eventos podem mudar)
cozinha só de delivery: procura × nota dos apps × eventos; paga a taxa sobre todas as vendas
avaliação na procura = 1 + (avaliação − 50) ÷ 100 × fidelidade do local × ${num(food.mechanics.reputationWeight ?? 1)}
comida que estragou = toda a sobra do mês (o custo já foi pago na compra)`}
      </div>
      <p>
        Força nos apps:{' '}
        {food.businesses
          .filter((b) => !BUSINESSES[b].deliveryOnly)
          .map((b) => `${BUSINESSES[b].label.toLowerCase()} ×${num(BUSINESSES[b].appAffinity ?? 1)}`)
          .join(' · ')}
        .
      </p>
    </>
  )
}

export default function Manual() {
  const cafe = BUSINESSES.cafeteria
  const [modeId, setModeId] = useState<ModeId>('classico')
  const mode = MODES[modeId]
  const businesses = mode.businesses
  const locations = LOCATION_IDS.filter((l) => businesses.some((b) => AFFINITY[b][l] !== undefined))
  const physicalLocations = locations.filter((id) => !LOCATIONS[id].online)
  const physicalBusinesses = businesses.filter((id) => !BUSINESSES[id].online)
  const onlineBusinesses = businesses.filter((id) => BUSINESSES[id].online)
  return (
    <Shell hideHelp>
      <article className="manual">
        <div className="hero">
          <h1>
            KARL<span>MONEY</span>
          </h1>
          <p className="muted">Manual do jogo</p>
        </div>

        <nav className="toc no-print">
          {TOC.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>

        <Panel className="no-print">
          <Segmented
            label="Tabelas de negócios, locais, eventos, imprevistos e dilemas do modo"
            value={modeId}
            options={MODE_IDS.map((id): [ModeId, string] => [id, `${MODES[id].icon} ${MODES[id].label}`])}
            onChange={setModeId}
          />
        </Panel>

        <Section id="visao" title="Visão geral">
          <p>
            O KarlMoney é um simulador de negócios em equipes. Cada equipe abre uma empresa com{' '}
            <strong>{money(START_CASH)}</strong> e a administra pelos meses que o organizador escolher (1 rodada = 1 mês):{' '}
            {DURATION_PRESETS.map((m) => `${m.label.toLowerCase()} (${m.rounds})`).join(', ')} ou personalizado, de {MIN_ROUNDS}{' '}
            a {MAX_ROUNDS} meses.
            Em cada mês as equipes enviam as decisões ao mesmo tempo, o organizador fecha o mês e as cotações e o ranking são atualizados.
          </p>
          <p>
            Vence quem tiver mais <strong>pontos</strong> no fim do último mês: {pct(SCORE_WEIGHTS.valuation)} valuation,{' '}
            {pct(SCORE_WEIGHTS.cash)} caixa líquido e {pct(SCORE_WEIGHTS.reputation)} reputação.
          </p>
          <ul>
            <li>
              <strong>Participantes:</strong> 1 organizador e de {MIN_TEAMS} a {MAX_TEAMS} equipes.
            </li>
            <li>
              <strong>Aparelhos:</strong> de 1 a {MAX_DEVICES} celulares por equipe e o celular do organizador. Telão
              opcional.
            </li>
            <li>
              <strong>Internet:</strong> Wi-Fi ou 4G em todos os aparelhos.
            </li>
            <li>
              <strong>Tempo sugerido:</strong> 15–20 min no mês 1 (escolha do negócio) e 8–10 min nos outros meses.
              Partida rápida (3 meses): cerca de 40 min; média (6): cerca de 1h30; longa (12): cerca de 2h30. O timer
              opcional ajuda a manter o ritmo.
            </li>
          </ul>
        </Section>

        <Section id="modos" title="Modos de jogo">
          <p>
            Antes do mês 1, o organizador escolhe o modo de jogo, e todas as equipes jogam no mesmo modo. Cada modo tem
            negócios, eventos e nomes próprios. As decisões, o cálculo do mês e a pontuação seguem este manual, com as
            regras especiais de cada modo listadas abaixo.
          </p>
          {MODE_IDS.map((id) => {
            const m = MODES[id]
            return (
              <div key={id}>
                <h3>
                  {m.icon} {m.label}
                </h3>
                <p>{m.tagline}</p>
                <ul>
                  <li>
                    <strong>Negócios:</strong> {m.businesses.map((b) => BUSINESSES[b].label).join(', ')}.
                  </li>
                  <li>
                    <strong>Bolsa:</strong> {m.exchange.name}, com o {m.exchange.index} ({m.exchange.indexShort}).
                  </li>
                  {m.reputationLabel !== 'Reputação' && (
                    <li>
                      <strong>Reputação</strong> se chama <strong>{m.reputationLabel.toLowerCase()}</strong>.
                    </li>
                  )}
                  {m.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                  <li>
                    <strong>Ensina:</strong> {m.teaches}
                  </li>
                </ul>
                {id === 'alimentacao' && <FoodNumbers />}
                {id === 'tecnologia' && <TechNumbers />}
                {id === 'crime' && <CrimeNumbers />}
                {id === 'online' && <OnlineNumbers />}
                {id === 'materia_prima' && <CommodityNumbers />}
                {id === 'industria' && <IndustryNumbers />}
                {id === 'varejo' && <RetailNumbers />}
                {id === 'servicos' && <ServicesNumbers />}
                {id === 'turismo' && <TourismNumbers />}
                {id === 'transporte' && <TransportNumbers />}
                {id === 'construcao' && <ConstructionNumbers />}
                {id === 'economia' && <EconomyNumbers />}
              </div>
            )
          })}
        </Section>

        <Section id="bolsa" title="Bolsa: termos, cotação e índice">
          <p>
            O jogo usa os termos de uma bolsa de valores. Nada disso muda as regras: é outra forma de mostrar os mesmos
            números.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Na tela</th>
                  <th className="left">O que significa</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="left">Mês aberto / fechado</td>
                  <td className="left">
                    <strong>Mês aberto</strong>: as equipes podem enviar as decisões. <strong>Mês fechado</strong>:
                    resultado publicado.
                  </td>
                </tr>
                <tr>
                  <td className="left">Esperando equipes</td>
                  <td className="left">Partida criada, esperando as equipes entrarem.</td>
                </tr>
                <tr>
                  <td className="left">Decisões</td>
                  <td className="left">O formulário que a equipe preenche e envia em cada mês.</td>
                </tr>
                <tr>
                  <td className="left">Código da ação</td>
                  <td className="left">
                    4 letras do nome da equipe + 3 (ex.: “Os Visionários” vira VISI3). Gerado sozinho, sem repetir.
                  </td>
                </tr>
                <tr>
                  <td className="left">Cotação</td>
                  <td className="left">
                    Valuation ÷ {int(SHARES)} ações. Toda empresa abre capital (IPO) a {money2(IPO_PRICE)}.
                  </td>
                </tr>
                <tr>
                  <td className="left">Variação</td>
                  <td className="left">Quanto o valuation (e a cotação) subiu ou caiu em relação ao mês anterior.</td>
                </tr>
                <tr>
                  <td className="left">Índice (IKM no Clássico)</td>
                  <td className="left">
                    Média do valuation das empresas ÷ {money(START_CASH)} × {int(INDEX_BASE)}. Começa em{' '}
                    {int(INDEX_BASE)} pontos.
                  </td>
                </tr>
                <tr>
                  <td className="left">Maiores altas e baixas</td>
                  <td className="left">As 3 ações que mais subiram e as 3 que mais caíram no mês.</td>
                </tr>
                <tr>
                  <td className="left">Notícias do mês</td>
                  <td className="left">Eventos em vigor, o dilema e o ritmo da partida.</td>
                </tr>
                <tr>
                  <td className="left">Letreiro</td>
                  <td className="left">A faixa que corre no topo com o índice e a cotação de cada ação.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            A pontuação não muda (veja <a href="#pontos">Pontuação</a>): a cotação só mostra o valuation de outro jeito. Ex.:
            valuation de R$ 124.000 = cotação de R$ 12,40.
          </p>

          <h3>Como jogar (explicação rápida)</h3>
          <p>
            Quando o mês 1 abre, cada celular de equipe mostra uma explicação curta, passo a passo, com os botões
            principais. O organizador vê a explicação dos botões dele ao criar a partida, e o telão passa a explicação
            sozinho (16 segundos por passo) quando o mês 1 abre. Ela aparece uma vez por aparelho. O botão{' '}
            <strong>?</strong> no topo (no telão, <strong>Como jogar</strong>) mostra de novo, com o link para este manual.
          </p>
        </Section>

        <Section id="organizador" title="Guia do organizador">
          <h3>Antes de começar</h3>
          <ol>
            <li>
              Abra o site no celular e toque em <strong>Criar partida</strong>.
            </li>
            <li>
              Em <strong>Configuração da partida</strong>, escolha:
              <ul>
                <li>
                  <strong>Duração:</strong> rápido (3 meses), médio (6), longo (12) ou outro (de {MIN_ROUNDS} a{' '}
                  {MAX_ROUNDS}). Só muda antes de abrir o mês 1.
                </li>
                <li>
                  <strong>Timer</strong> (opcional): tempo do mês 1 e tempo dos outros meses. Veja{' '}
                  <a href="#timer">Timer</a>.
                </li>
                <li>
                  <strong>Ritmo pela duração</strong> (ligado): partidas rápidas mais fáceis e reta final das longas mais
                  difícil. Veja <a href="#ritmo">Ritmo pela duração</a>.
                </li>
                <li>
                  <strong>Automático:</strong> o evento e o dilema de cada mês são sorteados sozinhos.
                </li>
                <li>
                  <strong>Manual:</strong> você escolhe o evento e o dilema antes de abrir cada mês (ou manda sortear).
                </li>
                <li>
                  <strong>Intensidade</strong> (leve, normal ou forte) e se <strong>sorte e azar</strong> e{' '}
                  <strong>dilemas</strong> ficam ligados.
                </li>
              </ul>
              Tirando a duração, dá para mudar a configuração entre um mês e outro.
            </li>
            <li>
              Em <strong>Links</strong>, copie e guarde o <strong>Acesso de organizador em outro aparelho</strong>. Se o seu
              celular descarregar, abra esse link em outro aparelho e continue de onde parou.
            </li>
            <li>
              Opcional: abra o link do <strong>Telão</strong> num computador ligado à TV ou ao projetor. Ele mostra o QR
              code, as notícias do mês, quem já enviou as decisões, as cotações e o ranking, e passa a explicação do jogo quando o
              mês 1 abre.
            </li>
            <li>Mostre o QR code ou dite o código de 5 letras. Uma pessoa de cada equipe cria a equipe.</li>
            <li>
              Para tirar uma equipe, toque em <strong>Remover</strong>. Funciona a qualquer momento, inclusive no meio do
              jogo: os celulares dela perdem o acesso, ela sai dos próximos rankings e os meses já fechados continuam no
              relatório.
            </li>
          </ol>

          <h3>Em cada mês</h3>
          <ol>
            <li>
              No modo manual, escolha o evento e o dilema. Toque em <strong>Abrir mês N</strong>. Todos veem as notícias com os eventos (e quantos meses faltam) antes de decidir.
            </li>
            <li>
              Acompanhe a lista: quem ainda não enviou as decisões aparece primeiro; quem enviou mostra ✓ e o apelido de
              quem enviou.
            </li>
            <li>
              Toque em <strong>Fechar mês</strong> quando quiser, mesmo antes de o tempo acabar. Quem não enviou repete
              a decisão anterior, sem empréstimo, investidor, troca de local ou dilema. No mês 1, quem não enviou entra
              com a empresa padrão do modo (no Clássico, uma cafeteria).
            </li>
            <li>
              As cotações, o índice, as maiores altas e baixas e o ranking aparecem para todos. Em{' '}
              <strong>Relatório por equipe</strong> você vê todos os números, os
              imprevistos e a resposta ao dilema de cada equipe.
            </li>
            <li>
              Fechou por engano? <strong>Reabrir mês</strong> desfaz o fechamento, as equipes podem corrigir e o mês é
              calculado de novo. Os imprevistos sorteados continuam os mesmos para as mesmas decisões.
            </li>
          </ol>

          <h3 id="timer">Timer</h3>
          <ul>
            <li>
              Com o timer ligado, ele começa sozinho ao abrir cada mês, com o tempo do mês 1 ou o tempo dos outros
              meses. Com ele desligado, dá para iniciar um timer só para o mês aberto.
            </li>
            <li>
              O relógio aparece no topo do organizador e das equipes e em tamanho grande no telão. Fica amarelo no último
              minuto e vermelho nos últimos 30 segundos; os celulares vibram quando o aparelho permite.
            </li>
            <li>
              No painel <strong>Timer do mês</strong>: <strong>Pausar</strong> / <strong>Continuar</strong>,{' '}
              <strong>+1 min</strong> e <strong>Desligar timer</strong>.
            </li>
            <li>
              Quando zera, as decisões travam e o celular do organizador fecha o mês sozinho. Se a página do organizador estiver fechada, o mês fecha assim que ela for aberta de novo.
            </li>
            <li>
              No telão, clique em <strong>Ligar som do timer</strong> para tocar um alarme quando o tempo acabar (o
              navegador só toca som depois de um clique).
            </li>
          </ul>

          <h3>No final</h3>
          <p>
            Depois de fechar o último mês, toque em <strong>Encerrar partida</strong>. Aparecem o pódio, o ranking final,
            a evolução mês a mês e os botões <strong>Baixar planilha (CSV)</strong> e{' '}
            <strong>Imprimir / salvar PDF</strong>.
          </p>

          <h3>Uma equipe perdeu todos os celulares</h3>
          <p>
            Na lista de equipes, toque em <strong>Link</strong> ao lado do nome. Aparece um QR code: a equipe lê com um
            celular novo e continua de onde parou. Mostre só para essa equipe.
          </p>
        </Section>

        <Section id="equipes" title="Guia das equipes">
          <ol>
            <li>
              <strong>Uma pessoa cria a equipe:</strong> lê o QR code do organizador (ou abre o site e digita o código),
              escolhe o nome da equipe e informa o próprio apelido.
            </li>
            <li>
              <strong>Os colegas entram na mesma equipe:</strong> quem já está dentro abre{' '}
              <strong>Celulares da equipe</strong> e mostra o QR code. Cada colega lê e informa o apelido. Até{' '}
              {MAX_DEVICES} celulares por equipe.
            </li>
            <li>
              No mês 1, escolham o <strong>tipo de negócio</strong> (não muda depois) e o <strong>local</strong>.
            </li>
            <li>
              Todo mês, leiam as notícias (eventos e dilema), preencham as decisões e toquem em{' '}
              <strong>Enviar decisões</strong>. Qualquer celular da equipe pode enviar e alterar até o organizador fechar o
              mês. Vale o último envio.
            </li>
            <li>
              Quando outro celular envia, todos os celulares da equipe recebem a decisão na hora. Se você estiver
              editando, aparece um aviso para ver a decisão enviada ou continuar editando.
            </li>
            <li>
              Vejam a cotação da ação, o <strong>resultado do mês</strong> e o ranking. No mês seguinte, abram “Resultado do mês anterior”
              para decidir melhor.
            </li>
          </ol>
          <p>
            O botão <strong>?</strong> no topo da tela mostra de novo a explicação rápida do jogo, com o link para este
            manual (abre em outra aba, sem sair da partida).
          </p>
        </Section>

        <Section id="bots" title="Bots">
          <p>
            Bots são empresas controladas pelo computador. Eles decidem sozinhos quando cada mês abre, só com o que uma
            equipe de pessoas sabe: o próprio resultado, as notícias do mês e o ranking. Não veem as decisões das outras
            empresas. Aparecem com 🤖 no nome e entram no ranking, no pódio, no letreiro e na planilha.
          </p>
          <h3>Jogar sozinho</h3>
          <p>
            Na tela inicial, toque em <strong>Jogar contra bots</strong>. Escolha o nome da empresa, o modo, a duração,
            quantos bots e a dificuldade. O celular abre o mês 1 e mostra as suas decisões. Quando terminar, toque em{' '}
            <strong>Fechar mês</strong> e depois em <strong>Abrir mês</strong>. Não há timer; eventos e dilemas são
            sorteados.
          </p>
          <h3>Bots numa partida com pessoas</h3>
          <p>
            Na tela do organizador, em <strong>Bots</strong>, escolha a dificuldade e quantos bots adicionar: antes do mês
            1 ou com o mês 1 aberto, como as equipes de pessoas. Para tirar um bot, use <strong>Remover</strong>. Se o
            celular do organizador também entrar numa equipe, a tela da equipe mostra os botões de abrir e fechar o mês.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Nível</th>
                  <th className="left">Como joga</th>
                </tr>
              </thead>
              <tbody>
                {BOT_LEVEL_IDS.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{BOT_LEVELS[id].label}</strong>
                    </td>
                    <td className="left">{BOT_DETAILS[id]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="decisoes" title="Decisões do mês">
          <ul>
            <li>
              <strong>Preço de venda.</strong> Preço alto dá mais margem, mas afasta clientes. Quanto afasta depende da
              sensibilidade a preço do local. Limite: de {num(PRICE_RATIO_MIN)}× a {num(PRICE_RATIO_MAX)}× o preço de
              referência.
            </li>
            <li>
              <strong>Qualidade.</strong> Muda custo, atração, capacidade de atendimento, reputação e a chance de alguns
              imprevistos (tabela abaixo).
            </li>
            <li>
              <strong>Funcionários.</strong> Definem quantos clientes a empresa consegue atender (veja{' '}
              <a href="#funcionarios">Funcionários</a>).
            </li>
            <li>
              <strong>Estoque.</strong> Só nos negócios que vendem produto: você só vende o que tem. A sobra passa para o
              mês seguinte, com perda (veja a tabela de negócios). No modo Alimentação, toda a sobra estraga.
            </li>
            <li>
              <strong>Marketing.</strong> Aumenta a procura, com retorno cada vez menor. {pct(MKT_CARRYOVER)} do efeito
              continua no mês seguinte. No online, sem marketing só 30% da procura aparece. Mais marketing também aumenta
              a chance de um post viral. No modo Online, marketing é anúncio: fica mais caro quando todas as empresas
              anunciam, e a procura sem anúncio depende do negócio.
            </li>
            <li>
              <strong>Trocar de local</strong> (mês 2 em diante). Cobra uma taxa: {money(BUSINESSES.cafeteria.relocationFee)}{' '}
              (food truck: {money(BUSINESSES.food_truck.relocationFee)}).
            </li>
            <li>
              <strong>Empréstimo bancário</strong> (até o penúltimo mês). Até {money(MAX_BANK_DEBT)} somando tudo, juros de{' '}
              {pct(BANK_RATE)} ao mês (eventos podem mudar) e parcelas iguais até o último mês. A
              empresa continua 100% da equipe.
            </li>
            <li>
              <strong>Investidor</strong> (até o penúltimo mês). O dinheiro não é devolvido, mas o investidor
              fica com parte da empresa: <em>% = valor ÷ valuation do mês anterior</em> (no mês 1, {money(START_CASH)}).
              Máximo de {pct(MAX_INVESTOR_STAKE)} somando tudo.
            </li>
            <li>
              <strong>Seguro</strong> (se sorte e azar estiver ligado). Veja <a href="#imprevistos">Sorte e azar</a>.
            </li>
            <li>
              <strong>Dilema do mês</strong> (se estiver ligado). Aceitar ou recusar; veja <a href="#dilemas">Dilemas</a>.
            </li>
            <li>
              <strong>Matéria-prima.</strong> No lugar de preço, qualidade, estoque e marketing, a equipe decide quantos
              trabalhadores ter, quanto começar a produzir, quanto vender pela cotação do mês e quanto vender antecipado
              (veja <a href="#modos">Modos de jogo</a>).
            </li>
            <li>
              <strong>Indústria.</strong> Além de preço, qualidade e marketing, a fábrica decide quantas máquinas ter, quanta
              matéria-prima comprar (no lugar do estoque), quanto produzir e o desconto por volume para os pedidos grandes.
            </li>
            <li>
              <strong>Varejo.</strong> Além das decisões de sempre, a loja escolhe a liquidação do estoque que sobrou do mês
              passado (de 0 a {pct(RETAIL.maxPromo)}). A compra de estoque se chama compra de mercadoria, e o organizador
              escolhe o mês de início da partida.
            </li>
            <li>
              <strong>Serviços.</strong> Não há compra de estoque. Quando a equipe pede aumento (depois de um mês com a
              carga alta), a empresa responde se aceita ou recusa.
            </li>
            <li>
              <strong>Turismo e lazer.</strong> Não há compra de estoque. A empresa escolhe a política de cancelamento das
              novas reservas (flexível ou rígida) e o overbooking (de 0 a {pct(TOURISM.maxOverbooking)}), e o organizador
              escolhe o mês de início da partida.
            </li>
            <li>
              <strong>Transporte e logística.</strong> Não há compra de estoque. A empresa decide quantos veículos novos
              comprar, quantos usados vender (vão os mais desgastados) e a manutenção da frota (nenhuma, preventiva ou
              completa). No app de corrida não há frota: a empresa escolhe a comissão (de {pct(TRANSPORT.app.minCommission)}{' '}
              a {pct(TRANSPORT.app.maxCommission)} da tarifa).
            </li>
            <li>
              <strong>Construção e imóveis.</strong> A empresa escolhe quanto financiar (de 0 a{' '}
              {pct(CONSTRUCTION.maxFinance)} das obras começadas e dos imóveis comprados no mês). A construtora decide
              quantas casas começar; o aluguel de imóveis decide quantos imóveis comprar e quantos vender (vão os mais
              antigos). Não há compra de estoque, menos nas reformas.
            </li>
            <li>
              <strong>Economia completa.</strong> Não há compra de estoque: a empresa decide quanto ofertar no mercado
              entre equipes e o preço mínimo que aceita, e quanto comprar de insumo e o preço máximo que paga. A compra
              sai do caixa agora e chega no mês seguinte.
            </li>
          </ul>

          <h3>Qualidade</h3>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Qualidade</th>
                  <th>Custo do produto</th>
                  <th>Atração</th>
                  <th>Capacidade</th>
                  <th>Reputação/mês</th>
                  <th>Preço abusivo acima de</th>
                </tr>
              </thead>
              <tbody>
                {QUALITY_IDS.map((q) => (
                  <tr key={q}>
                    <td className="left">{QUALITY[q].label}</td>
                    <td>×{num(QUALITY[q].costMult)}</td>
                    <td>×{num(QUALITY[q].attraction)}</td>
                    <td>×{num(QUALITY[q].capacityMult)}</td>
                    <td>{QUALITY[q].reputation > 0 ? `+${QUALITY[q].reputation}` : QUALITY[q].reputation}</td>
                    <td>{num(QUALITY[q].priceLimit)}× a referência</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Previsão de gastos</h3>
          <p>
            Enquanto você preenche, o quadro <strong>Previsão de gastos do mês</strong> soma o que sai do caixa antes das
            vendas: investimento inicial (mês 1), aluguel, salários, estoque, marketing, parcelas, juros, troca de local,
            seguro e o custo do dilema aceito. Os valores já consideram os eventos do mês. Sobre a receita ainda incidem
            impostos de {pct(TAX_RATE)} (eventos podem mudar). Se o caixa fechar o mês negativo, a diferença vira{' '}
            <strong>empréstimo emergencial</strong> com juros de {pct(EMERGENCY_RATE)} ao mês.
          </p>
        </Section>

        <Section id="funcionarios" title="Funcionários">
          <p>
            Funcionário é <strong>capacidade de atendimento</strong>. Cada um atende uma quantidade fixa de clientes por
            mês e recebe salário mesmo que ninguém apareça.
          </p>
          <div className="formula">
            {`capacidade = funcionários × atendimento por funcionário × qualidade (econômica ×1,1 · padrão ×1 · premium ×0,8)
atendidos  = menor valor entre procura, capacidade e estoque`}
          </div>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Negócio</th>
                  <th>Cada funcionário atende</th>
                  <th>Salário por mês</th>
                  <th>Máximo</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{BUSINESSES[id].label}</strong>
                    </td>
                    <td>
                      {int(BUSINESSES[id].capacityPerEmployee)} {BUSINESSES[id].unitLabel}
                    </td>
                    <td>{money(BUSINESSES[id].salary)}</td>
                    <td>{BUSINESSES[id].maxEmployees}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Exemplo: cafeteria com 3.000 clientes procurando</h3>
          <ul>
            <li>
              <strong>Poucos (4 funcionários):</strong> capacidade {int(4 * cafe.capacityPerEmployee)}, 600 clientes sem
              atendimento. Perde {money(600 * cafe.refPrice)} de receita e a reputação cai 4. Com a equipe sobrecarregada,
              aumenta a chance de alguém pedir demissão.
            </li>
            <li>
              <strong>Demais (8 funcionários):</strong> 3 ficam parados: {money(3 * cafe.salary)} de salário jogados fora
              por mês.
            </li>
            <li>
              <strong>Na medida:</strong> procura do mês passado ÷ atendimento por funcionário, com folga de 5% a 10%.
              Aqui, 3.000 ÷ {cafe.capacityPerEmployee} = 5 (ou 7 no premium). A folga também protege de um funcionário
              doente e ajuda a aceitar pedidos grandes.
            </li>
          </ul>
        </Section>

        <Section id="negocios" title="Tipos de negócio">
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Negócio</th>
                  <th>Preço ref.</th>
                  <th>Investimento inicial</th>
                  <th>Espaço</th>
                  <th>Salário</th>
                  <th>Atende por funcionário</th>
                  <th>Máx. funcionários</th>
                  <th>Custo unitário</th>
                  <th>Estoque</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((id) => {
                  const b = BUSINESSES[id]
                  return (
                    <tr key={id}>
                      <td className="left">
                        <strong>{b.label}</strong>
                        <div className="sub">{b.deliveryOnly ? 'só delivery' : b.online ? 'online' : 'ponto físico'}</div>
                      </td>
                      <td>{money2(b.refPrice)}</td>
                      <td>{money(b.setupCost)}</td>
                      <td>{spaceText(id)}</td>
                      <td>{money(b.salary)}</td>
                      <td>
                        {b.capacityPerEmployee} {b.unitLabel}
                      </td>
                      <td>{b.maxEmployees}</td>
                      <td>
                        {money2(b.unitCost)}
                        <div className="sub">{b.hasStock ? 'por unidade comprada' : 'por cliente atendido'}</div>
                      </td>
                      <td>
                        {!b.hasStock
                          ? 'não tem'
                          : mode.mechanics.spoilage
                            ? 'estraga toda a sobra'
                            : `perde ${pct(b.stockLoss)} da sobra`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <h3>Vantagens, fase de crescimento e valuation</h3>
          <p>
            A fase de crescimento é a procura em relação ao normal em cada mês de uma partida de 6 meses. Em partidas mais
            curtas a curva anda mais rápido (em 3 meses a startup vai de 30% a 130%); em mais longas anda mais devagar e
            termina no mês {RAMP_MAX_MONTHS}.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Negócio</th>
                  <th className="left">Vantagem</th>
                  <th className="left">Desvantagem</th>
                  <th className="left">Procura em cada mês (fase)</th>
                  <th>Múltiplo de receita</th>
                  <th>Múltiplo de lucro</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{BUSINESSES[id].label}</strong>
                    </td>
                    <td className="left">{PROS_CONS[id][0]}</td>
                    <td className="left">{PROS_CONS[id][1]}</td>
                    <td className="left">{BUSINESSES[id].ramp.map(pct).join(' · ')}</td>
                    <td>{num(BUSINESSES[id].revenueMultiple)}</td>
                    <td>{num(BUSINESSES[id].profitMultiple)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="locais" title="Locais">
          <p>
            Negócios físicos escolhem entre os locais abaixo
            {onlineBusinesses.length > 0 &&
              `; ${onlineBusinesses.map((b) => BUSINESSES[b].label.toLowerCase()).join(' e ')} ficam sempre em ${locations
                .filter((l) => LOCATIONS[l].online)
                .map((l) => LOCATIONS[l].label)
                .join(' e ')}`}
            . O aluguel pago é o aluguel base vezes o fator do negócio (tabela de negócios, coluna Espaço).
          </p>
          {mode.mechanics.commodities && (
            <p>
              No modo Matéria-prima os locais são regiões do país. O número da segunda tabela é a produtividade (quanto
              cada trabalhador produz); movimento, sensibilidade a preço, qualidade e fidelidade não contam. Cada região
              tem também um frete, que sai do valor vendido (veja <a href="#modos">Modos de jogo</a>).
            </p>
          )}
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Local</th>
                  <th>Movimento</th>
                  <th>Aluguel base</th>
                  <th>Sensibilidade a preço</th>
                  <th>Exigência de qualidade</th>
                  <th>Fidelidade</th>
                  <th>Oscilação</th>
                </tr>
              </thead>
              <tbody>
                {locations.map((id) => {
                  const l = LOCATIONS[id]
                  return (
                    <tr key={id}>
                      <td className="left">
                        <strong>{l.label}</strong>
                      </td>
                      <td>{num(l.movement)}</td>
                      <td>{l.online ? '—' : money(l.rent)}</td>
                      <td>{num(l.priceSensitivity)}</td>
                      <td>{num(l.qualitySensitivity)}</td>
                      <td>{num(l.loyalty)}</td>
                      <td>±{pct(l.volatility)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <h3>Movimento de cada negócio em cada local</h3>
          <p>
            Cada negócio combina mais com alguns locais. O número abaixo é movimento × afinidade: quanto maior, mais
            clientes procuram.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Negócio</th>
                  {physicalLocations.map((id) => (
                    <th key={id}>{LOCATIONS[id].label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {physicalBusinesses.map((b) => (
                  <tr key={b}>
                    <td className="left">
                      <strong>{BUSINESSES[b].label}</strong>
                    </td>
                    {physicalLocations.map((l) => (
                      <td key={l}>{num(LOCATIONS[l].movement * (AFFINITY[b][l] ?? 0))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="eventos" title="Eventos">
          <p>
            A cada mês pode começar um evento que vale para todas as equipes. Alguns duram vários meses e se somam ao
            evento novo do mês. As equipes veem os eventos em andamento, e quantos meses faltam, antes de decidir.
          </p>
          <ul>
            <li>
              <strong>Automático:</strong> o evento é sorteado ao abrir o mês. O sorteio não repete um evento em andamento
              e não começa outro evento longo enquanto um estiver ativo.
            </li>
            <li>
              <strong>Manual:</strong> o organizador escolhe o evento (ou “Sem evento novo”, ou sortear).
            </li>
            <li>
              <strong>Intensidade:</strong>{' '}
              {intensities.map(([, v]) => `${v.label.toLowerCase()} ×${num(v.factor)}`).join(' · ')}. Multiplica o efeito
              de cada evento (ex.: “−10%” vira −5% no leve e −15% no forte) e também a chance e o tamanho dos imprevistos.
            </li>
          </ul>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Evento</th>
                  <th>Duração</th>
                  <th className="left">Efeito (intensidade normal)</th>
                </tr>
              </thead>
              <tbody>
                {mode.events.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{EVENTS[id].label}</strong>
                    </td>
                    <td>
                      {EVENTS[id].duration} {EVENTS[id].duration > 1 ? 'meses' : 'mês'}
                    </td>
                    <td className="left">{EVENTS[id].effects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="imprevistos" title="Sorte e azar">
          <p>
            Com <strong>sorte e azar</strong> ligado, no fechamento do mês cada equipe pode ter{' '}
            <strong>no máximo uma boa notícia e um azar</strong>, sorteados só para ela. A chance depende das decisões da
            equipe. Tudo aparece no relatório do mês, em “Eventos e imprevistos”. As chances abaixo são da intensidade
            normal; em partidas rápidas o azar é mais raro e custa menos (veja <a href="#ritmo">Ritmo pela duração</a>).
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Imprevisto</th>
                  <th className="left">Tipo</th>
                  <th className="left">Efeito e chance</th>
                </tr>
              </thead>
              <tbody>
                {LUCK_IDS.map((id) => {
                  const luck = luckInfo(id, modeId)
                  return (
                    <tr key={id}>
                      <td className="left">
                        <strong>{luck.label}</strong>
                      </td>
                      <td className={`left ${luck.good ? 'up' : 'down'}`}>{luck.good ? 'Boa sorte' : 'Azar'}</td>
                      <td className="left">{luck.description}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <h3>Seguro</h3>
          <p>
            Todo mês a equipe pode contratar seguro (menos no modo Crime). Ele custa 1,5% do investimento inicial por mês e cobre{' '}
            {pct(INSURANCE_COVERAGE)} do prejuízo com <strong>equipamento quebrado</strong> e{' '}
            <strong>furto no estoque</strong>. Multas, demissões e avaliações ruins não são cobertas. Costuma valer mais a
            pena na intensidade forte e em negócios com equipamento caro.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Negócio</th>
                  <th>Seguro por mês</th>
                  <th>Prejuízo de equipamento quebrado (normal)</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{BUSINESSES[id].label}</strong>
                    </td>
                    <td>{money(insurancePremium(BUSINESSES[id]))}</td>
                    <td>{money(Math.max(1500, 0.2 * BUSINESSES[id].setupCost))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="dilemas" title="Dilemas">
          <p>
            Com <strong>dilemas</strong> ligado, a partir do mês {FIRST_DILEMMA_ROUND} cada mês traz uma escolha igual
            para todas as equipes. Cada equipe aceita ou recusa no próprio formulário, com os números do seu negócio. Quem
            não enviar a decisão recusa. No modo automático o dilema é sorteado sem repetir; no manual, o organizador
            escolhe.
          </p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Dilema</th>
                  <th className="left">Como funciona</th>
                </tr>
              </thead>
              <tbody>
                {mode.dilemmas.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{dilemmaDef(id, modeId).label}</strong>
                    </td>
                    <td className="left">
                      {dilemmaDef(id, modeId).summary}
                      {id === 'pedido' && ' O lote é 25% da procura base do negócio, a 80% do preço de referência; a multa é 30% do preço por unidade não entregue.'}
                      {id === 'reforma' && ' Não aparece no último mês.'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="ritmo" title="Ritmo pela duração">
          <p>
            Com <strong>ritmo pela duração</strong> ligado (padrão), partidas rápidas ficam mais fáceis e a reta final
            das partidas longas fica mais difícil. Partidas de 6 a 8 meses não mudam. O ajuste do mês aparece nas notícias do mês, e o organizador pode desligar na configuração da partida.
          </p>

          <h3>Partidas rápidas</h3>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Duração</th>
                  <th className="left">Procura</th>
                  <th className="left">Azar</th>
                  <th className="left">Reputação por clientes sem atendimento</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="left">2 ou 3 meses</td>
                  <td className="left">+{pct(PACE.easyDemand)}</td>
                  <td className="left">metade da chance e metade do prejuízo</td>
                  <td className="left">cai metade</td>
                </tr>
                <tr>
                  <td className="left">4 ou 5 meses</td>
                  <td className="left">+{pct(PACE.easyDemand / 2)}</td>
                  <td className="left">25% menos chance e prejuízo</td>
                  <td className="left">cai 25% menos</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>Reta final das partidas longas</h3>
          <p>
            Em partidas a partir de {PACE.lateMinRounds} meses, o último terço é a reta final (12 meses: do mês 9 ao 12;
            24 meses: do mês 17 ao 24). O efeito cresce a cada mês e chega ao máximo no último:
          </p>
          <ul>
            <li>
              <strong>Mercado maduro:</strong> procura até −{pct(PACE.lateDemand)}.
            </li>
            <li>
              <strong>Clientes exigentes:</strong> até {pct(PACE.lateElasticity)} mais sensíveis a preço.
            </li>
            <li>
              <strong>Custos:</strong> salários e aluguel +{pct(PACE.lateCostPerMonth)} a cada mês da reta final,
              acumulando.
            </li>
            <li>
              <strong>Investidores exigentes:</strong> no valuation, o múltiplo de receita cai até a metade e o de lucro
              sobe até +{pct(PACE.lateProfitMultiple)}. Empresa que cresce receita sem dar lucro vale menos no fim.
            </li>
          </ul>
        </Section>

        <Section id="calculo" title="Como o mês é calculado">
          <h3>1. Procura</h3>
          <div className="formula">
            {`base = procura base do negócio × movimento × afinidade × fase do mês × eventos × ritmo × oscilação
       × reformas × post viral × dilema (influenciador, promoção) × apps de entrega (Alimentação)
       × 0 enquanto o produto está em desenvolvimento (Tecnologia)
atratividade = preço × qualidade × marketing × reputação

preço       = (preço ÷ referência) ^ (−sensibilidade a preço do local × negócio × eventos × ritmo)
              negócio: loja em marketplace ×${num(BUSINESSES.marketplace.priceSensitivity ?? 1)}, os outros ×1
qualidade   = 1 + (atração − 1) × exigência de qualidade do local
marketing   = físico: 1 + 0,35 × ln(1 + marketing efetivo ÷ 2.000) × eventos
              online: 0,3 + 0,6 × ln(1 + marketing efetivo ÷ 1.500) × eventos
              modo Online: procura sem anúncio do negócio no lugar de 0,3, e marketing efetivo ÷ preço dos anúncios
              marketing efetivo = marketing do mês + ${pct(MKT_CARRYOVER)} do efetivo do mês anterior
reputação   = 1 + (reputação − 50) ÷ 100 × fidelidade do local × peso do modo (Alimentação ×2)   (mínimo 0,3)`}
          </div>
          <p>
            No modo Matéria-prima não há procura nem disputa por clientes: a receita vem do que a equipe vende pela
            cotação do mês (veja <a href="#modos">Modos de jogo</a>).
          </p>

          <h3>2. Concorrência</h3>
          <ul>
            <li>
              <strong>Mesmo local e mesmo negócio:</strong> o mercado cresce {pct(SAME_TYPE_GROWTH)} por equipe extra e é
              dividido pela atratividade. Quem é mais atraente leva a maior parte.
            </li>
            <li>
              <strong>Mesmo local físico, negócio diferente:</strong> −{pct(1 - CROSS_TYPE_PENALTY)} de procura por
              concorrente (−{pct(1 - FOOD_PAIR_PENALTY)} entre cafeteria e food truck), no máximo −
              {pct(1 - CROSS_TYPE_FLOOR)}.
            </li>
            <li>
              <strong>Online:</strong> só concorre com equipes do mesmo tipo de negócio. No modo Online, loja virtual, loja
              em marketplace e revenda sem estoque disputam os mesmos compradores.
            </li>
            <li>
              <strong>Tamanho da cidade:</strong> com mais de {CITY_BASE_TEAMS} equipes, a procura de todos cresce × √(equipes
              ÷ {CITY_BASE_TEAMS}).
            </li>
          </ul>

          <h3>3. Atendimento</h3>
          <div className="formula">
            {`capacidade = funcionários (−1 se alguém ficou doente) × atendimento por funcionário × qualidade
             × dilema (aumento aceito +5% · greve −30%)
atendidos  = menor valor entre procura, capacidade e estoque disponível
             (assinaturas: procura = assinantes que continuam + novos)
             (modo Online: procura = clientes que voltam + novos)`}
          </div>

          <h3>4. Resultado do mês</h3>
          <div className="formula">
            {`receita = atendidos × preço (−30% na promoção)
lucro   = receita + receita extra − impostos (${pct(TAX_RATE)} ± eventos) − espaço − salários − mercadoria
          − marketing − juros − troca de local − seguro − imprevistos e dilema − taxa dos apps (Alimentação)
          − taxa da plataforma (Online)`}
          </div>
          <p>
            Receita extra vem do pedido grande entregue, de clientes corporativos e, no canal de vídeos, dos anúncios.
            Mercadoria: negócios com estoque pagam
            o que compraram; os sem estoque pagam o custo por cliente atendido. Qualidade e eventos multiplicam esse custo. Na reta final das partidas longas, salários e aluguel sobem (veja{' '}
            <a href="#ritmo">Ritmo pela duração</a>).
          </p>

          <h3>5. Caixa e dívidas</h3>
          <div className="formula">
            {`caixa = caixa anterior + empréstimo + investidor + fundo − investimento inicial (mês 1) − reforma
        + lucro − parcelas
parcela do mês = dívida no início do mês ÷ meses que faltam até o último mês
juros = ${pct(BANK_RATE)} da dívida bancária + ${pct(EMERGENCY_RATE)} da dívida emergencial (eventos de juros mudam as duas)`}
          </div>
          <p>
            Empréstimo novo começa a ser pago no mês seguinte. Se o caixa ficar negativo, a diferença vira empréstimo
            emergencial, o caixa fica em zero e a reputação cai {Math.abs(REPUTATION_RULES.emergencyLoan)}.
          </p>

          <h3>6. Reputação (0 a 100, começa em {START_REPUTATION})</h3>
          <ul>
            <li>Atendeu todos os clientes: +{REPUTATION_RULES.fullService}.</li>
            <li>
              Deixou clientes sem atendimento: −{REPUTATION_RULES.unservedScale} × (não atendidos ÷ procura). Ex.: 25% sem
              atendimento = −5. Em partidas rápidas cai menos (veja <a href="#ritmo">Ritmo pela duração</a>).
            </li>
            <li>
              Qualidade: econômica {QUALITY.economica.reputation}, padrão {QUALITY.padrao.reputation}, premium +
              {QUALITY.premium.reputation}.
            </li>
            <li>Preço abusivo: {REPUTATION_RULES.abusivePrice}.</li>
            <li>Empréstimo emergencial: {REPUTATION_RULES.emergencyLoan}.</li>
            <li>Eventos, imprevistos e dilemas também mexem na reputação.</li>
          </ul>

          <h3>7. Valuation</h3>
          <div className="formula">
            {`valuation = caixa − dívidas + equipamentos + estoque + operação × (0,5 + reputação ÷ 100) × eventos
operação  = 12 × (múltiplo de receita × ritmo × receita média + múltiplo de lucro × ritmo × lucro médio)
            (médias dos últimos 3 meses; nunca menor que zero)
equipamentos = investimento inicial e reformas, perdendo ${pct(DEPRECIATION)} ao mês`}
          </div>
        </Section>

        <Section id="pontos" title="Pontuação e ranking">
          <div className="formula">
            {`pontos = ${pct(SCORE_WEIGHTS.valuation)} × nota do valuation + ${pct(SCORE_WEIGHTS.cash)} × nota do caixa líquido + ${pct(
              SCORE_WEIGHTS.reputation,
            )} × nota da reputação
nota = 100 × valor da equipe ÷ melhor valor da partida   (negativo vale 0)
caixa líquido = caixa − dívidas`}
          </div>
          <p>
            Exemplo: se a melhor equipe tem valuation de R$ 800 mil e a sua tem R$ 400 mil, sua nota de valuation é 50. Se
            a equipe tem investidor (ou vendeu parte para o fundo), valuation e caixa contam só a parte que é da equipe.
            Empate: vence o maior valuation.
          </p>
        </Section>

        <Section id="dicas" title="Dicas de estratégia">
          <ul>
            <li>
              Compare <strong>procuraram</strong> e <strong>atendidos</strong> do mês anterior para acertar funcionários e
              estoque.
            </li>
            <li>Estoque perecível sobrando é dinheiro jogado fora.</li>
            <li>Faltar capacidade derruba a reputação, e a reputação pesa na procura, no valuation e nos pontos.</li>
            <li>Falta capacidade e não quer contratar? Subir o preço reduz a fila e aumenta a margem.</li>
            <li>Fuja do mesmo local e negócio de outra equipe, a não ser que você seja mais atraente.</li>
            <li>Leia os eventos antes de decidir: juros altos encarecem empréstimos; crise deixa o cliente sensível a preço.</li>
            <li>Antes de aceitar um dilema, confira se tem caixa, funcionários e estoque para ele.</li>
            <li>Empréstimo custa juros; investidor custa parte da empresa. Investidor sai mais barato com valuation alto.</li>
            <li>Academia e startup começam devagar: planeje o caixa dos primeiros meses.</li>
            <li>
              No último mês não há financiamento e toda a dívida bancária é quitada: guarde caixa para isso.
            </li>
          </ul>
        </Section>

        <Section id="problemas" title="Problemas comuns">
          <ul>
            <li>
              <strong>Fechei o navegador ou o celular travou.</strong> Abra o mesmo link no mesmo celular: a equipe
              continua.
            </li>
            <li>
              <strong>Quero entrar numa equipe que já existe.</strong> Peça a um colega da equipe o QR code em “Celulares
              da equipe” (ou ao organizador, no botão Link).
            </li>
            <li>
              <strong>Dois celulares enviaram decisões diferentes.</strong> Vale a última. Todos os celulares da equipe
              mostram quem enviou e a que horas.
            </li>
            <li>
              <strong>“A equipe já tem {MAX_DEVICES} celulares conectados”.</strong> Alguém precisa fechar o jogo no
              próprio celular para liberar a vaga.
            </li>
            <li>
              <strong>“Já existe uma equipe com esse nome”.</strong> Escolha outro nome.
            </li>
            <li>
              <strong>“A partida já começou”.</strong> Só dá para criar equipe até o mês 1 ser fechado.
            </li>
            <li>
              <strong>“Partida não encontrada”.</strong> Confira o código de 5 letras.
            </li>
            <li>
              <strong>“Conexão instável”.</strong> Espere a internet voltar; nada se perde, tudo fica salvo no servidor.
            </li>
            <li>
              <strong>“O tempo do mês acabou”.</strong> O timer zerou e as decisões travaram. Vale o último envio;
              quem não enviou repete a decisão anterior.
            </li>
            <li>
              <strong>“Sua equipe não está mais nesta partida”.</strong> O organizador removeu a empresa (ou o link é de
              outra partida).
            </li>
            <li>
              <strong>Organizador ficou em “Fechando o mês”.</strong> Toque em <strong>Tentar fechar de novo</strong>. O
              resultado é sempre o mesmo para as mesmas decisões.
            </li>
            <li>
              <strong>Celular do organizador descarregou.</strong> Abra o link “Acesso de organizador em outro aparelho”.
            </li>
          </ul>
        </Section>

        <div className="actions no-print">
          <Link to="/" className="btn">
            Voltar ao início
          </Link>
          <button type="button" className="btn ghost" onClick={() => window.print()}>
            Imprimir / salvar PDF
          </button>
        </div>
      </article>
    </Shell>
  )
}
