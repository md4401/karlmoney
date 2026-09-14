import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { MAX_DEVICES, MAX_TEAMS, MIN_TEAMS, SCORE_WEIGHTS, START_CASH } from '../engine/config'
import { money } from '../lib/format'
import { IPO_PRICE, SHARES } from '../lib/market'
import { storage } from '../lib/storage'
import { Sparkline, TickerTag } from './Market'

export interface IntroStep {
  title: string
  text: ReactNode
  visual?: ReactNode
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const price = (n: number) => `R$ ${n.toFixed(2).replace('.', ',')}`

/** Abre a intro sozinha na primeira vez (por aparelho) e deixa reabrir pelo botão “?”. */
export function useIntro(key: string, autoOpen: boolean) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (autoOpen && key && !storage.introSeen(key)) setOpen(true)
  }, [autoOpen, key])

  const close = useCallback(() => {
    if (key) storage.setIntroSeen(key)
    setOpen(false)
  }, [key])

  return { open, show: useCallback(() => setOpen(true), []), close }
}

export function Intro({
  label,
  steps,
  onClose,
  tv,
  finishLabel = 'Começar',
}: {
  label: string
  steps: IntroStep[]
  onClose: () => void
  /** Telão: letras grandes e avanço automático. */
  tv?: boolean
  finishLabel?: string
}) {
  const [i, setI] = useState(0)
  const step = steps[i]
  const last = i === steps.length - 1
  const autoMs = 16_000

  const next = useCallback(() => (last ? onClose() : setI((n) => n + 1)), [last, onClose])
  const prev = useCallback(() => setI((n) => Math.max(0, n - 1)), [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || (tv && e.key === ' ')) next()
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose, tv])

  useEffect(() => {
    if (!tv) return
    const timer = window.setTimeout(next, autoMs)
    return () => window.clearTimeout(timer)
  }, [tv, i, next])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  return (
    <div className={`intro no-print ${tv ? 'intro-tv' : ''}`} role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="intro-card">
        <div className="intro-top">
          <span className="intro-kicker">
            {label} · {i + 1}/{steps.length}
          </span>
          <button type="button" className="btn small ghost" onClick={onClose}>
            Pular
          </button>
        </div>
        {tv && (
          <div className="intro-progress" key={i}>
            <i style={{ animationDuration: `${autoMs}ms` }} />
          </div>
        )}
        <h2 id="intro-title" className="intro-title">
          {step.title}
        </h2>
        <div className="intro-body">
          {step.visual && (
            <div className="intro-visual" aria-hidden>
              {step.visual}
            </div>
          )}
          <div className="intro-text">{step.text}</div>
        </div>
        <div className="intro-dots" aria-hidden>
          {steps.map((s, k) => (
            <span key={s.title} className={k === i ? 'active' : ''} />
          ))}
        </div>
        <div className="intro-nav">
          <button type="button" className="btn ghost" disabled={i === 0} onClick={prev}>
            Voltar
          </button>
          <button type="button" className="btn primary" onClick={next}>
            {last ? finishLabel : 'Próximo'}
          </button>
        </div>
        {!tv && (
          <a className="intro-foot" href="/manual" target="_blank" rel="noreferrer">
            Manual completo ↗
          </a>
        )}
      </div>
    </div>
  )
}

/* Desenhos dos botões e telas (só ilustração, nada é clicável). */

function MockTopbar({ right }: { right: ReactNode }) {
  return (
    <div className="mock-topbar">
      <span className="brand">
        KARL<span>MONEY</span>
      </span>
      <span className="topbar-right">{right}</span>
    </div>
  )
}

function MockQuote({ ticker, name, value, change, series }: { ticker: string; name: string; value: number; change: string; series: number[] }) {
  const up = !change.startsWith('▼')
  return (
    <div className="mock-row">
      <span className="stock-name">
        <TickerTag>{ticker}</TickerTag>
        <span className="team-name">{name}</span>
      </span>
      <span className="row">
        <Sparkline values={series} width={60} height={20} />
        <span className="mono">{price(value)}</span>
        <span className={`mono small-text ${change.startsWith('■') ? 'muted' : up ? 'up' : 'down'}`}>{change}</span>
      </span>
    </div>
  )
}

