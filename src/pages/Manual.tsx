import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Panel, Shell } from '../components/ui'
import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  BUSINESS_IDS,
  CITY_BASE_TEAMS,
  CROSS_TYPE_FLOOR,
  CROSS_TYPE_PENALTY,
  DEPRECIATION,
  EMERGENCY_RATE,
  FOOD_PAIR_PENALTY,
  LAST_FINANCING_ROUND,
  LOCATIONS,
  LOCATION_IDS,
  MAX_BANK_DEBT,
  MAX_INVESTOR_STAKE,
  MAX_TEAMS,
  MIN_TEAMS,
  MKT_CARRYOVER,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  QUALITY_IDS,
  REPUTATION_RULES,
  ROUNDS,
  SAME_TYPE_GROWTH,
  SCORE_WEIGHTS,
  START_CASH,
  START_REPUTATION,
  TAX_RATE,
} from '../engine/config'
import { EVENTS, EVENT_IDS } from '../engine/events'
import type { BusinessId } from '../engine/types'
import { money, money2 } from '../lib/format'

const pct = (x: number) => `${Math.round(x * 100)}%`
const num = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',')
const physicalLocations = LOCATION_IDS.filter((id) => !LOCATIONS[id].online)
const physicalBusinesses = BUSINESS_IDS.filter((id) => !BUSINESSES[id].online)

const PROS_CONS: Record<BusinessId, [string, string]> = {
  cafeteria: ['Margem boa e cliente que volta sempre', 'Depende muito do local; estoque estraga'],
  food_truck: ['Abrir e trocar de local custa pouco', 'No máximo 4 funcionários; sofre com chuva'],
  loja: ['Venda de valor alto; estoque não estraga', 'Estoque caro; depende de um bom local'],
  academia: ['Mensalidade estável, sem estoque', 'Investimento alto e demora a encher'],
  ecommerce: ['Sem aluguel, vende para todo lugar', 'Depende muito de marketing'],
  startup: ['Receita cresce muito com o tempo', 'Começa pequena e oscila bastante'],
}

