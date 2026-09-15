import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { BUSINESSES, MAX_DEVICES, MAX_TEAMS, MIN_TEAMS, SCORE_WEIGHTS, START_CASH } from '../engine/config'
import { MODES, MODE_IDS, type ModeConfig } from '../engine/modes'
import type { ModeId } from '../engine/types'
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

function MockNews() {
  return (
    <div className="month-news">
      <div className="month-news-head">
        <span className="live-dot" />
        <span className="grow">Notícias do mês</span>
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

/** Passo com as regras especiais do modo de jogo. */
function modeStep(m: ModeConfig): IntroStep {
  return {
    title: `Modo ${m.label}`,
    text: (
      <>
        <p>{m.tagline}</p>
        <ul className="intro-list">
          {m.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="muted">Ensina: {m.teaches}</p>
      </>
    ),
    visual: (
      <div className="mock-mode">
        <span className="mode-icon big">{m.icon}</span>
        <div className="chips">
          {m.businesses.map((b) => (
            <span key={b} className="chip">
              {BUSINESSES[b].label}
            </span>
          ))}
        </div>
      </div>
    ),
  }
}

export function teamSteps({
  tv,
  dilemmas,
  luck,
  rounds,
  timer,
  mode = 'classico',
}: {
  tv?: boolean
  dilemmas: boolean
  luck: boolean
  rounds: number
  timer: boolean
  mode?: ModeId
}): IntroStep[] {
  const m = MODES[mode]
  const steps: IntroStep[] = [
    {
      title: 'Bem-vindos ao KarlMoney',
      text: (
        <>
          <p>
            Cada equipe abre uma empresa com <strong>{money(START_CASH)}</strong> e vira uma ação na {m.exchange.name}.
          </p>
          <p>
            São <strong>{rounds} meses</strong>. Em cada mês as equipes decidem, o organizador fecha o mês e sai o ranking.
          </p>
        </>
      ),
      visual: (
        <>
          <MockTopbar
            right={
              <>
                <span>MÊS 1/{rounds}</span>
                <span className="pill open">Mês aberto</span>
              </>
            }
          />
          <MockQuote ticker="VISI3" name="Os Visionários" value={IPO_PRICE} change="■ 0,0%" series={[IPO_PRICE]} />
          <MockQuote ticker="CAFE3" name="Café do Zé" value={IPO_PRICE} change="■ 0,0%" series={[IPO_PRICE]} />
        </>
      ),
    },
    {
      title: 'Leiam as notícias do mês',
      text: (
        <>
          <p>
            As <strong>notícias do mês</strong> mostram os eventos. Eles mudam a procura, os custos e os juros, e alguns duram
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
      visual: <MockNews />,
    },
    {
      title: 'Preencham as decisões',
      text: (
        <>
          <p>
            No formulário de <strong>decisões</strong> a equipe escolhe o que a empresa vai fazer no mês.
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
          <div className="decision-head">
            <span>Decisões · mês 1</span>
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
            Dá para alterar até o organizador <strong>fechar o mês</strong>. Todos os celulares da equipe podem enviar;
            vale o último envio.
          </p>
          {timer && (
            <p>
              Fiquem de olho no <strong>timer</strong> no topo da tela: quando ele zera, as decisões travam. Quem não enviou
              repete a decisão anterior (no mês 1, entra com a empresa padrão).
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
          <span className="btn primary block">Enviar decisões do mês 1</span>
          <div className="notice ok">Decisões enviadas por Ana às 14:02 ✓</div>
        </>
      ),
    },
    {
      title: 'Cotação, ranking e pontos',
      text: (
        <>
          <p>
            Quando o mês fecha, cada ação ganha uma <strong>cotação</strong>: valuation ÷ {SHARES.toLocaleString('pt-BR')}{' '}
            ações. Todas começam a {price(IPO_PRICE)}.
          </p>
          <p>
            Os <strong>pontos</strong> somam {pct(SCORE_WEIGHTS.valuation)} valuation, {pct(SCORE_WEIGHTS.cash)} caixa
            líquido e {pct(SCORE_WEIGHTS.reputation)} {m.reputationLabel.toLowerCase()}. {m.reputationLabel} sobe quando a
            equipe atende todos os clientes e cai quando deixa cliente sem atendimento.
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
            <span className="panel-title">
              {m.exchange.index} · {m.exchange.indexShort}
            </span>
            <span className="index-line">
              <span className="index-value">2.225</span>
              <span className="mono up small-text">▲ 2,4%</span>
            </span>
          </div>
        </>
      ),
    },
  ]

  if (m.rules.length) steps.splice(1, 0, modeStep(m))

  if (tv) {
    steps.push({
      title: 'Valendo!',
      text: (
        <>
          <p>
            O <strong>mês 1</strong> está aberto. Abram o jogo no celular da equipe, leiam as notícias e enviem as decisões.
          </p>
          <p>Cada equipe pode usar até {MAX_DEVICES} celulares. O botão “?” no celular mostra esta explicação de novo.</p>
        </>
      ),
      visual: (
        <div className="mock-bell">
          <span className="pill open">Mês aberto</span>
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
      title: 'Você comanda a partida',
      text: (
        <>
          <p>Este celular controla a partida.</p>
          <p>
            São <strong>{rounds} meses</strong>. Em cada mês você abre, as equipes enviam as decisões e você fecha para sair o ranking.
          </p>
        </>
      ),
      visual: (
        <MockTopbar
          right={
            <>
              <span>ABCDE</span>
              <span className="pill">Esperando equipes</span>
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
          <p>
            Faltou gente? Em <strong>Bots</strong>, adicione empresas que decidem sozinhas (fácil, médio ou difícil).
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
            Escolha o <strong>modo de jogo</strong> ({MODE_IDS.map((id) => MODES[id].label).join(', ')}) e a{' '}
            <strong>duração</strong>: rápida (3 meses), média (6), longa (12) ou personalizada. Os dois só mudam antes do
            mês 1. Se quiser, ligue o <strong>timer</strong> de cada mês.
          </p>
          <p>
            <strong>Automático</strong> sorteia o evento e o dilema de cada mês; <strong>Manual</strong> deixa você escolher
            antes de abrir cada mês.
          </p>
        </>
      ),
      visual: (
        <>
          <div className="field">
            <span className="field-label">Modo de jogo</span>
            <MockSegmented options={MODE_IDS.map((id) => `${MODES[id].icon} ${MODES[id].label}`)} active={0} />
          </div>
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
      title: 'Abra o mês',
      text: (
        <>
          <p>
            O botão verde <strong>Abrir mês</strong> começa o mês e publica as notícias para todos.
          </p>
          <p>A lista mostra quem já enviou as decisões (✓ e o apelido de quem enviou) e quem ainda falta.</p>
          <p>
            Com o timer ligado, o relógio aparece para todos. Dá para <strong>pausar</strong> e dar <strong>+1 min</strong>;
            quando zera, as decisões travam e o mês fecha sozinho.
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
          <span className="btn primary block">Abrir mês 1</span>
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
      title: 'Feche o mês',
      text: (
        <>
          <p>
            <strong>Fechar mês</strong> calcula o resultado e publica cotações e ranking, mesmo antes de o tempo acabar. Quem
            não enviou repete a decisão anterior (no mês 1, entra com a empresa padrão).
          </p>
          <p>
            Fechou por engano? <strong>Reabrir mês</strong> desfaz o fechamento.
          </p>
        </>
      ),
      visual: (
        <>
          <span className="btn primary block">Fechar mês 1</span>
          <span className="btn ghost block">Reabrir mês 1</span>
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