function MockPlantao() {
  return (
    <div className="plantao">
      <div className="plantao-head">
        <span className="live-dot" />
        <span className="grow">Plantão · notícias do mercado</span>
      </div>
      <div className="news">
        <div className="news-kicker">Urgente · mês 1 de 3</div>
        <div className="news-title">Crise econômica</div>
        <div className="mono small-text">Procura de todos −10% · clientes mais sensíveis a preço</div>
      </div>
      <div className="news dilemma">
        <div className="news-kicker">Dilema do mês</div>
        <div className="news-title">Pedido grande</div>
      </div>
    </div>
  )
}

function MockField({ label, value, prefix }: { label: string; value: string; prefix?: string }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className="input-wrap mock-input">
        {prefix && <span className="prefix">{prefix}</span>}
        <span className="mono">{value}</span>
      </span>
    </div>
  )
}

function MockSegmented({ options, active }: { options: string[]; active: number }) {
  return (
    <div className="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o, k) => (
        <span key={o} className={`seg ${k === active ? 'active' : ''}`}>
          {o}
        </span>
      ))}
    </div>
  )
}

export function teamSteps({
  tv,
  dilemmas,
  luck,
  rounds,
  timer,
}: {
  tv?: boolean
  dilemmas: boolean
  luck: boolean
  rounds: number
  timer: boolean
}): IntroStep[] {
  const steps: IntroStep[] = [
    {
      title: 'Bem-vindos ao pregão',
      text: (
        <>
          <p>
            Cada equipe abre uma empresa com <strong>{money(START_CASH)}</strong> e vira uma ação na Bolsa KarlMoney.
          </p>
          <p>
            São <strong>{rounds} meses</strong>, e cada mês é um <strong>pregão</strong>: as equipes decidem, o
            organizador fecha o pregão e sai o ranking.
          </p>
        </>
      ),
      visual: (
        <>
          <MockTopbar
            right={
              <>
                <span>MÊS 1/{rounds}</span>
                <span className="pill open">Pregão aberto</span>
              </>
            }
          />
          <MockQuote ticker="VISI3" name="Os Visionários" value={IPO_PRICE} change="■ 0,0%" series={[IPO_PRICE]} />
          <MockQuote ticker="CAFE3" name="Café do Zé" value={IPO_PRICE} change="■ 0,0%" series={[IPO_PRICE]} />
        </>
      ),
    },
    {
      title: 'Leiam o plantão de notícias',
      text: (
        <>
          <p>
            O <strong>plantão</strong> mostra os eventos do mês. Eles mudam a procura, os custos e os juros, e alguns duram
            mais de um mês.
          </p>
          {dilemmas && (
            <p>
              A partir do mês 2 chega um <strong>dilema</strong>: cada equipe escolhe aceitar ou recusar.
            </p>
          )}
          {luck && <p>Cada equipe também pode ter um imprevisto de sorte ou azar no fechamento.</p>}
        </>
      ),
      visual: <MockPlantao />,
    },
    {
      title: 'Preencham a boleta',
      text: (
        <>
          <p>
            A <strong>boleta</strong> é o formulário de decisões da empresa.
          </p>
          <p>
            No mês 1, escolham o <strong>tipo de negócio</strong> (não muda depois) e o <strong>local</strong>. Todo mês:
            preço, qualidade, funcionários, estoque e marketing. Empréstimo, investidor{luck ? ' e seguro são' : ' são'}{' '}
            opcionais.
          </p>
        </>
      ),
      visual: (
        <>
          <div className="boleta-head">
            <span>Boleta · mês 1</span>
          </div>
          <MockField label="Preço de venda" prefix="R$" value="7,00" />
          <div className="field">
            <span className="field-label">Qualidade</span>
            <MockSegmented options={['Econômica', 'Padrão', 'Premium']} active={1} />
          </div>
          <MockField label="Funcionários" value="3" />
        </>
      ),
    },
    {
      title: 'Enviem antes do fechamento',
      text: (
        <>
          <p>
            Confiram a <strong>previsão de gastos</strong> e toquem no botão verde para enviar.
          </p>
          <p>
            Dá para alterar até o organizador <strong>fechar o pregão</strong>. Todos os celulares da equipe podem enviar;
            vale o último envio.
          </p>
          {timer && (
            <p>
              Fiquem de olho no <strong>timer</strong> no topo da tela: quando ele zera, a boleta trava. Quem não enviou
              repete a decisão anterior (no mês 1, entra com uma cafeteria padrão).
            </p>
          )}
        </>
      ),
      visual: (
        <>
          <dl>
            <div className="line total">
              <dt>Total de gastos</dt>
              <dd>−R$ 21.300</dd>
            </div>
            <div className="line">
              <dt>Caixa antes das vendas</dt>
              <dd>R$ 28.700</dd>
            </div>
          </dl>
          <span className="btn primary block">Enviar boleta do mês 1</span>
          <div className="notice ok">Boleta enviada por Ana às 14:02 ✓</div>
        </>
      ),
    },
    {
      title: 'Cotação, ranking e pontos',
      text: (
        <>
          <p>
            Quando o pregão fecha, cada ação ganha uma <strong>cotação</strong>: valuation ÷ {SHARES.toLocaleString('pt-BR')}{' '}
            ações. Todas começam a {price(IPO_PRICE)}.
          </p>
          <p>
            Os <strong>pontos</strong> somam {pct(SCORE_WEIGHTS.valuation)} valuation, {pct(SCORE_WEIGHTS.cash)} caixa
            líquido e {pct(SCORE_WEIGHTS.reputation)} reputação. Atender todos os clientes sobe a reputação; deixar cliente
            sem atendimento derruba.
          </p>
        </>
      ),
      visual: (
        <>
          <div className="mock-ranking">
            <span className="mono up">1</span>
            <MockQuote ticker="VISI3" name="Os Visionários" value={12.4} change="▲ 8,2%" series={[5, 7.1, 11.46, 12.4]} />
          </div>
          <div className="mock-ranking">
            <span className="mono muted">2</span>
            <MockQuote ticker="CAFE3" name="Café do Zé" value={9.85} change="▼ 3,1%" series={[5, 8.2, 10.16, 9.85]} />
          </div>
          <div className="market-card mock-index">
            <span className="panel-title">Índice KarlMoney · IKM</span>
            <span className="index-line">
              <span className="index-value">2.225</span>
              <span className="mono up small-text">▲ 2,4%</span>
            </span>
          </div>
        </>
      ),
    },
  ]

  if (tv) {
    steps.push({
      title: 'Valendo!',
      text: (
        <>
          <p>
            O <strong>pregão do mês 1</strong> está aberto. Abram o jogo no celular da equipe, leiam o plantão e enviem a
            boleta.
          </p>
          <p>Cada equipe pode usar até {MAX_DEVICES} celulares. O botão “?” no celular mostra esta explicação de novo.</p>
        </>
      ),
      visual: (
        <div className="mock-bell">
          <span className="pill open">Pregão aberto</span>
          <span className="mono">MÊS 1/{rounds}</span>
        </div>
      ),
    })
  } else {
    steps.push({
      title: 'Botões do topo',
      text: (
        <>
          <p>
            <strong>?</strong> abre esta explicação de novo, com o link para o manual completo.
          </p>
          <p>
            Em <strong>Celulares da equipe</strong>, mostre o QR code para até {MAX_DEVICES} colegas entrarem na mesma
            equipe.
          </p>
        </>
      ),
      visual: (
        <>
          <MockTopbar
            right={
              <>
                <span className="team-chip">Visionários · Ana</span>
                <span className="help-link">?</span>
              </>
            }
          />
          <div className="mock-summary">Celulares da equipe (2/{MAX_DEVICES}) · adicionar celular</div>
          <div className="chips">
            <span className="chip ok">Ana (você)</span>
            <span className="chip ok">Bruno</span>
          </div>
        </>
      ),
    })
  }
  return steps
}