const TOC: [string, string][] = [
  ['visao', 'Visão geral'],
  ['organizador', 'Organizador'],
  ['equipes', 'Equipes'],
  ['decisoes', 'Decisões do mês'],
  ['negocios', 'Negócios'],
  ['locais', 'Locais'],
  ['calculo', 'Como o mês é calculado'],
  ['pontos', 'Pontuação'],
  ['eventos', 'Eventos'],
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

export default function Manual() {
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

        <Section id="visao" title="Visão geral">
          <p>
            O KarlMoney é um simulador de negócios em equipes. Cada equipe abre uma empresa com{' '}
            <strong>{money(START_CASH)}</strong> e a administra por <strong>{ROUNDS} meses</strong> (1 rodada = 1 mês).
            Todo mês as equipes decidem ao mesmo tempo, o organizador fecha o mês e o ranking é atualizado.
          </p>
          <p>
            Vence quem tiver mais <strong>pontos</strong> no fim do mês {ROUNDS}: {pct(SCORE_WEIGHTS.valuation)} valuation,{' '}
            {pct(SCORE_WEIGHTS.cash)} caixa líquido e {pct(SCORE_WEIGHTS.reputation)} reputação.
          </p>
          <ul>
            <li>
              <strong>Participantes:</strong> 1 organizador e de {MIN_TEAMS} a {MAX_TEAMS} equipes.
            </li>
            <li>
              <strong>Aparelhos:</strong> 1 celular por equipe e o celular do organizador. Telão opcional.
            </li>
            <li>
              <strong>Internet:</strong> Wi-Fi ou 4G em todos os aparelhos.
            </li>
            <li>
              <strong>Duração sugerida:</strong> 15–20 min no mês 1 (escolha do negócio) e 8–10 min nos meses 2 a{' '}
              {ROUNDS}. Cerca de 1h30 no total.
            </li>
          </ul>
        </Section>

        <Section id="organizador" title="Guia do organizador">
          <h3>Antes de começar</h3>
          <ol>
            <li>
              Abra o site no celular e toque em <strong>Criar partida</strong>.
            </li>
            <li>
              Em <strong>Links</strong>, copie e guarde o <strong>Acesso de organizador em outro aparelho</strong>. Se o seu
              celular descarregar, abra esse link em outro aparelho e continue de onde parou.
            </li>
            <li>
              Opcional: abra o link do <strong>Telão</strong> num computador ligado à TV ou ao projetor. Ele mostra o QR
              code, quem já enviou e o ranking.
            </li>
            <li>Mostre o QR code ou dite o código de 5 letras. Cada equipe entra com um nome que não pode se repetir.</li>
            <li>
              Se alguém entrar por engano, toque em <strong>Remover</strong> (possível até fechar o mês 1).
            </li>
          </ol>

          <h3>Em cada mês</h3>
          <ol>
            <li>
              Escolha o <strong>evento do mês</strong> (ou deixe “Sortear evento”) e toque em{' '}
              <strong>Começar mês 1</strong> ou <strong>Abrir mês N</strong>. O evento aparece para as equipes antes de
              decidirem.
            </li>
            <li>Acompanhe a lista: quem ainda não enviou aparece primeiro; quem enviou mostra ✓.</li>
            <li>
              Toque em <strong>Fechar mês</strong>. No mês 1 todas as equipes precisam enviar. Nos outros meses, quem não
              enviar repete a decisão anterior, sem empréstimo, investidor ou troca de local.
            </li>
            <li>
              O resultado aparece para todos. Em <strong>Relatório por equipe</strong> você vê todos os números de cada
              equipe, bom para discutir com a turma.
            </li>
            <li>
              Fechou por engano? <strong>Reabrir mês</strong> desfaz o fechamento, as equipes podem corrigir e o mês é
              calculado de novo.
            </li>
          </ol>

          <h3>No final</h3>
          <p>
            Depois de fechar o mês {ROUNDS}, toque em <strong>Encerrar partida</strong>. Aparecem o pódio, o ranking final,
            a evolução mês a mês e os botões <strong>Baixar planilha (CSV)</strong> e{' '}
            <strong>Imprimir / salvar PDF</strong>.
          </p>

          <h3>Uma equipe trocou de celular</h3>
          <p>
            Na lista de equipes, toque em <strong>Link</strong> ao lado do nome. Aparece um QR code: a equipe lê com o
            celular novo e continua de onde parou. Mostre só para essa equipe.
          </p>
        </Section>

        <Section id="equipes" title="Guia das equipes">
          <ol>
            <li>Leia o QR code (ou abra o site e digite o código) e escolha o nome da equipe.</li>
            <li>
              Use <strong>sempre o mesmo celular</strong>. Se fechar o navegador, abra o link de novo nesse celular.
            </li>
            <li>
              No mês 1, escolha o <strong>tipo de negócio</strong> (não muda depois) e o <strong>local</strong>.
            </li>
            <li>
              Todo mês, leia o evento, preencha as decisões e toque em <strong>Enviar decisão</strong>. Dá para alterar
              até o organizador fechar o mês.
            </li>
            <li>
              Veja o <strong>resultado do mês</strong> e o ranking. No mês seguinte, abra “Resultado do mês anterior” para
              decidir melhor.
            </li>
          </ol>
          <p>
            O botão <strong>?</strong> no topo da tela abre este manual em outra aba, sem sair da partida.
          </p>
        </Section>

        <Section id="decisoes" title="Decisões do mês">
          <ul>
            <li>
              <strong>Preço de venda.</strong> Preço alto dá mais margem, mas afasta clientes. Quanto afasta depende da
              sensibilidade a preço do local. Limite: de {num(PRICE_RATIO_MIN)}× a {num(PRICE_RATIO_MAX)}× o preço de
              referência.
            </li>
            <li>
              <strong>Qualidade.</strong> Muda custo, atração, capacidade de atendimento e reputação (tabela abaixo).
            </li>
            <li>
              <strong>Funcionários.</strong> Definem quantos clientes a empresa consegue atender. O salário é pago mesmo
              sem clientes.
            </li>
            <li>
              <strong>Estoque.</strong> Só nos negócios que vendem produto: você só vende o que tem. A sobra passa para o
              mês seguinte, com perda (veja a tabela de negócios).
            </li>
            <li>
              <strong>Marketing.</strong> Aumenta a procura, com retorno cada vez menor. {pct(MKT_CARRYOVER)} do efeito
              continua no mês seguinte. No online, sem marketing só 30% da procura aparece.
            </li>
            <li>
              <strong>Trocar de local</strong> (mês 2 em diante). Cobra uma taxa: {money(BUSINESSES.cafeteria.relocationFee)}{' '}
              (food truck: {money(BUSINESSES.food_truck.relocationFee)}).
            </li>
            <li>
              <strong>Empréstimo bancário</strong> (meses 1 a {LAST_FINANCING_ROUND}). Até {money(MAX_BANK_DEBT)} somando
              tudo, juros de {pct(BANK_RATE)} ao mês e parcelas iguais até o mês {ROUNDS}. A empresa continua 100% da
              equipe.
            </li>
            <li>
              <strong>Investidor</strong> (meses 1 a {LAST_FINANCING_ROUND}). O dinheiro não é devolvido, mas o investidor
              fica com parte da empresa: <em>% = valor ÷ valuation do mês anterior</em> (no mês 1, {money(START_CASH)}).
              Máximo de {pct(MAX_INVESTOR_STAKE)} somando tudo.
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
            vendas: investimento inicial (mês 1), aluguel, salários, estoque, marketing, parcelas, juros e troca de local.
            Sobre a receita ainda incidem impostos de {pct(TAX_RATE)}. Se o caixa fechar o mês negativo, a diferença vira{' '}
            <strong>empréstimo emergencial</strong> com juros de {pct(EMERGENCY_RATE)} ao mês.
          </p>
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
                {BUSINESS_IDS.map((id) => {
                  const b = BUSINESSES[id]
                  return (
                    <tr key={id}>
                      <td className="left">
                        <strong>{b.label}</strong>
                        <div className="sub">{b.online ? 'online' : 'ponto físico'}</div>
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
                      <td>{b.hasStock ? `perde ${pct(b.stockLoss)} da sobra` : 'não tem'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <h3>Vantagens, fase de crescimento e valuation</h3>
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
                {BUSINESS_IDS.map((id) => (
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
            Negócios físicos escolhem entre os locais abaixo; e-commerce e startup ficam sempre no online. O aluguel pago é
            o aluguel base vezes o fator do negócio (tabela de negócios, coluna Espaço).
          </p>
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
                {LOCATION_IDS.map((id) => {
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

        <Section id="calculo" title="Como o mês é calculado">
          <h3>1. Procura</h3>
          <div className="formula">
            {`base = procura base do negócio × movimento × afinidade × fase do mês × evento × oscilação
atratividade = preço × qualidade × marketing × reputação

preço       = (preço ÷ referência) ^ (−sensibilidade a preço do local)
qualidade   = 1 + (atração − 1) × exigência de qualidade do local
marketing   = físico: 1 + 0,35 × ln(1 + marketing efetivo ÷ 2.000)
              online: 0,3 + 0,6 × ln(1 + marketing efetivo ÷ 1.500)
              marketing efetivo = marketing do mês + ${pct(MKT_CARRYOVER)} do efetivo do mês anterior
reputação   = 1 + (reputação − 50) ÷ 100 × fidelidade do local   (mínimo 0,3)`}
          </div>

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
              <strong>Online:</strong> só concorre com equipes do mesmo tipo de negócio.
            </li>
            <li>
              <strong>Tamanho da cidade:</strong> com mais de {CITY_BASE_TEAMS} equipes, a procura de todos cresce × √(equipes
              ÷ {CITY_BASE_TEAMS}).
            </li>
          </ul>

          <h3>3. Atendimento</h3>
          <div className="formula">
            {`capacidade = funcionários × atendimento por funcionário × multiplicador da qualidade
atendidos  = menor valor entre procura, capacidade e estoque disponível`}
          </div>

          <h3>4. Resultado do mês</h3>
          <div className="formula">
            {`receita = atendidos × preço
lucro   = receita − impostos (${pct(TAX_RATE)}) − espaço − salários − mercadoria − marketing − juros − troca de local`}
          </div>
          <p>
            Mercadoria: negócios com estoque pagam o que compraram; os sem estoque pagam o custo por cliente atendido. A
            qualidade multiplica esse custo.
          </p>

          <h3>5. Caixa e dívidas</h3>
          <div className="formula">
            {`caixa = caixa anterior + empréstimo + investidor − investimento inicial (mês 1) + lucro − parcelas
parcela do mês = dívida no início do mês ÷ meses que faltam até o mês ${ROUNDS}
juros = ${pct(BANK_RATE)} da dívida bancária + ${pct(EMERGENCY_RATE)} da dívida emergencial`}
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
              atendimento = −5.
            </li>
            <li>
              Qualidade: econômica {QUALITY.economica.reputation}, padrão {QUALITY.padrao.reputation}, premium +
              {QUALITY.premium.reputation}.
            </li>
            <li>Preço abusivo: {REPUTATION_RULES.abusivePrice}.</li>
            <li>Empréstimo emergencial: {REPUTATION_RULES.emergencyLoan}.</li>
            <li>Alguns eventos também mexem na reputação.</li>
          </ul>

          <h3>7. Valuation</h3>
          <div className="formula">
            {`valuation = caixa − dívidas + equipamentos + estoque + operação × (0,5 + reputação ÷ 100)
operação  = 12 × (múltiplo de receita × receita média + múltiplo de lucro × lucro médio)
            (médias dos últimos 3 meses; nunca menor que zero)
equipamentos = investimento inicial, perdendo ${pct(DEPRECIATION)} ao mês`}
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
            a equipe tem investidor, valuation e caixa contam só a parte que é da equipe. Empate: vence o maior valuation.
          </p>
        </Section>

        <Section id="eventos" title="Eventos">
          <p>O organizador escolhe ou sorteia um evento ao abrir cada mês. As equipes veem o evento antes de decidir.</p>
          <div className="table-wrap">
            <table className="text-table">
              <thead>
                <tr>
                  <th className="left">Evento</th>
                  <th className="left">Efeito</th>
                </tr>
              </thead>
              <tbody>
                {EVENT_IDS.map((id) => (
                  <tr key={id}>
                    <td className="left">
                      <strong>{EVENTS[id].label}</strong>
                    </td>
                    <td className="left">{EVENTS[id].effects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
            <li>Empréstimo custa juros; investidor custa parte da empresa. Investidor sai mais barato com valuation alto.</li>
            <li>Academia e startup começam devagar: planeje o caixa dos primeiros meses.</li>
            <li>
              No mês {ROUNDS} não há financiamento e toda a dívida bancária é quitada: guarde caixa para isso.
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
              <strong>Troquei de celular.</strong> Peça ao organizador o <strong>Link</strong> de recuperação da equipe.
            </li>
            <li>
              <strong>“Já existe uma equipe com esse nome”.</strong> Escolha outro nome.
            </li>
            <li>
              <strong>“A partida já começou”.</strong> Só dá para entrar até o mês 1 ser fechado.
            </li>
            <li>
              <strong>“Partida não encontrada”.</strong> Confira o código de 5 letras.
            </li>
            <li>
              <strong>“Conexão instável”.</strong> Espere a internet voltar; nada se perde, tudo fica salvo no servidor.
            </li>
            <li>
              <strong>Organizador ficou em “Calculando”.</strong> Toque em <strong>Tentar fechar de novo</strong>. O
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