export function hostSteps(rounds: number): IntroStep[] {
  return [
    {
      title: 'Você comanda o pregão',
      text: (
        <>
          <p>Este celular controla a partida.</p>
          <p>
            São <strong>{rounds} meses</strong>, e cada mês é um <strong>pregão</strong>: você abre, as equipes enviam as
            boletas e você fecha para sair o ranking.
          </p>
        </>
      ),
      visual: (
        <MockTopbar
          right={
            <>
              <span>ABCDE</span>
              <span className="pill">Pré-abertura</span>
              <span className="help-link">?</span>
            </>
          }
        />
      ),
    },
    {
      title: 'Chame as equipes',
      text: (
        <>
          <p>
            Mostre o <strong>QR code</strong> ou dite o código. Cada equipe cria o próprio nome e pode ter até{' '}
            {MAX_DEVICES} celulares. De {MIN_TEAMS} a {MAX_TEAMS} equipes.
          </p>
          <p>
            <strong>Link</strong> mostra o QR de recuperação de uma equipe que perdeu o celular. <strong>Remover</strong>{' '}
            tira uma empresa da partida, inclusive no meio do jogo.
          </p>
        </>
      ),
      visual: (
        <ul className="team-list">
          {[
            ['VISI3', 'Os Visionários'],
            ['CAFE3', 'Café do Zé'],
          ].map(([ticker, name]) => (
            <li key={ticker}>
              <span className="stock-name">
                <TickerTag>{ticker}</TickerTag>
                <span className="team-name">{name}</span>
              </span>
              <span className="row">
                <span className="btn small ghost">Link</span>
                <span className="btn small ghost danger">Remover</span>
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      title: 'Configure a partida',
      text: (
        <>
          <p>
            Escolha a <strong>duração</strong>: rápida (3 meses), média (6), longa (12) ou personalizada. Ela só muda antes
            do mês 1. Se quiser, ligue o <strong>timer</strong> de cada pregão.
          </p>
          <p>
            <strong>Automático</strong> sorteia o evento e o dilema de cada mês; <strong>Manual</strong> deixa você escolher
            antes de abrir cada pregão.
          </p>
        </>
      ),
      visual: (
        <>
          <div className="field">
            <span className="field-label">Duração da partida</span>
            <MockSegmented options={['Rápido', 'Médio', 'Longo', 'Outro']} active={1} />
          </div>
          <div className="field">
            <span className="field-label">Eventos</span>
            <MockSegmented options={['Automático', 'Manual']} active={0} />
          </div>
        </>
      ),
    },
    {
      title: 'Abra o pregão',
      text: (
        <>
          <p>
            O botão verde <strong>Abrir pregão</strong> começa o mês e publica o plantão de notícias para todos.
          </p>
          <p>A lista mostra quem já enviou a boleta (✓ e o apelido de quem enviou) e quem ainda falta.</p>
          <p>
            Com o timer ligado, o relógio aparece para todos. Dá para <strong>pausar</strong> e dar <strong>+1 min</strong>;
            quando zera, as boletas travam e o pregão fecha sozinho.
          </p>
        </>
      ),
      visual: (
        <>
          <div className="round-clock panel normal running">
            <span className="clock-label">Tempo restante</span>
            <span className="clock-time">07:42</span>
            <span className="clock-track">
              <i style={{ width: '64%' }} />
            </span>
          </div>
          <span className="btn primary block">Abrir pregão · mês 1</span>
          <ul className="team-list">
            <li>
              <span className="team-name">Café do Zé</span>
              <span className="status-dot muted">… aguardando</span>
            </li>
            <li>
              <span className="team-name">Os Visionários</span>
              <span className="status-dot up">✓ Ana</span>
            </li>
          </ul>
        </>
      ),
    },
    {
      title: 'Feche o pregão',
      text: (
        <>
          <p>
            <strong>Fechar pregão</strong> calcula o mês e publica cotações e ranking, mesmo antes de o tempo acabar. Quem
            não enviou repete a decisão anterior (no mês 1, entra com uma cafeteria padrão).
          </p>
          <p>
            Fechou por engano? <strong>Reabrir pregão</strong> desfaz o fechamento.
          </p>
        </>
      ),
      visual: (
        <>
          <span className="btn primary block">Fechar pregão · mês 1</span>
          <span className="btn ghost block">Reabrir pregão do mês 1</span>
        </>
      ),
    },
    {
      title: 'Telão e final',
      text: (
        <>
          <p>
            Abra o link do <strong>Telão</strong> num computador ligado ao projetor: ele mostra esta explicação quando o
            mês 1 abrir. Em <strong>Links</strong>, guarde o acesso de organizador para outro aparelho.
          </p>
          <p>
            No final: pódio, <strong>Baixar planilha (CSV)</strong> e <strong>Imprimir</strong>. O <strong>?</strong> no
            topo abre esta explicação de novo.
          </p>
        </>
      ),
      visual: (
        <div className="stack-sm">
          <span className="btn primary block">Baixar planilha (CSV)</span>
          <span className="btn block">Imprimir / salvar PDF</span>
        </div>
      ),
    },
  ]
}
