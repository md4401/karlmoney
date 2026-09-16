# KarlMoney — Design

Jogo web de educação empreendedora. 4 equipes gerenciam um negócio por 6 meses (6 rounds),
cada uma em um celular. O organizador controla a partida pelo próprio celular. A cada mês,
um ranking estilo painel de bolsa mostra valuation, lucro/prejuízo, caixa, reputação e pontuação.

Uso previsto: 14/09/2026.

## 1. Decisões do produto

| Tema | Decisão |
|---|---|
| Plataforma | Site online (Vercel) + Supabase (banco e tempo real). Celulares precisam de internet (4G serve). |
| Acesso | Organizador cria a partida → QR code / link com código. 1 celular por equipe. |
| Equipes | De 2 a 30 (`MIN_TEAMS`/`MAX_TEAMS`). A procura da cidade cresce com o número de equipes. |
| Rounds | 6 (1 round = 1 mês). Sem timer. Organizador abre e fecha cada mês. |
| Capital inicial | R$ 50.000 para todas. |
| Mercado | Compartilhado: equipes no mesmo local disputam clientes. |
| Troca | Local pode mudar pagando taxa. Tipo de negócio é fixo. |
| Reputação | 0 a 100, começa em 50. |
| Caixa negativo | Empréstimo emergencial automático (8% ao mês) e −3 de reputação. |
| Eventos | Organizador escolhe ou sorteia um evento ao abrir cada mês. |
| Financiamento | Empréstimo bancário e investidor. |
| Visibilidade | Equipe vê o próprio relatório e o ranking. Não vê decisões das outras. |
| Resultados | Só números (sem textos explicativos). |
| Pontuação | 50% valuation + 25% caixa líquido + 25% reputação. |
| Relatório final | CSV para baixar + página imprimível (salvar como PDF). |
| Visual | Sério, painel de bolsa: fundo escuro, verde/vermelho, números tabulares. |
| Salvamento | Tudo no servidor. Fechar o navegador não perde nada. |

Fora do escopo desta versão: cartas especiais, conquistas, pesquisa de mercado, textos explicativos,
timer, contas de usuário.

## 2. Telas

Rotas (SPA):

- `/` — Início: "Criar partida" e "Entrar com código".
- `/host/:code` — Organizador. Acesso pelo token salvo no aparelho ou pelo link de recuperação
  `/host/:code#<token>`.
- `/j/:code` — Equipe. O QR code aponta para cá.
- `/tv/:code` — Telão (opcional): só o ranking em tela cheia.
- `/manual` — Manual do jogo (organizador, equipes, regras e fórmulas geradas a partir de `config.ts`).
  O botão `?` no topo de todas as telas abre o manual em outra aba.

### 2.1 Organizador
1. **Lobby:** QR code, link, código, link de recuperação do organizador, lista de equipes entrando
   (com botão remover). Botão "Começar mês 1" (mínimo 2 equipes).
2. **Abrir mês:** escolhe o evento (padrão "Sortear"; opções: cada evento ou "Sem evento").
3. **Mês aberto:** lista de equipes com ✓ quando enviaram. Botão "Fechar mês".
   - Mês 1: só fecha com todas as equipes enviadas (ou remove a equipe).
   - Meses 2–6: se faltar alguém, confirma "fechar mesmo assim" — quem não enviou repete a decisão
     anterior (sem empréstimo, investimento ou troca de local).
4. **Resultado do mês:** ranking completo. Botões "Abrir mês N+1" e "Reabrir mês" (desfaz o
   fechamento e volta ao mês aberto com as decisões preservadas).
5. **Fim (após mês 6):** ranking final, "Baixar CSV", "Imprimir relatório".

### 2.2 Equipe
1. **Entrar:** nome da equipe (único na partida). No lobby ou durante o mês 1 (equipe atrasada).
2. **Aguardando:** "Aguardando o organizador".
3. **Mês aberto:** banner do evento do mês + formulário de decisões + prévia de custos.
   Enviar pode ser repetido até o mês fechar (sobrescreve).
4. **Resultado:** relatório do mês da equipe + ranking.
5. **Fim:** ranking final e relatório da equipe.

Reentrada: token salvo no `localStorage` por código de partida. Reabrir o link volta ao estado atual.

### 2.3 Formulário de decisões
| Campo | Regra |
|---|---|
| Tipo de negócio | Só no mês 1. |
| Local | Mês 1: escolha livre dentro dos permitidos para o tipo. Meses 2–6: "trocar de local" com taxa. |
| Preço de venda (R$) | Entre 0,3× e 3× o preço de referência do tipo. |
| Qualidade | Econômica, padrão ou premium. |
| Funcionários | 1 até o máximo do tipo. |
| Estoque a comprar (unidades) | Só tipos com estoque. Mostra estoque que sobrou do mês anterior. |
| Marketing (R$) | ≥ 0. |
| Empréstimo bancário (R$) | Meses 1–5. Dívida bancária total ≤ R$ 30.000. |
| Investidor (R$) | Meses 1–5. Mostra a % que será entregue. Participação total do investidor ≤ 49%. |

Prévia (atualiza ao digitar): capacidade de atendimento, gastos previstos do mês (aluguel, salários,
estoque, marketing, parcelas e juros, taxa de troca, investimento inicial no mês 1), caixa atual e
caixa após os gastos, antes das vendas.

### 2.4 Relatório do mês (equipe)
Clientes que procuraram · atendidos · não atendidos · receita · impostos · aluguel · salários ·
mercadoria/custo variável · marketing · juros · taxa de troca · lucro/prejuízo · parcelas pagas ·
empréstimo/investimento recebido · caixa · dívida · estoque que sobrou · reputação (Δ) ·
valuation (Δ%) · participação da equipe · pontuação · posição.

### 2.5 Ranking
Posição · equipe (negócio, local) · valuation com ▲▼ % vs mês anterior · lucro/prejuízo do mês ·
caixa · reputação · pontuação. Celular: tabela com rolagem horizontal. Telão: tabela grande.

## 3. Motor do jogo

Módulo TypeScript puro (`src/engine`), sem dependência de rede. Todas as constantes em
`src/engine/config.ts`. Determinístico: o ruído aleatório usa semente `gameId + mês + teamId`,
então recalcular um mês dá o mesmo resultado.

### 3.1 Tipos de negócio (valores iniciais, ajustados pela simulação de balanceamento)

| | Cafeteria | Food truck | Loja de roupas | Academia | E-commerce | Startup de app |
|---|---|---|---|---|---|---|
| Preço referência | 18 | 25 | 150 | 120 | 90 | 15 |
| Demanda base (clientes/mês) | 2000 | 1600 | 220 | 260 | 500 | 2500 |
| Custo unitário (padrão) | 6,30 | 8,75 | 60 | 15 | 40 | 2 |
| Tem estoque | sim | sim | sim | não | sim | não |
| Perda do estoque que sobra | 80% | 80% | 5% | — | 0% | — |
| Salário c/ encargos | 3500 | 3200 | 3500 | 4000 | 3800 | 8000 |
| Capacidade por funcionário | 600 | 600 | 120 | 80 | 250 | 2000 |
| Máx. funcionários | 30 | 4 | 30 | 30 | 30 | 30 |
| Investimento inicial | 15000 | 12000 | 12000 | 30000 | 8000 | 20000 |
| Custo fixo do espaço | aluguel × 0,8 | aluguel × 0,3 | aluguel × 1,0 | aluguel × 1,5 | R$ 3.000 (plataforma) | R$ 2.500 (servidores) |
| Taxa de troca de local | 6000 | 1000 | 6000 | 6000 | — | — |
| Locais | físicos | físicos | físicos | físicos | online | online |
| Múltiplo de receita (mR) | 0,1 | 0,05 | 0,1 | 0,2 | 0,15 | 0,5 |
| Múltiplo de lucro (mL) | 2,5 | 2,0 | 2,5 | 3,0 | 2,5 | 0,5 |
| Rampa (meses 1–6) | .85 1 1 1 1 1 | .85 1 1 1 1 1 | .85 1 1 1 1 1 | .55 .7 .85 1 1 1 | .85 1 1 1 1 1 | .3 .5 .7 .9 1.1 1.3 |
| Volatilidade | 5% | 15% | 8% | 3% | 12% | 25% |

Sem estoque, o custo unitário é custo variável por cliente atendido.

### 3.2 Locais

| | Shopping | Centro | Bairro residencial | Perto da universidade | Zona turística | Online |
|---|---|---|---|---|---|---|
| Movimento | 1,2 | 1,4 | 0,6 | 1,0 | 1,2 | 1,0 |
| Aluguel base | 8000 | 5000 | 2000 | 3500 | 6500 | 0 |
| Sensibilidade a preço (e) | 0,8 | 1,4 | 1,0 | 1,8 | 0,6 | 1,6 |
| Sensibilidade a qualidade (sq) | 1,3 | 0,8 | 1,0 | 0,7 | 1,2 | 1,0 |
| Fidelidade (f) | 1,0 | 0,7 | 1,6 | 1,0 | 0,4 | 1,0 |
| Volatilidade extra | 5% | 5% | 3% | 5% | 15% | 5% |

Afinidade tipo × local físico:

| | Shopping | Centro | Bairro | Universidade | Turística |
|---|---|---|---|---|---|
| Cafeteria | 1,1 | 1,2 | 0,9 | 1,3 | 1,1 |
| Food truck | 0,6 | 1,2 | 0,8 | 1,3 | 1,2 |
| Loja de roupas | 1,4 | 1,1 | 0,6 | 0,7 | 1,0 |
| Academia | 0,9 | 1,0 | 1,4 | 1,2 | 0,5 |

E-commerce e startup: afinidade 1,0 no online.

### 3.3 Demanda
Para cada equipe *i* no mês *m*:

- `r = clamp(preço / preçoRef, 0.3, 3)`
- `atrPreço = r ^ (−e × multElasticidadeEvento)`
- `atrQualidade = 1 + (qBase − 1) × sq` — qBase: econômica 0,85 · padrão 1 · premium 1,2
- `mktEf = marketing + 0,5 × mktEf_anterior`
- `atrMarketing` = físico: `1 + 0,35 × ln(1 + mktEf/2000)`; online: `0,3 + 0,6 × ln(1 + mktEf/1500)`
- `atrReputação = max(0,3; 1 + (rep − 50)/100 × f)`
- `A = atrPreço × atrQualidade × atrMarketing × atrReputação`
- `ruído = uniforme[1 − v, 1 + v]`, com v = volatilidade do tipo + do local
- `base = demandaBase × movimento × afinidade × rampa[m] × multDemandaEvento × ruído`

Concorrência:
- **Tamanho da cidade:** `escala = max(1, √(nº de equipes ÷ 8))`. Sem isso, com 20–30 equipes metade
  terminava no prejuízo mesmo jogando bem (simulação em `scripts/balance.ts`).
- **Mesmo local e mesmo tipo** (grupo G, incluindo *i*):
  `D = escala × (1 + 0,5 × (|G| − 1)) × média_G(base × A) × A_i / Σ_G A`.
  Sozinho, isso vira `D = escala × base × A`.
- **Mesmo local físico, tipo diferente:** `D ×= max(0,75; Π penalidades)`, com penalidade 0,92 por outra
  equipe (0,80 entre cafeteria e food truck). No online não há essa penalidade.

### 3.4 Atendimento e estoque
- `capacidade = floor(funcionários × capacidadePorFuncionário × multCapacidade)` — multCapacidade:
  econômica 1,1 · padrão 1 · premium 0,8 (atendimento premium é mais demorado; sem isso o premium
  dominava todas as estratégias na simulação de balanceamento)
- Com estoque: `disponível = estoqueAnterior + compra`;
  `atendidos = floor(min(D, capacidade, disponível))`;
  `estoqueFinal = (disponível − atendidos) × (1 − perda)`.
- Sem estoque: `atendidos = floor(min(D, capacidade))`.
- `naoAtendidos = max(0, round(D) − atendidos)`.

### 3.5 Resultado financeiro (DRE do mês)
- `receita = atendidos × preço`
- `impostos = 6% × receita`
- `aluguel` = custo fixo do espaço (tabela 3.1)
- `salários = funcionários × salário × multSalárioEvento`
- `mercadoria` = com estoque: `compra × custoUnit × multQ × multCustoEvento`;
  sem estoque: `atendidos × custoUnit × multQ × multCustoEvento`.
  multQ: econômica 0,7 · padrão 1 · premium 1,5
- `juros = 3% × dívidaBancária + 8% × dívidaEmergencial` (saldos do início do mês)
- `taxaTroca` = taxa se trocou de local neste mês
- `lucro = receita − impostos − aluguel − salários − mercadoria − marketing − juros − taxaTroca`

Caixa:
- `amortização = dívidaInícioDoMês / (7 − m)`, calculado separado para a dívida bancária e a
  emergencial. Empréstimo novo do mês só começa a ser pago no mês seguinte. No mês 6, quita tudo.
- `caixa = caixaAnterior + empréstimoNovo + investimentoNovo − investimentoInicial(mês 1) + lucro − amortização`
- Se `caixa < 0`: `dívidaEmergencial += −caixa`, `caixa = 0`, reputação −3.

Equipamento: `investimentoInicial × 0,95^m` (só entra no valuation).

### 3.6 Financiamento
- **Banco:** meses 1–5, dívida bancária total ≤ R$ 30.000, 3% ao mês, pago em parcelas iguais
  até o mês 6. A equipe continua dona de 100%.
- **Investidor:** meses 1–5. `% entregue = valor / valuation do mês anterior` (mês 1: R$ 50.000).
  Participação total do investidor ≤ 49%. O dinheiro não é devolvido. Valuation e caixa na
  pontuação contam só a `participaçãoEquipe = 1 − participaçãoInvestidor`.

### 3.7 Reputação (0–100, começa em 50)
`Δ` é a soma de:
- **Atendimento:** `s = atendidos / D`. Se s ≥ 99,9%, +4; senão, `−round(20 × (1 − s))`.
  Se D = 0, conta 0.
- **Qualidade:** econômica −2 · padrão 0 · premium +2.
- **Preço abusivo:** −3 se r > limite (econômica 1,1 · padrão 1,4 · premium 1,9).
- **Empréstimo emergencial:** −3.
- **Evento:** efeito de reputação do evento, quando houver.

### 3.8 Valuation
- `ativos = equipamento + estoqueFinal × custoUnit`
- `operacional = max(0, 12 × (mR × receitaMédia + mL × lucroMédio))`, médias dos últimos até 3 meses
- `fatorRep = 0,5 + rep/100`
- `valuation = max(0, caixa − dívidas + ativos + operacional × fatorRep × multValuationEvento)`

### 3.9 Pontuação e ranking
- `v = valuation × participaçãoEquipe`
- `c = (caixa − dívidas) × participaçãoEquipe`
- `r = reputação`
- `norm(x) = 100 × max(0, x) / max(x de todas)`; se o máximo ≤ 0, todos 0.
- `pontos = 0,5 × norm(v) + 0,25 × norm(c) + 0,25 × norm(r)` (1 casa decimal).
- Ordem: pontos, desempate por valuation.

### 3.10 Eventos (versão 1 — substituída pela seção 8)
Escolhidos ao abrir o mês e mostrados às equipes antes das decisões. "Sortear" usa sorteio uniforme
entre os 10 eventos + "Sem evento".

| Evento | Efeito |
|---|---|
| Semana de chuvas | Food truck ×0,6 · zona turística ×0,8 · online ×1,15 |
| Feriado prolongado | Turística ×1,4 · shopping ×1,2 · centro ×0,8 · universidade ×0,7 |
| Crise econômica | Toda demanda ×0,85 · sensibilidade a preço ×1,3 |
| Inflação dos fornecedores | Mercadoria e custo variável ×1,25 |
| Febre fitness | Academia ×1,35 |
| Black Friday | E-commerce ×1,5 · loja de roupas ×1,2 · sensibilidade a preço ×1,2 |
| Aumento do salário mínimo | Salários ×1,15 |
| Volta às aulas | Universidade ×1,25 |
| Hype de tecnologia | Startup: demanda ×1,2 e valuation ×1,3 |
| Fiscalização sanitária | Cafeteria e food truck: econômica −6 de reputação, premium +2 |

Multiplicadores de tipo e local se multiplicam quando os dois se aplicam.

### 3.11 Balanceamento
`scripts/balance.ts` roda estratégias-exemplo (conservadora, agressiva em marketing, preço alto,
sub-dimensionada) em todos os tipos e locais por 6 meses e imprime caixa, lucro, valuation e
reputação. Critérios:
- Estratégia razoável em qualquer tipo termina com caixa positivo.
- Nenhum tipo domina em todas as estratégias.
- Decisão ruim (excesso de funcionários/estoque, falta de capacidade) gera prejuízo ou perda de
  reputação visível.

## 4. Arquitetura

- **Front:** Vite + React + TypeScript, react-router-dom, @supabase/supabase-js, qrcode.react.
  CSS próprio (sem framework). Deploy estático na Vercel com rewrite de SPA.
- **Autoridade:** o celular do organizador roda o motor ao fechar o mês e grava o resultado.
  As equipes só gravam decisões.
- **Tempo real:** assinatura Supabase Realtime em `games` e `teams` + consulta a cada 4 s como
  garantia em rede ruim. A consulta periódica busca só `status, round, updated_at`; o estado completo
  só é baixado quando `updated_at` muda (importante no 4G com muitas equipes).
- **Ações do organizador:** `src/lib/hostActions.ts` (abrir, fechar, reabrir, encerrar), usadas pela tela
  e pelo teste `scripts/e2e.ts`.

### 4.1 Banco (Supabase)
```
games(id uuid pk, code text unique, status text, round int, state jsonb, created_at, updated_at)
  status: lobby | open | closing | results | finished
  (closing trava novos envios enquanto o organizador calcula; se o cálculo falhar, dá para
  tentar de novo ou voltar para open)
game_secrets(game_id pk fk, host_token uuid)
teams(id uuid pk, game_id fk, name text, submitted_round int default 0, created_at, unique(game_id, name))
team_secrets(team_id pk fk, token uuid)
decisions(team_id fk, game_id fk, round int, data jsonb, updated_at, pk(team_id, round))
```
- RLS ligado em tudo. Leitura pública só em `games` e `teams`. Sem política em `*_secrets` e
  `decisions`: acesso só por funções.
- Funções `security definer`:
  - `create_game() → (game_id, code, host_token)`
  - `host_login(code, host_token) → game_id` — valida o link de recuperação
  - `join_game(code, name) → (team_id, token, game_id)` — lobby ou mês 1 aberto, máximo 30 equipes
  - `host_team_token(game_id, host_token, team_id)` — gera o link de recuperação de uma equipe
    (`/j/CODIGO#equipe=<id>:<token>`) para continuar num celular novo
  - `team_session(team_id, token) → (team, decisions)`
  - `submit_decision(team_id, token, round, data)` — só com status `open` e round atual; faz upsert;
    atualiza `teams.submitted_round`
  - `host_get_decisions(game_id, host_token, round)`
  - `host_update_game(game_id, host_token, status, round, state)`
  - `host_remove_team(game_id, host_token, team_id)`
- `games` e `teams` na publicação `supabase_realtime`.

### 4.2 Estado do jogo (`games.state`)
```ts
{
  version: 1,
  events: Record<number, EventId | 'none'>,
  teams: Record<TeamId, TeamState>,        // estado após o último mês fechado
  history: Array<{
    round: number,
    before: Record<TeamId, TeamState>,     // para "Reabrir mês"; só o último mês guarda (os outros ficam {})
    results: Record<TeamId, MonthResult>,
    ranking: RankingRow[]
  }>
}
```
`TeamState`: nome, tipo, local, caixa, dívida bancária, dívida emergencial, equipamento,
estoque, reputação, participação do investidor, mktEf, última decisão, histórico de receita e lucro,
valuation.

### 4.3 Estrutura de pastas
```
src/engine/   config.ts types.ts rng.ts demand.ts simulate.ts score.ts events.ts preview.ts (+ testes)
src/lib/      supabase.ts api.ts useGame.ts format.ts storage.ts
src/pages/    Home.tsx Host.tsx Team.tsx Tv.tsx
src/components/ RankingTable DecisionForm MonthReport QrPanel EventBanner TeamList
supabase/migrations/001_init.sql
scripts/balance.ts
vercel.json
```

## 5. Erros e casos-limite
- **Sem rede ao enviar:** mostra erro e mantém o formulário. Tentar de novo não duplica (upsert).
- **Organizador fecha o mês e o celular cai antes de gravar:** nada muda no banco. Fechar de novo
  recalcula o mesmo resultado (determinístico).
- **Fechamento errado:** "Reabrir mês" restaura `before`.
- **Organizador troca de aparelho:** link de recuperação com token.
- **Equipe entra duas vezes com o mesmo nome:** recusado. Organizador pode remover equipe no lobby
  (e no mês 1, antes de fechar).
- **Valores inválidos no formulário:** bloqueados no front e validados no motor (clamp).
- **Status errado para a ação** (ex.: enviar com mês fechado): a função recusa com mensagem.

## 6. Testes
- **Vitest no motor:** demanda e concorrência, estoque e perda, capacidade, DRE, amortização,
  empréstimo emergencial, investidor e limite de 49%, reputação, valuation, normalização da
  pontuação, eventos, determinismo, decisão repetida para quem não enviou.
- **Balanceamento:** `scripts/balance.ts` (seção 3.11), incluindo cenários de 4 a 30 equipes com negócio e
  local sorteados e com erro de dimensionamento.
- **Ponta a ponta automatizado:** `npm run e2e -- 30` joga 6 meses com 30 equipes no Supabase real e confere
  limites, segurança, reabrir mês, repetição de decisão, quitação da dívida, CSV e tamanho do estado.
- **Ponta a ponta:** partida completa no navegador contra o Supabase real (1 aba de organizador +
  4 abas de equipe), 6 meses, incluindo reabrir mês, troca de local, banco, investidor, CSV e
  layout de celular.

## 7. Entrega
- Repositório GitHub privado `karlmoney` (conta md4401).
- Projeto Supabase novo no plano grátis.
- Projeto Vercel conectado ao repositório, com variáveis `VITE_SUPABASE_URL` e
  `VITE_SUPABASE_ANON_KEY`.

## 8. Versão 2: eventos, sorte e azar, dilemas e vários celulares

Pedido do usuário depois do primeiro uso: equipe com 2 ou mais celulares e mecânica de eventos mais rica.
Decisões: organizador escolhe modo automático ou manual; demais opções seguiram as recomendações
(convite por QR na tela da equipe, qualquer celular envia e vale o último, apelido de quem enviou,
até 5 celulares, eventos longos + economia + sorte e azar + seguro + dilemas, intensidade escolhida
pelo organizador, funcionários ligados aos imprevistos).

### 8.1 Configuração da partida (`GameState.settings`)
| Campo | Valores | Padrão |
|---|---|---|
| `eventMode` | `auto` (evento e dilema sorteados ao abrir o mês) · `manual` (organizador escolhe ou sorteia) | `auto` |
| `luck` | sorte e azar por equipe + seguro | ligado |
| `dilemmas` | um dilema por mês a partir do mês 2 | ligado |
| `intensity` | leve ×0,5 · normal ×1 · forte ×1,5 | normal |

Editável no lobby e entre os meses. A intensidade multiplica o desvio de cada efeito
(`1 + (m − 1) × k`; somas × k) e a chance e o tamanho dos imprevistos.

### 8.2 Eventos gerais (`src/engine/events.ts`)
- 22 eventos com `duration` de 1 a 3 meses. `state.events[mês]` guarda o evento que começou no mês;
  `activeEvents` junta os que ainda estão em vigor e os efeitos se multiplicam.
- Novos tipos de efeito: juros (`bankRateAdd`, piso 0,5% ao mês), aluguel (`rentMult`), impostos (`taxAdd`),
  eficiência do marketing (`marketingMult`), custo por negócio (`costBusiness`), reputação para todos.
- Sorteio: não repete evento que já aconteceu (enquanto houver opções), não repete evento ativo e não começa
  evento longo enquanto outro longo está ativo.

### 8.3 Sorte e azar (`src/engine/luck.ts`)
- No máximo uma boa notícia e um azar por equipe por mês. Fase 1 (antes da procura): post viral e
  funcionário doente. Fase 2 (depois do atendimento): cliente corporativo, elogio, desconto do fornecedor,
  equipamento quebrado, furto, avaliação ruim, demissão (só com procura > 105% da capacidade), multa.
- Chances dependem das decisões (qualidade, preço abusivo, marketing, clientes sem atendimento, sobrecarga).
- Seguro: decisão mensal; custa 1,5% do investimento inicial (mínimo R$ 150) e cobre 80% de quebra e furto.
- Resultado em `MonthResult.luck`, `eventCosts` (líquido do seguro), `insuranceCost`, `extraRevenue`.

### 8.4 Dilemas (`src/engine/dilemmas.ts`)
Um por mês a partir do mês 2, igual para todos; cada equipe responde `accept`/`decline` na decisão
(quem não envia recusa). Sorteio sem repetição; reforma não aparece no mês 6.

| Dilema | Regra |
|---|---|
| Pedido grande | Lote = 25% da procura base, a 80% do preço; entrega com capacidade e estoque sobrando; multa de 30% do preço por unidade não entregue e reputação −5 |
| Influenciador | Paga R$ 4.000; 60% de chance de procura +30% |
| Pedido de aumento | Aceitar: salários +10%, capacidade +5%, reputação +2. Recusar: 35% de chance de greve (capacidade −30%) |
| Embalagem sustentável | Custo do produto +10%, reputação +4 |
| Fundo de investimento | Recebe 13% do valuation por 10% da empresa, se o investidor ficar ≤ 49% |
| Promoção relâmpago | Preço −30%, procura +60%, reputação +2 |
| Reforma com desconto | Paga 30% do investimento inicial (vira equipamento); procura ×1,08 nos meses seguintes (máx. ×1,25) |

### 8.5 Vários celulares por equipe
- Convite: a tela da equipe mostra QR/link `/j/CODIGO#equipe=<id>:<token>` (o mesmo formato do link de
  recuperação do organizador). O celular novo informa um apelido e entra.
- Quem está conectado: Supabase Realtime Presence no canal `equipe-<id>` (nada gravado no banco). Limite de 5
  celulares conectados, conferido na tela de convite.
- Identidade do aparelho: `sessionStorage` (`km:device`); apelido em `localStorage` (`km:nickname`).
- Banco (migração 003): `submit_decision(..., p_by, p_device)` devolve o horário gravado; `decisions` guarda
  `submitted_by`/`submitted_device`; `teams.last_submit_by/last_submit_at` avisam todos os celulares pelo tempo
  real; `team_session` devolve `meta` por mês.
- Formulário: se outro celular envia e este não mexeu no rascunho, o formulário é atualizado com aviso; se
  mexeu, aparece "Ver a decisão enviada" ou "Continuar editando". Vale sempre o último envio.
- Consulta periódica: a cada 15 s quando o tempo real está conectado, 4 s quando não.

### 8.6 Determinismo e testes
- Todo sorteio usa semente `gameId:mês:equipe:fluxo`; reabrir e fechar de novo dá o mesmo resultado.
- Vitest: 48 testes (eventos longos, intensidade, juros e impostos, sorteio sem repetição, seguro,
  imprevistos, cada dilema, dilemas desligados).
- `npm run e2e -- 30`: configuração manual → automático, crise de 3 meses, dilema escolhido e sorteado,
  seguro, dois celulares na mesma equipe, imprevistos, reabrir mês, CSV.
- `npm run balance`: com 30 equipes bem geridas, sorte e azar normal ou forte mantém 3 a 5 equipes no
  prejuízo (sem imprevistos: 4 a 5).

## 9. Versão 3 — intro e estilo bolsa de valores

Pedido: explicar o básico quando a partida começa e deixar o jogo com cara de bolsa. Opções escolhidas
(todas as recomendadas):

### 9.1 Intro (como jogar)
- Cartões passo a passo com Voltar, Próximo e Pular. Cada cartão desenha os botões ao lado da explicação.
- **Equipes:** abre sozinha quando o pregão fica aberto (mês 1 ou quando um celular novo entra). 6 passos:
  pregão, plantão, boleta, envio, cotação e pontos, botões do topo.
- **Organizador:** abre sozinha na pré-abertura (ao criar a partida). 6 passos sobre os botões dele.
- **Telão:** abre sozinha quando o mês 1 abre, letras grandes, avança a cada 16 s (setas e Esc também).
- Aparece uma vez por aparelho (`localStorage` `km:intro:<tela>:<código>`). O botão `?` do topo reabre
  (no telão, "Como jogar"); o manual fica no link "Manual completo".

### 9.2 Estilo bolsa
- **Código da ação:** 4 letras do nome (sem acento, ignorando artigos) + "3". Colisões usam outras letras do
  nome; a ordem de desempate é o id da equipe, então o código é o mesmo em todas as telas.
- **Cotação:** valuation ÷ 10.000 ações. IPO a R$ 5,00. A pontuação não muda.
- **Índice KarlMoney (IKM):** 1.000 × média dos valuations ÷ R$ 50.000.
- **Maiores altas e baixas:** 3 maiores variações positivas e negativas do mês.
- **Letreiro** no topo das telas da partida (organizador, equipe, telão) com IKM e cotações.
- **Plantão · notícias do mercado** no lugar do quadro de eventos; dilema como notícia.
- **Termos:** Pré-abertura, Pregão aberto, Fechando pregão, Pregão fechado; botões "Abrir pregão · mês N",
  "Fechar pregão · mês N", "Reabrir pregão do mês N". Continua mostrando "MÊS N/6".
- **Equipe (home broker):** gráfico da própria ação no topo e o formulário como "Boleta · mês N".
- Ranking com colunas Ação, Cotação (com variação) e minigráfico dos meses.
- CSV ganha as colunas "Ação" e "Cotação (R$)".
- Cores: mantidas (fundo escuro, verde e vermelho). Sem som.

## 10. Versão 4 — modos de jogo, timer e remover empresas

Respostas do organizador: duração de 2 a 48 meses; crescimento ajustado à duração; dois tempos de timer
(mês 1 e demais); timer desligado por padrão; tempo esgotado trava as decisões e fecha o mês; no mês 1
quem não enviou entra com empresa padrão; pausar, +1 min e desligar; vibração e alarme. Pedidos extras:
fechar o mês antes do tempo e remover empresas no meio do jogo.

### 10.1 Duração da partida
- `settings.rounds` (2 a 48, padrão 6). Modos na tela: Rápido (3), Médio (6), Longo (12) e Outro.
  Só muda antes do mês 1.
- `rampAt`: a curva de crescimento, escrita para 6 meses, é esticada ou encolhida para terminar em
  `min(meses da partida, 12)` meses (`RAMP_MAX_MONTHS`). Em 6 meses fica igual à versão anterior.
- Empréstimo e investidor até o penúltimo mês; parcelas divididas até o último mês; a reforma não
  aparece no último mês.
- Partidas antigas: `normalizeSettings` completa com 6 meses e timer desligado.
- Balanceamento (30 equipes, gestão equilibrada, 8 sorteios, pontos médios):
  - 3, 6 e 12 meses mantêm o equilíbrio da partida de 6 meses: e-commerce e startup perto de 75,
    loja, cafeteria e academia perto de 55, food truck perto de 37.
  - Com 24 meses ou mais, a startup vence a maioria dos sorteios (cerca de 93 pontos). Espalhar a
    curva pela partida inteira não mudou isso: a vantagem vem do múltiplo de receita alto acumulado
    por muitos meses. Fica registrado como comportamento conhecido das partidas muito longas.

### 10.2 Timer
- `settings.timer = { enabled, firstSeconds (15 min), otherSeconds (8 min) }`, desligado por padrão.
- Banco (`004_modes_timer.sql`):
  - `games.timer = { round, duration, deadline | null, remaining | null }`.
  - `host_timer(start | pause | resume | add | clear)`, `server_time()`.
  - `host_update_game` desliga o timer ao abrir, fechar ou reabrir um mês.
  - `submit_decision` recusa envios depois do fim (2 s de tolerância).
  - Mexer no timer não muda `updated_at`, então os aparelhos não baixam o estado inteiro.
- Os aparelhos contam pelo relógio do servidor (diferença medida com `server_time`).
- O relógio aparece:
  - no topo do organizador e das equipes;
  - no painel "Timer do mês" do organizador;
  - grande no telão.
  - Fica amarelo no último minuto e vermelho nos últimos 30 s.
- **Tempo esgotado:** o celular do organizador fecha o mês sozinho, uma vez por timer. Com a página
  fechada, fecha quando ela for aberta.
- **Controles:** iniciar (quando está desligado), pausar/continuar, +1 min e desligar.
- **Alertas:** os celulares vibram no último minuto e no fim; o telão toca alarme depois de "Ligar som
  do timer".

### 10.3 Fechar antes do tempo e remover empresas
- "Fechar mês" funciona a qualquer momento, com confirmação se faltam decisões.
- No mês 1, quem não enviou entra com a cafeteria padrão (`defaultDecision`, `submitted = false`).
- `host_remove_team` aceita esperando equipes, mês aberto e mês fechado. A empresa removida:
  - sai da tabela `teams`, e os celulares dela perdem o acesso;
  - some do próximo ranking e do letreiro;
  - continua no relatório dos meses já fechados, com o mesmo código de ação.

## 11. Versão 5 — ritmo pela duração

Pedido: partidas rápidas um pouco mais fáceis e o fim das partidas longas um pouco mais difícil.
Foram escolhidas todas as opções recomendadas. Código em `src/engine/pace.ts`; números em `PACE`
(`config.ts`).

### 11.1 Partidas rápidas
O efeito é inteiro com até 3 meses e pela metade com 4 ou 5 meses (`easyStrength`):
- procura +10%;
- azar com metade da chance e metade do prejuízo em dinheiro (e do estoque furtado);
- metade da reputação perdida por clientes sem atendimento.

### 11.2 Reta final das partidas longas
Vale para partidas de 9 meses ou mais (`finalStretch`):
- **Duração:** o último terço da partida (`ceil(meses ÷ 3)` meses). Em 12 meses, a reta final começa no
  mês 9; em 24 meses, no mês 17.
- **Progresso:** mês da reta final ÷ tamanho da reta final. No último mês, o progresso é 1.
- **Efeitos:**
  - procura × (1 − 0,15 × progresso);
  - sensibilidade a preço × (1 + 0,2 × progresso);
  - salários e aluguel × 1,02 elevado ao mês da reta final;
  - valuation: múltiplo de receita × (1 − 0,5 × progresso) e múltiplo de lucro × (1 + 0,25 × progresso).

### 11.3 Regras gerais
- Partidas de 6 a 8 meses não mudam.
- `settings.pace` vem ligado por padrão, e o organizador pode desligar.
- O ajuste aparece:
  - nas notícias do mês ("Mercado aquecido para empresas novas" ou "Mercado maduro · reta final");
  - na previsão de gastos (salários e aluguel);
  - no manual.

### 11.4 Simulação
30 equipes, sorte e azar ligados, 6 sorteios. Os números mostram a porcentagem de equipes com prejuízo
acumulado, com o ritmo desligado → ligado:

| Meses | Gestão boa | Erro de dimensionamento (80% da procura) |
|---|---|---|
| 3 | 13% → 9% | 14% → 11% (reputação média 38 → 44) |
| 4 | 12% → 11% | 14% → 11% |
| 6 | 11% → 11% | 13% → 13% |
| 12 | 7% → 8% | 23% → 26% |
| 24 | 5% → 7% | 28% → 32% |
| 48 | 3% → 5% | 32% → 43% |

A startup continua vencendo a maioria das partidas de 24 meses ou mais, mesmo com o múltiplo de
receita menor na reta final. A vantagem dela vem mais do lucro e do caixa acumulados do que da parte do
valuation baseada em receita.

## 12. Versão 6 — termos simples e modos de jogo

### 12.1 Termos mais simples
Os termos de bolsa da seção 9.2 ficaram difíceis para quem joga. Trocas:
- **Pregão** → **mês**: Esperando equipes, Mês aberto, Fechando o mês, Mês fechado; botões "Abrir mês N",
  "Fechar mês N", "Reabrir mês N".
- **Boleta** → **decisões**: "Decisões · mês N" e "Enviar decisões do mês N".
- **Plantão** → **Notícias do mês**.
- O resto do visual de bolsa continua (código da ação, cotação, índice, letreiro).

### 12.2 Modos de jogo
Pedido: vários modos de jogo escolhidos pelo organizador. Respostas: Clássico, Alimentação, Tecnologia e
Crime moderno com todos os negócios (tráfico, cassino, bar clandestino, contrabando, agiotagem e desmanche),
com atenção da polícia e batidas, dinheiro sujo lavado por empresa de fachada, propina com risco de denúncia
e guerra de território. Nas perguntas sem resposta valeu a recomendação: o organizador escolhe o modo antes do
mês 1, todas as equipes jogam no mesmo modo, e cada modo tem negócios, locais, eventos, dilemas,
imprevistos, nomes e cores próprios.
- `settings.mode` (padrão `classico`); `normalizeSettings` coloca partidas antigas no Clássico.
- `src/engine/modes.ts` define, para cada modo:
  - negócios (o primeiro é o de quem não envia as decisões no mês 1);
  - eventos que podem ser sorteados e dilemas;
  - nomes de imprevistos e textos de dilemas;
  - nome da bolsa, do índice e da reputação;
  - `mechanics`, as regras especiais que o motor aplica.
- Um negócio só abre nos locais com afinidade em `AFFINITY`.
- Telas:
  - seletor de modo na configuração (só antes do mês 1);
  - cor de destaque do modo (`data-mode` no topo da página);
  - sigla do índice no letreiro e nome do índice no resumo;
  - nome da reputação no ranking e nos relatórios;
  - passo "Modo X" na explicação das equipes;
  - no manual, tabelas de negócios, locais, eventos, imprevistos e dilemas do modo escolhido.
- Planilha: colunas Modo, Apps de entrega, Pedidos pelos apps, Taxa dos apps e Comida que estragou.
- `npm run balance -- <modo>` simula qualquer modo; o teste ponta a ponta joga 3 meses em cada modo especial.

### 12.3 Alimentação
- **Negócios:** lanchonete, pizzaria, restaurante sofisticado, padaria, food truck e cozinha só de delivery (local
  "Só delivery (apps)"). Bolsa do Sabor, Índice do Sabor (ISB); a reputação se chama avaliação e aparece também em
  estrelas.
- **Comida estraga:** toda sobra do estoque é jogada fora no fim do mês. O relatório mostra "Comida que estragou".
- **Apps de entrega:** decisão de cada mês ("Vender pelos apps" ou "Só no balcão").
  - procura × (1 + 35% × força do negócio nos apps × nota dos apps × eventos);
  - nota dos apps = 0,3 + 1,4 × avaliação ÷ 100 (avaliação 50 = 1);
  - taxa de 25% sobre as vendas que vieram pelos apps;
  - a cozinha só de delivery tem procura × nota dos apps e paga a taxa sobre tudo.
- **Avaliação pesa o dobro** na procura: 1 + (avaliação − 50) ÷ 100 × fidelidade × 2.
- **Eventos:** 11 novos (chuva com mais delivery, alta dos alimentos, vigilância sanitária, taxa dos apps, frete
  grátis, jogo da seleção, Dia dos Namorados, alimentação saudável, café da manhã, crítico gastronômico, gás) e 12
  do Clássico que fazem sentido no modo.
- **Balanceamento** (30 equipes, 6 sorteios, gestão equilibrada, 6 meses): lanchonete 62 pontos médios,
  restaurante 65, pizzaria e padaria 57, cozinha só de delivery 51, food truck 28.
  - Os apps valem a pena para lanchonete, pizzaria e restaurante; a padaria rende mais só no balcão; para o
    food truck dá quase o mesmo.
  - Comprar 50% a mais todo mês leva 28 a 30 das 30 equipes ao prejuízo (no Clássico, 21 a 25). Com a compra
    certa, só 0 a 1 equipe fica no prejuízo.
  - O food truck continua o mais fraco: tem no máximo 4 funcionários, a fila derruba a avaliação e ela pesa o
    dobro. Subir o preço ajuda.

### 12.4 Tecnologia
- **Negócios:** app de assinatura, software para empresas e estúdio de games (online), loja de eletrônicos e
  assistência técnica (pontos físicos). Bolsa Tech, Índice Tech (ITC).
- **Assinantes continuam** (app e software): assinantes do mês = os que continuam + os novos, até a capacidade.
  - cancelam = assinantes × cancelamento do negócio × qualidade × preço × reputação × eventos;
  - cancelamento do negócio: app 8% e software 4% ao mês;
  - qualidade: econômica ×1,3, padrão ×1, premium ×0,75;
  - preço: preço ÷ referência, entre ×0,6 e ×2;
  - reputação: 1,5 − reputação ÷ 100.
  - Novos assinantes caem conforme a empresa se aproxima do tamanho do mercado (`marketSize`: app 6.000,
    software 350 empresas).
  - Faltou capacidade: perde novos e antigos.
  - O relatório mostra assinantes no início, cancelaram, novos e no fim.
- **Salários altos:** R$ 8.500 (games), R$ 9.000 (app) e R$ 11.000 (software) por funcionário.
- **Produto leva meses:** app, software e games só vendem depois de acumular o trabalho necessário
  (funcionários × meses).
  - Numa partida de 6 meses: app 3, software 4 e games 6 pessoas-mês.
  - O trabalho acompanha a duração: ×0,5 com até 3 meses e ×2 a partir de 12.
  - Quem ainda desenvolve não vende e não disputa clientes.
  - Metade dos salários desse trabalho vira valor do produto (equipamentos).
  - O estúdio de games tem procura +50% no primeiro mês de vendas.
- **Eventos:** 12 novos (inteligência artificial, vazamento de dados, nuvem cara, falta de chips, celular novo,
  feira de games, lei de dados, guerra por programadores, Black Friday, dólar, taxa das lojas de apps, internet
  fora do ar) e 10 do Clássico. Novos modificadores: salário por negócio, custo dos servidores e cancelamento.
- **Balanceamento** (30 equipes, 6 sorteios, gestão equilibrada, pontos médios):
  - 3 meses: games 76, loja de eletrônicos 59, assistência 51, app 47, software 46;
  - 6 meses: app 73, games 63, loja 60, assistência 50, software 46;
  - 24 a 48 meses: app 95 a 97, software 85 a 96, games 60, loja 45 a 48, assistência 35 a 37.
  - Como a startup no Clássico, os negócios de assinatura dominam as partidas longas: a receita recorrente
    acumula. O tamanho do mercado limita esse crescimento, mas não elimina a vantagem.
  - Software para empresas sofre em partidas curtas: paga salários altos antes de vender.

### 12.5 Crime
- **Negócios:** ponto de tráfico, cassino clandestino, bar clandestino, contrabando, agiotagem e desmanche de
  carros.
  - Locais próprios: zona portuária, centro velho, rua da vida noturna, bairro nobre, zona industrial e estrada
    da fronteira.
  - Bolsa do Submundo, Índice do Submundo (ISM); a reputação se chama respeito.
  - Cor amarela com faixa de fita policial no topo.
  - Sem impostos e sem seguro.
- **Atenção da polícia** (0 a 100, começa em 10), a cada mês:
  - soma a atenção do negócio × (atendidos ÷ procura base, de 0,3 a 2), a atenção do local, marketing ÷ 2.500,
    +12 se atacou, +3 por ataque recebido e eventos;
  - cai 5 sozinha;
  - cai 25 depois de uma batida.
- **Batida:** chance = (atenção no começo do mês − 20) ÷ 100 × intensidade × eventos, até 60%.
  - Capacidade −30% no mês.
  - Apreende 50% do dinheiro sujo não lavado e do estoque. Cada R$ 2.000 de seguranças tira 5 pontos, até 20%.
  - Advogado de R$ 3.000 e respeito −5.
- **Dinheiro sujo:** o lucro do mês vai para o dinheiro sujo; prejuízo sai do caixa limpo.
  - Lavagem = menor valor entre o pedido, o sujo e o limite da fachada; o caixa recebe o lavado menos a taxa.
  - Fachadas (só dá para trocar por uma maior; a antiga é vendida pela metade):
    - sem fachada (doleiro): até R$ 8.000 por mês, taxa de 35%;
    - lava-jato: R$ 12.000, lava até R$ 15.000, taxa de 15%;
    - restaurante: R$ 25.000, lava até R$ 35.000, taxa de 12%;
    - casa de câmbio: R$ 45.000, lava até R$ 80.000, taxa de 10%.
  - O dinheiro sujo vale metade no valuation e fica fora do caixa dos pontos.
- **Propina:** cada R$ 250 tiram 1 de atenção, até 30.
  - Risco de denúncia: 5% + 1 ponto a cada R$ 200, até 40%.
  - Denunciada: atenção +15 e respeito −3.
- **Guerra de território:** "Atacar os rivais" custa R$ 5.000 e disputa cada empresa do mesmo local.
  - Chance de vencer = 50% + (seguranças − do rival) ÷ 20.000 + (respeito − do rival) ÷ 200, de 20% a 80%.
  - Vencer: procura +12% por rival (até +36%) e respeito +3; o rival perde 25% da procura e 3 de respeito.
  - Perder: respeito −4; o rival ganha 2.
  - Sem rivais no local, o ataque não acontece e não custa nada.
- **Telas:** painéis Polícia (barra de atenção, chance de batida, propina e seguranças), Dinheiro sujo (fachadas e
  lavagem) e Território; seção "Submundo" no relatório; colunas do crime na planilha.
- **Eventos:** 12 novos (operação policial, delegado linha-dura, eleição, guerra entre facções, apreensão no porto,
  Carnaval, Receita Federal, fronteira fechada, milícia, informante, peças de carro em falta, onda de calotes) e 5
  do Clássico. Dilemas sem influenciador e sem embalagem sustentável.
- **Balanceamento** (30 equipes, 6 sorteios, gestão equilibrada com lavagem, lava-jato no mês 2 e R$ 2.000 de
  seguranças):
  - sem sorte e azar, 6 meses: bar clandestino 74 pontos médios, tráfico 73, agiotagem 65, cassino 63,
    desmanche 60, contrabando 59;
  - com sorte, azar e batidas, 6 meses: bar 64, agiotagem 64, tráfico 60, cassino 56, desmanche 53,
    contrabando 50;
  - em 48 meses com batidas, agiotagem (68 a 76) e bar (67 a 68) lideram; contrabando (33 a 38) e desmanche
    (34 a 42) ficam para trás. Negócio que chama atenção sofre mais batidas ao longo do tempo.

### 12.6 Correção: atender todos os clientes
A procura era arredondada e os atendidos, arredondados para baixo. Mesmo com capacidade e estoque sobrando, às
vezes sobrava 1 cliente "sem atendimento", e a equipe perdia o bônus de reputação por atender todos. Agora os
atendidos são calculados sobre a procura já arredondada. Isso vale para todos os modos: as reputações das tabelas
de balanceamento anteriores podem ficar alguns pontos acima.

## 13. Versão 7 — bots

Pedido: jogar com bots, sozinho ou com o organizador completando partidas de pessoas. Valeram todas as opções
recomendadas:
- botão "Jogar contra bots" na tela inicial;
- três níveis (fácil, médio e difícil) escolhidos para cada bot;
- bots entram antes do mês 1 ou com o mês 1 aberto, como as equipes de pessoas;
- entram no ranking, no pódio, no letreiro e na planilha, com 🤖 no nome;
- no jogo sozinho o jogador fecha o mês, sem timer;
- o organizador que também joga vê os botões de abrir e fechar o mês na tela da equipe;
- nomes automáticos que dá para trocar;
- todos os níveis usam as regras do modo.

### 13.1 Como funciona
- Bot é uma equipe comum (tabela `teams`, criada com `join_game`) marcada em `state.bots` (id da equipe → nível).
  Não houve mudança no banco.
- O aparelho do organizador decide pelos bots:
  - ao abrir o mês, `submitBotDecisions` envia as decisões com `submit_decision` (token pego com `host_team_token`),
    como se cada bot tivesse enviado pelo celular ("🤖 Bot" na lista de equipes);
  - ao fechar, um bot sem decisão (o celular do organizador fechou no meio) decide na hora, com a mesma escolha que
    faria ao abrir: `botDecisionsFor` não sorteia nada fora da semente e segue a ordem das equipes.
- `addBots` cria os bots e grava os níveis partindo do estado mais novo do servidor. Com o mês 1 aberto, os bots novos
  já decidem, e o timer continua correndo.
- Os bots usam só o que uma equipe de pessoas sabe: o próprio resultado, as notícias e o ranking (negócio e local das
  outras empresas).

### 13.2 Níveis (`src/engine/bots.ts`)
- **Fácil:**
  - sorteia negócio e local;
  - erra de −40% a +50% no estoque e nos funcionários;
  - sorteia preço (75% a 135% da referência), qualidade, marketing e respostas aos dilemas;
  - não pega empréstimo nem seguro.
- **Médio:**
  - sorteia o negócio e escolhe um dos 2 melhores locais;
  - usa a procura do mês anterior (corrigida pelos eventos) com 5% de folga;
  - preço de referência e marketing fixo;
  - aceita os dilemas simples;
  - usa apps no Alimentação; lava o dinheiro e compra um lava-jato no Crime;
  - pega empréstimo para não fechar o mês no vermelho.
- **Difícil:**
  - abre entre os 4 negócios e locais mais lucrativos pelas tabelas, espalhando os bots;
  - estima a procura simulando o mês com o motor, com as outras empresas na decisão padrão do negócio delas;
  - usa premium onde o cliente valoriza qualidade e sobra capacidade, e sobe o preço quando falta capacidade;
  - decide os apps pela conta de margem e taxa, e os dilemas pelos números;
  - no Crime, troca por fachadas maiores, paga propina e seguranças com atenção alta e ataca quando tem respeito;
  - na Tecnologia, monta a equipe para o produto ficar pronto em até 2 meses.

### 13.3 Telas
- **Tela inicial:** "Jogar contra bots" abre `/solo` (nome da empresa, apelido, modo, duração, quantos bots e
  dificuldade). Cria a partida, entra com a empresa, adiciona os bots e abre o mês 1, sem timer.
- **Organizador:** painel "Bots" antes do mês 1 e com o mês 1 aberto (dificuldade, quantos e nome). A lista de
  equipes mostra o nível do bot e esconde o link de recuperação.
- **Tela da equipe, com o acesso de organizador no aparelho:** painel "Controles da partida" (abrir mês, fechar mês
  com aviso de quem não enviou, tentar de novo e encerrar) e fechamento automático quando o timer acaba.
- **Manual:** seção "Bots". **Planilha:** coluna "Bot" com o nível.

### 13.4 Comparação dos níveis
`npm run bots`: 30 bots (10 de cada nível), eventos e dilemas sorteados, sorte e azar ligados, 4 sorteios por linha.
Pontos médios no fim da partida:

| Meses | Modo | Fácil | Médio | Difícil |
|---|---|---|---|---|
| 3 | Clássico | 30 | 49 | 54 |
| 3 | Alimentação | 32 | 44 | 50 |
| 3 | Tecnologia | 29 | 51 | 59 |
| 3 | Crime | 36 | 49 | 66 |
| 6 | Clássico | 26 | 59 | 60 |
| 6 | Alimentação | 19 | 39 | 56 |
| 6 | Tecnologia | 28 | 60 | 65 |
| 6 | Crime | 22 | 45 | 59 |
| 12 | Clássico | 13 | 45 | 53 |
| 12 | Alimentação | 9 | 31 | 46 |
| 12 | Tecnologia | 21 | 54 | 57 |
| 12 | Crime | 11 | 44 | 60 |

- O difícil vence 3 ou 4 dos 4 sorteios de cada linha.
- O fácil termina com prejuízo acumulado em 23% a 70% das partidas.
- No Clássico de 6 meses, médio e difícil ficam perto (59 e 60). Antes do ajuste, o difícil abria food truck demais
  (capacidade máxima de 4 funcionários) e ficava atrás do médio.

## 14. Versão 8 — modos Online a Economia completa

Pedido: criar os modos d a l da lista de ideias (Online, Matéria-prima, Indústria, Varejo, Serviços, Turismo e lazer,
Transporte e logística, Construção e imóveis e Economia completa). A resposta foi "Começe", então valeram todas as
recomendações:
- um modo por vez, na ordem da lista, publicado quando estiver pronto e testado; Economia completa por último;
- nos modos com datas, o organizador escolhe o mês de início (padrão: o mês atual);
- Matéria-prima: cotação no começo do mês com previsão que pode errar, preço que cai até 15% quando todos vendem muito
  e venda antecipada;
- Turismo e lazer: reservas com sinal, cancelamentos, política de cancelamento e overbooking;
- Construção e imóveis: financiamento próprio de até 70% do custo, com parcelas que passam do fim da partida;
- Economia completa: mercado automático entre equipes, com fornecedor e comprador de fora, e três cadeias (alimentos,
  roupas e móveis).

### 14.1 Etapas do fechamento por modo
O fechamento do mês ganhou pontos de encaixe para os modos novos (`src/engine/sector.ts`). Nenhum número dos modos
anteriores mudou: 48 partidas gravadas antes e depois (bots e decisões sorteadas nos 4 modos) deram o mesmo resultado.
- `prepare`: ajusta cada equipe preparada (procura base e atratividade).
- `market`: calcula o mercado do mês com todas as equipes (ex.: preço dos anúncios).
- `group`: junta negócios diferentes na mesma disputa por clientes.
- `settle`: troca ou ajusta a operação do mês (a operação geral é `operate`, em `src/engine/operation.ts`) e, depois do
  caixa, devolve reputação, patrimônio, estado da equipe e seção do resultado.
- Cada modo novo fica em `src/engine/sectors/<modo>.ts`; `sectorRules(modo)` escolhe as etapas.

### 14.2 Online
- **Negócios:** loja virtual, loja em marketplace, curso online, canal de vídeos e revenda sem estoque, todos no local
  "Online". Bolsa Digital, Índice Digital (IDG); a reputação se chama avaliação e aparece também em estrelas.
- **Mesmo mercado do país:** loja virtual, loja em marketplace e revenda sem estoque disputam os mesmos compradores
  (`market: 'produtos'`). Curso e canal têm clientes próprios.
- **Leilão de anúncios:** preço dos anúncios = √(gasto médio das empresas com anúncios ÷ 3.000) × eventos, de ×0,6 a
  ×2,5. O anúncio efetivo é dividido por esse preço.
  - Procura sem anúncio de cada negócio (`organicReach`, no lugar dos 0,3 do online): loja virtual 0,2, marketplace
    0,8, curso 0,3, canal 0,5 e revenda 0,2.
- **Clientes que voltam:** atendidos do mês anterior × volta do negócio × (0,8 + avaliação ÷ 250) × qualidade
  (econômica ×0,85, premium ×1,15), até 85%.
  - Entram na procura sem disputar a concorrência, mas precisam de capacidade e estoque.
  - Volta de cada negócio: loja virtual 25%, marketplace 10%, curso 10%, canal 60% e revenda 8%.
  - O relatório mostra clientes novos, os que voltaram e quanto o anúncio custou por cliente novo.
- **Taxa da plataforma** sobre a receita: loja virtual 5%, marketplace 14%, curso 10%, canal 30% e revenda 8%.
- **Outros:**
  - o canal ganha R$ 3 de anúncios por membro atendido (entra na receita extra);
  - na loja em marketplace o cliente é 1,3× mais sensível a preço;
  - a revenda sem estoque perde 2 de avaliação por mês pela entrega demorada (no premium, não perde).
- **Telas:**
  - nos cartões dos negócios, taxa da plataforma, clientes que voltam e procura sem anúncio;
  - o campo Marketing vira "Anúncios", com o preço dos anúncios e o gasto médio do mês anterior;
  - painel "Clientes e anúncios" com os clientes que devem voltar e o custo do anúncio por cliente novo;
  - seção "Clientes e anúncios" no relatório e colunas novas na planilha.
- **Eventos:** 13 novos (eleições disputam os anúncios, Black Friday, plataformas sobem as taxas, frete grátis nos
  marketplaces, greve dos Correios, taxa sobre compras internacionais, febre dos vídeos curtos, anunciantes cortam verbas,
  inteligência artificial ensina de graça, promessa de ano novo, golpes na internet, dólar e algoritmo das redes) e 6 do
  Clássico.
- **Bots:** o difícil testa gastos com anúncios de R$ 0 a R$ 12.000 com o motor do jogo e fica com o que deixa mais
  dinheiro, contando os clientes que voltam nos meses que faltam.
- **Balanceamento** (30 equipes, 6 sorteios, gestão equilibrada com R$ 3.000 de anúncios, pontos médios):
  - com sorte e azar, 6 meses: loja virtual 87, loja em marketplace 87, curso 74, canal 66 e revenda 49;
  - 3 meses: marketplace 91, loja virtual 84, curso 74, revenda 58 e canal 51;
  - 24 a 48 meses: o canal lidera (95 a 97), como a startup no Clássico, porque os membros se acumulam;
  - sozinho, 6 meses: sem anúncios a loja virtual lucra R$ 6 mil (R$ 102 mil com R$ 3.000 por mês); o marketplace, que
    traz compradores sem anúncio, lucra R$ 55 mil (R$ 114 mil com anúncios); gastar R$ 15.000 por mês rende menos que
    R$ 3.000 em todos os negócios;
  - a revenda sem estoque é a mais fraca, como o food truck: margem apertada e avaliação caindo, mas o investimento
    inicial é o menor (R$ 3.000);
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 42, 35 e 30; médio 50, 53 e 57; difícil 74, 77 e 74.

### 14.3 Matéria-prima
- **Negócios:** fazenda de grãos, fazenda de café, criação de gado, mineradora, madeireira e pesca.
  - Os locais são regiões (Centro-Oeste, Sul, Sudeste, Norte e Litoral). Mudam a produtividade (quanto cada
    trabalhador produz), o arrendamento e o frete (de 2% a 8% do valor vendido).
  - Bolsa de Mercadorias, Índice das Commodities (ICM).
- **Cotação do mercado:** o preço é igual para todos e fica gravado quando o mês abre (`state.quotes`, com
  `openMonthMarket`; sem ele, o fechamento calcula a mesma cotação).
  - abertura = fechamento anterior + 50% × (alvo − fechamento anterior) ± oscilação do produto; alvo = referência ×
    eventos;
  - previsão do mês seguinte com erro de até metade da oscilação;
  - fechamento = abertura × (1 − 0,15 × (vendido ÷ normal − 1)), de ×0,85 a ×1,05; normal = produção normal × equipes
    que tinham o que vender.
- **Decisões:** trabalhadores, quanto começar a produzir, quanto vender e venda antecipada. Não há preço,
  qualidade, estoque comprado nem marketing.
- **Produção:**
  - grãos, café, gado e madeira ficam prontos em 2 meses; minério e pesca, em 1; em partidas de até 4 meses, tudo em 1;
  - eventos de clima mudam a produção pronta, e cada propriedade ainda varia ±10%;
  - no mês 1 a propriedade vem com um mês de produção normal no estoque. Sem ele, os negócios de 2 meses caíam no
    empréstimo emergencial.
- **Estoque:** paga armazenagem e perde uma parte por mês (pesca 25%). No valuation, vale a cotação de fechamento.
- **Custo do vendido:** os insumos saem do caixa quando a produção começa, mas só viram despesa quando ela é vendida ou
  se perde. A produção a caminho entra no valuation pelo custo.
  - Na primeira versão os insumos eram despesa na compra: produzir nos últimos meses derrubava o lucro e 31% a 41% das
    equipes terminavam com prejuízo nas partidas de 6 meses; com o custo do vendido, 6% a 10%.
- **Venda antecipada:** trava a cotação de abertura para entregar no mês seguinte e é entregue antes das outras vendas.
  - O que faltar paga multa de 30% do preço travado e reputação −5; entregar tudo dá +2.
  - Não vale no último mês.
- **Seguro:** paga 80% da produção que o clima levar, pela cotação de abertura.
- **Reputação:** não sobe nem cai pelo atendimento, porque não há clientes.
- **Telas:**
  - cotações do mês e previsão nas notícias do mês (organizador, equipes e telão);
  - painéis "Cotação", "Produção e vendas" (com "Vender tudo") e "Produção a caminho";
  - seção "Produção e vendas" no relatório e colunas novas na planilha.
- **Eventos:** 15 novos (seca, geada, chuvas fortes, clima perfeito, El Niño, China compra mais, safra recorde,
  construção desacelera na China, dólar, defeso da pesca, febre aftosa, greve dos caminhoneiros, praga, boom da
  construção e fiscalização ambiental) e 5 do Clássico. Dilemas sem influenciador e sem promoção.
- **Bots:** o médio produz o normal e vende tudo. O difícil produz mais quando a margem compensa, guarda quando a
  previsão é de alta e vende antecipado quando é de queda. Os dois param de produzir o que ficaria pronto depois do fim.
- **Balanceamento** (`npm run balance -- materia_prima`; 30 equipes, 6 sorteios, produção normal, pontos médios):
  - com sorte e azar, 6 meses: mineradora 70, pesca 65, madeireira 65, grãos 64, café 58 e gado 58;
  - 3 meses: gado 78, grãos 77, pesca 76, café 74, madeireira 66 e mineradora 62;
  - 12 e 24 meses: grãos 72, pesca 62 a 66, café 54 a 65, madeireira 61 a 65, gado 54 a 65 e mineradora 52 a 54;
  - todos produzindo o dobro, a cotação média cai para 86% da referência e a valuation mediana vai de R$ 466 mil para
    R$ 31 mil;
  - parar de produzir o que ficaria pronto depois do fim leva a valuation mediana a R$ 548 mil;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 53, 34 e 37; médio 66, 57 e 55; difícil 80, 73 e 74.

### 14.4 Indústria
- **Negócios:** fábrica de roupas, de móveis, de bebidas e de alimentos.
  - Locais: polo industrial, perto da capital (mais pedidos e galpão mais caro), interior com incentivo fiscal
    (impostos 3 pontos menores) e perto do porto (matéria-prima 8% mais barata). Fábricas de negócios diferentes no
    mesmo local não disputam os pedidos.
  - Bolsa da Indústria, Índice Industrial (IIN).
- **Decisões:** preço, qualidade, marketing e funcionários, mais máquinas (1 a 12), matéria-prima comprada (no lugar
  do estoque), quanto produzir e desconto por volume (0 a 30%).
- **Produção:** o menor valor entre funcionários × produção por funcionário e máquinas × produção por máquina, até a
  matéria-prima que houver (cada unidade gasta 1). A energia é paga por unidade produzida.
- **Máquinas:** a fábrica começa com as máquinas do negócio (bebidas 1, as outras 2), sem pagar por elas. Compra pelo
  preço do mês; a usada sai pela metade do preço de uma nova. Perdem 2% do valor por mês e entram no valuation pelo
  valor atual.
- **Matéria-prima:** comprar 3 vezes a procura base do negócio ou mais dá 5% de desconto; 6 vezes, 10%. O custo fica
  no estoque e vira despesa quando a matéria-prima é usada ou se perde (bebidas 2% e alimentos 5% ao mês).
- **Atacado:** pedidos = normais (com a concorrência) + grandes; grandes = normais × desconto × 2, pagando o preço com
  o desconto.
- **Custo por unidade produzida** (só no relatório): (matéria-prima usada + energia + salários + aluguel + desgaste das
  máquinas) ÷ produzido.
- **Valuation:** máquinas pelo valor atual, matéria-prima pelo custo e produtos prontos pelo custo de produção. O
  múltiplo de receita é 0,05 (metade do Clássico), porque a margem é fina e o valor vem do lucro.
- **Telas:**
  - painéis "Fábrica" (máquinas, produção e o que limita a produção) e "Atacado";
  - cartões dos locais com impostos e matéria-prima; resumo com máquinas compradas ou vendidas e vendas previstas;
  - seção "Fábrica" no relatório e colunas novas na planilha.
- **Eventos:** 16 novos (algodão, madeira, trigo e embalagens mais caros, conta de luz mais cara, apagão, lojas
  vendendo muito, Black Friday, importados baratos, verão forte, inverno rigoroso, onda de reformas, greve dos
  caminhoneiros, feira de máquinas com desconto, crédito barato para a indústria e fiscalização do trabalho) e 6 do
  Clássico. Todos os dilemas, com textos de fábrica.
- **Bots:** o fácil erra as quantidades e sorteia o desconto, mas não vende abaixo de 90% da referência nem faz
  premium sem preço de premium. O médio produz para os pedidos do mês anterior e dá 5% de desconto quando a margem
  permite. O difícil simula o mês, escolhe o desconto que dá mais lucro e compra lote grande quando sobra caixa e a
  matéria-prima não estraga.
- **Balanceamento** (`npm run balance -- industria`):
  - na primeira versão, a margem era de 28% a 31% e uma fábrica sozinha valia de R$ 1,1 mi a R$ 3,1 mi em 6 meses; o
    desconto por volume de 15% dava +55%. Ficaram: matéria-prima mais cara (roupas 26, móveis 340, bebidas 18,5 e
    alimentos 25), múltiplo de receita 0,05, pedidos grandes ×2 (eram ×4), faixas de compra de 3 e 6 vezes (eram 2 e
    4, com 8% e 15%) e menos pedidos perto da capital;
  - sozinha, 6 meses, gestão equilibrada: R$ 641 mil a R$ 1,13 mi, com margem de 10% a 22%;
  - 30 equipes, 6 sorteios, pontos médios: roupas 59, móveis 67, bebidas 66 e alimentos 65 (de 3 a 48 meses, ±2);
  - desconto por volume de 15%: valuation +13% a +18%; de 30%: −3% a −22%. Compra grande: −2% a −21% (bebidas e
    alimentos perdem a matéria-prima guardada). Produzir o dobro dá prejuízo;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 47, 42 e 28; médio 51, 47 e 51; difícil 63, 69 e 72.

### 14.5 Varejo
- **Calendário (vale para os próximos modos com datas):** `settings.startMonth` (1 a 12) é o mês do calendário do
  mês 1. O organizador escolhe em "Mês de início" (padrão: o mês atual, gravado ao trocar de modo ou ao abrir o mês
  1). As telas mostram "Mês 3 · novembro" e "MÊS 3/6 · NOV"; as notícias do mês trazem as datas e a procura de cada
  negócio neste mês e no seguinte. Partidas sem o campo começam em janeiro.
- **Negócios:** supermercado, farmácia, loja de roupas, papelaria e material de construção.
  - Locais próprios, sem penalidade entre negócios diferentes: rua comercial, shopping center, bairro residencial,
    avenida com estacionamento e perto das escolas.
  - Bolsa do Varejo, Índice do Varejo (IVJ).
- **Datas:** cada negócio tem a procura dos 12 meses do ano (Natal, Dia das Mães, volta às aulas, Black Friday, inverno,
  chuvas). Roupas vão de ×0,8 a ×1,5 e papelaria de ×0,85 a ×1,7; supermercado, farmácia e material mudam menos.
- **Decisões:** as de sempre, com a compra de estoque chamada de compra de mercadoria, mais a liquidação (0 a 50%).
- **Estoque em lotes** (`stockLots`, do mais antigo para o mais novo, com o custo e os meses na loja):
  - a loja vende no máximo parte da compra do mês (supermercado 90%, farmácia 80%, papelaria 75%, material 70% e
    roupas 65%): prateleira vazia não vende;
  - o que sobrou do mês passado vende primeiro, mas na metade desse ritmo;
  - do que continua parado no fim do mês, uma parte se perde (roupas 20%, supermercado 10%, papelaria 5%, farmácia
    4% e material 1%), além da perda normal do estoque;
  - a mercadoria sai do caixa na compra e vira despesa quando é vendida ou se perde. O estoque entra no valuation pelo
    custo.
- **Liquidação:** desconto só nas vendas do que sobrou do mês passado. Cada ponto de liquidação soma um ponto no ritmo
  dele (com 50%, vende no ritmo normal), e o preço médio da loja cai conforme a parte dela em liquidação.
- **Qualidade:** entre marcas, o custo muda 85% do que muda nos outros modos (econômica ×0,75, premium ×1,43).
- **Relatório:** giro no mês (custo do vendido ÷ estoque médio) e dias de estoque (estoque no fim × 30 ÷ vendido).
  Com a gestão equilibrada, o giro fica perto de 6 no supermercado, 3 na farmácia, 2 na papelaria e no material e 1,6
  nas roupas; os dias de estoque, de 7 a 25.
- **Telas:** seletor "Mês de início"; painéis "Calendário e estoque" e "Liquidação do estoque parado"; seção
  "Estoque" no relatório; colunas novas na planilha.
- **Eventos:** 16 novos (atacarejo abriu, surto de gripe, onda de calor, chuvas fortes, crédito para reformas, frete
  mais caro, governo distribui material escolar, moda viral, genéricos mais baratos, dinheiro extra na praça,
  desemprego, assaltos na rua comercial, shopping em reforma, app de compras, Procon e importados baratos) e 6 do
  Clássico. Dilemas sem a promoção, que virou decisão.
- **Bots:** médio e difícil compram pela procura com o calendário e pelo ritmo do que sobrou, e liquidam quando sobra
  mais do que o mês deve vender. O fácil erra menos a compra que nos outros modos e não vende abaixo de 90% da
  referência.
- **Primeiras versões descartadas no balanceamento:**
  - compra e venda no mesmo mês, sem limite: o giro dava 24 e o estoque durava 1 dia;
  - promoção em todas as vendas: 10% de promoção levava o valuation do supermercado a 6% do normal;
  - material de construção com prejuízo em todos os locais; qualidade com o custo dos outros modos (econômica
    dominava no supermercado) e com só 40% dele (premium dava de 193% a 289%).
- **Balanceamento** (loja sozinha, gestão equilibrada, média dos meses de início janeiro, abril, julho e outubro, 6
  meses; `npm run balance -- varejo <mês>` para um mês de início):
  - valuation média: farmácia R$ 687 mil, supermercado R$ 646 mil, material R$ 618 mil, papelaria R$ 546 mil e
    roupas R$ 523 mil (por local, de R$ 227 mil a R$ 1,04 mi);
  - comprar sem olhar o calendário: 43% a 75% do normal. Econômica barata: 63% a 93%. Premium: 91% a 151%
    (vale mais em roupas, papelaria e farmácia);
  - liquidar 20% todo mês: 71% a 87%. Um erro de compra no mês 1 (2,5 vezes): 52% a 87%, e liquidar depois não
    recupera (42% a 83%): a liquidação é o último recurso, e o que ensina é comprar certo;
  - comprar o dobro todo mês leva a dívidas grandes (é o erro mais caro do modo);
  - 30 equipes, 6 sorteios, pontos médios (começo em outubro e abril; 3 a 24 meses): supermercado 62 a 64, farmácia
    58 a 70, roupas 53 a 70, papelaria 55 a 72 e material 48 a 70;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 48, 33 e 21; médio 51, 41 e 38; difícil 61, 62 e 58.

### 14.6 Serviços
- **Negócios:** salão de beleza, academia, oficina mecânica, escola de idiomas, clínica e empresa de limpeza.
  - Usa os locais do Varejo (rua comercial, shopping center, bairro residencial, avenida e perto das escolas).
  - Bolsa de Serviços, Índice de Serviços (ISV).
- **Sem estoque:** o produto é o tempo dos funcionários. Quem não é atendido vai embora e a reputação cai.
- **Mensalistas** (`members`): parte dos clientes novos atendidos vira mensalista (oficina 10%, clínica 30%, salão
  35%, limpeza 75%, escola 85% e academia 90%).
  - Eles voltam todo mês sem disputar a concorrência, menos os que cancelam, e são atendidos primeiro.
  - Cancelamento = base do negócio × qualidade (econômica ×1,3, premium ×0,75) × preço ÷ referência × (1,5 −
    reputação ÷ 100), de 2% a 50%.
  - Tamanho do mercado: os clientes novos caem na proporção dos mensalistas que a empresa já tem, até 10% do normal.
- **Pedido de aumento por equipe:** com 90% da capacidade ocupada ou mais, a equipe pede aumento no mês seguinte (no
  máximo a cada 3 meses e até três aumentos aceitos).
  - Aceitar: salários +10% de vez (em `salaryMult`) e reputação +2.
  - Recusar: 20% dos funcionários saem no mês (recebem o mês) e levam 15% dos mensalistas; reputação −3.
  - Substitui o dilema do aumento para todos; quem não envia a decisão aceita.
- **Salários pela qualidade:** econômica ×0,9 e premium ×1,3 (profissionais melhores ganham mais).
- **Telas:** painel "Clientes e equipe" e, quando a equipe pede, o painel do aumento; seção "Clientes e equipe" no
  relatório; colunas novas na planilha.
- **Eventos:** 11 novos (promessas de ano novo, casamentos e formaturas, intercâmbio em alta, carro novo caro, app de
  serviços, falta de mão de obra, planos de saúde, empresas terceirizam a limpeza, gripe forte, vigilância sanitária e
  dólar alto nas peças) e 6 do Clássico.
- **Bots:** médio e difícil aceitam os pedidos de aumento; o fácil recusa metade das vezes.
- **Primeiras versões descartadas no balanceamento:**
  - sem o tamanho do mercado, os mensalistas se somavam aos clientes novos todo mês: academia e escola de idiomas
    valiam de R$ 4,3 mi a R$ 6,8 mi em 6 meses, e a limpeza travava em 120 contratos com reputação de 23 a 40;
  - premium dava de 144% a 164% do valuation normal antes dos salários pela qualidade;
  - com aumentos sem limite, os salários chegavam a 4,6 vezes em 48 meses e 19 de 30 equipes terminavam com prejuízo.
- **Balanceamento** (`npm run balance -- servicos`):
  - sozinha, 6 meses, gestão equilibrada (média dos locais): clínica R$ 1,13 mi, salão R$ 1,01 mi, escola e limpeza
    R$ 1,06 mi, oficina R$ 926 mil e academia R$ 904 mil (por local, de R$ 618 mil a R$ 1,48 mi);
  - econômica barata: 65% a 78%. Premium: 88% a 120%;
  - poucos funcionários (60% da procura): 23% a 33%. Com 80%: aceitando os aumentos 53% a 60%, recusando 40% a 49%;
    na conta certa e recusando, 85% a 93%; com 25% de folga (sem pedidos), 84% a 91%;
  - 30 equipes, 6 sorteios: valuation mediana de R$ 1,07 mi a R$ 1,2 mi em 6 meses e nenhuma equipe com prejuízo de 3 a
    48 meses. Pontos médios de 3 a 12 meses: oficina 77 a 87, clínica 72 a 80, salão 67 a 78, limpeza 69 a 77, escola
    67 a 74 e academia 60 a 75. Em 24 e 48 meses a academia sobe (73 a 75) e a clínica cai (40 a 50);
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 42, 35 e 27; médio 67, 64 e 63; difícil 76, 73 e 75.

### 14.7 Turismo e lazer
- **Negócios:** hotel, pousada, agência de viagens, bar e casa de shows.
  - Locais próprios, sem penalidade entre negócios diferentes: orla da praia, serra, centro histórico e perto da arena
    de eventos.
  - Bolsa do Turismo, Índice do Turismo (ITR); a reputação se chama avaliação e aparece em estrelas.
- **Calendário:** usa o do Varejo (`startMonth`). As datas do modo (férias de verão, Carnaval, Páscoa, festas juninas,
  férias de julho, feriados e festas de fim de ano) ficam em `calendarDates` do modo, e as notícias mostram as de cada
  modo. A temporada vai de ×0,75 a ×1,5 na pousada e muda menos no bar e na casa de shows.
- **Decisões:** as de sempre (sem estoque), mais a política de cancelamento das novas reservas (flexível ou rígida) e o
  overbooking (0 a 30%).
- **Reservas** (`bookings`, `bookingDeposits`, `bookingPrice` e `bookingPolicy`):
  - parte da procura reserva com um mês de antecedência (bar 10%, pousada 55%, hotel e casa de shows 60%, agência
    80%) e paga 30% de sinal. No mês 1 ninguém reservou; no último mês não há reservas;
  - pedidas = procura do mês × temporada do mês seguinte ÷ temporada do mês × parte que reserva × política; aceitas =
    até a capacidade do mês × (1 + overbooking);
  - no mês seguinte, parte cancela; quem chega tem vaga primeiro e paga o preço da reserva. A vaga que sobra atende quem
    não reservou;
  - o sinal entra no caixa na reserva e é dívida com o cliente (sai do valuation) até ele chegar.
- **Política:** flexível tem reservas ×1,2, cancelamento ×1,5, devolve o sinal e metade das vagas canceladas fica
  parada no mês (cancelamento em cima da hora). Rígida tem reservas ×0,8, cancelamento ×0,6 e o sinal de quem cancela
  fica como receita.
- **Overbooking:** quem chega sem vaga recebe o sinal de volta e 50% do preço de compensação; avaliação −1 a cada 4%
  dos que chegaram (até −6), além da perda normal por não atender.
- **Qualidade:** salários ×0,9 na econômica e ×1,3 no premium. Na agência (0,7), na pousada (0,6) e no bar (0,8) a
  qualidade muda menos o custo por cliente, porque boa parte dele é repassada.
- **Telas:** painéis "Temporada e reservas" e "Reservas para o próximo mês"; seção "Temporada e reservas" no relatório;
  colunas novas na planilha.
- **Eventos:** 12 novos (dólar alto, feriadão emendado, chuva na temporada, festival de música, cruzeiros, notícias de
  violência, app de hospedagem, passagens caras, lei seca, grande evento esportivo, turistas estrangeiros e dengue) e 6
  do Clássico.
- **Bots:** médio e difícil usam a política flexível, 5% de overbooking e ficam no padrão na agência e na pousada. O
  fácil sorteia a política e 0 ou 10% de overbooking, mas não vende abaixo de 90% da referência.
- **Primeiras versões descartadas no balanceamento:**
  - procura e margem altas demais: um hotel sozinho na orla valia R$ 17,8 mi em 6 meses (margem de 61%);
  - com a qualidade mudando só um quarto do custo da agência, o premium dava 345%; no bar, com 60%, dava 151%;
  - sem as vagas paradas na flexível, a rígida nunca compensava (86% a 93%);
  - o bot difícil escolhia premium na agência e na pousada e terminava com prejuízo em 10% a 20% das partidas.
- **Balanceamento** (empresa sozinha, gestão equilibrada, média dos meses de início janeiro, abril, julho e outubro, 6
  meses; `npm run balance -- turismo <mês>` para um mês de início):
  - valuation média: pousada R$ 1,16 mi, bar R$ 1,05 mi, agência R$ 1 mi, casa de shows R$ 986 mil e hotel R$ 712 mil;
  - política rígida: 72% (casa de shows, onde quase ninguém cancela) a 100% (bar). Overbooking: 99% a 109% (vale mais
    na agência). Econômica barata: 57% a 88%. Premium: 93% a 114%;
  - contratar sem olhar o calendário: 47% a 81%. Poucos funcionários (60% da procura): 2% a 19%;
  - 30 equipes, 6 sorteios (começo em outubro e em abril, de 3 a 48 meses): valuation mediana de R$ 1,06 mi a R$ 1,88
    mi e nenhuma equipe com prejuízo; pontos médios da casa de shows 63 a 74, bar 59 a 69, agência 58 a 69, pousada
    45 a 68 e hotel 45 a 53;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 53, 45 e 40; médio 54, 48 e 50; difícil 61, 55 e 61.

### 14.8 Transporte e logística
- **Negócios:** transportadora (fretes), entregas de moto (entregas), app de corrida (corridas) e locadora de carros
  (diárias).
  - Locais próprios, sem penalidade entre negócios diferentes: perto da rodovia, centro da cidade, perto do aeroporto e
    bairros afastados.
  - Bolsa do Transporte, Índice de Transporte e Logística (ITL).
- **Combustível** (`fuel` do estado, gravado quando o mês abre, e `market.fuel` no histórico):
  - referência de R$ 6,20 o litro; na abertura, anda metade do caminho entre o preço do mês anterior e o alvo
    (referência × eventos) e oscila até 5%, com uma previsão do mês seguinte que pode errar;
  - é custo na transportadora (85 litros por frete) e nas entregas (0,13 litro por entrega), com a qualidade (econômica
    ×0,7, premium ×1,5); na locadora o cliente paga, e o combustível caro diminui a procura (× (preço ÷ referência)^−0,5);
    no app de corrida ele é dos motoristas e aumenta a procura (^0,3).
- **Frota** (`fleet`: lotes com preço, valor, meses de uso e desgaste):
  - a empresa abre com a frota do negócio, usada (24 meses, desgaste 20): 5 caminhões de R$ 70 mil, 10 motos de R$ 12
    mil ou 22 carros de R$ 40 mil;
  - decisões: comprar veículos novos e vender usados (vão os mais desgastados, por 90% do valor);
  - capacidade = menor valor entre funcionários e veículos (viagens de cada veículo × qualidade, tirando o tempo parado
    dos quebrados);
  - chance de quebra de cada veículo = 2% + 50% × (desgaste ÷ 100)². O quebrado fica parado metade do mês, o conserto
    custa 6% do preço de um novo, a reputação cai 1 a cada 10% da frota quebrada e o seguro não cobre. Sem sorteios
    (testes e balanceamento), quebra a parte esperada de cada lote;
  - desgaste do mês = desgaste do negócio (caminhão 6, moto 9, carro 5) × (30% + 70% × uso da frota) × manutenção ×
    qualidade (econômica ×1,2, premium ×0,85) × eventos. Frota gasta usa até 30% mais combustível;
  - manutenção: nenhuma; preventiva (R$ 700 por caminhão, R$ 120 por moto e R$ 250 por carro; desgaste ×0,4); completa
    (3,5 vezes a preventiva; desgaste ×0,4 e −10 pontos);
  - valor de cada veículo = preço × (1 − perda por idade)^meses × (1 − 30% × desgaste ÷ 100), sem nunca subir (perda por
    idade: 1,2% ao mês no caminhão, 1,8% na moto e 0,8% no carro). A queda é a depreciação: entra no resultado, não sai
    do caixa, e a frota entra no valuation.
- **App de corrida** (`drivers`): sem frota; a receita é corridas × tarifa × comissão (de 10% a 40%).
  - o motorista ganha a tarifa sem a comissão, menos o combustível (0,8 litro) e o custo do carro (R$ 2; econômica ×0,7,
    premium ×2), e espera R$ 2.500 no mês cheio (econômica ×0,8, premium ×1,5);
  - trabalha 60% + 40% × ganho do mês cheio ÷ esperado (até 105%); saem 5% ÷ (ganho do mês ÷ esperado)² (de 2% a 50%);
    quando falta motorista, entram a falta × atração (0 com o mês cheio rendendo 70% do esperado, até 1,2);
  - começa com 40 motoristas de 300 corridas por mês.
- **Qualidade:** salários ×0,9 na econômica e ×1,3 no premium, além do custo por viagem, do combustível e das viagens por
  veículo e por funcionário.
- **Telas:** painéis "Combustível", "Frota e manutenção" e "Motoristas parceiros"; combustível nas notícias do mês;
  seções "Frota e combustível" e "Motoristas e combustível" no relatório, com manutenção, depreciação e perda na venda
  no resultado do mês; colunas novas na planilha.
- **Eventos:** 12 novos (petróleo em alta, paralisação dos caminhoneiros, corte do imposto do combustível, ruas
  esburacadas, compras pela internet, roubo de cargas, férias com turistas alugando carros, greve do metrô, lei dos apps,
  veículos caros, peças caras e app estrangeiro) e 6 do Clássico.
- **Bots:** o médio compra os veículos que faltam quando o caixa e o empréstimo pagam e faz a preventiva; o difícil também
  faz a completa com a frota gasta, vende o que sobra muito, fica no padrão, sobe o preço quando faltam veículos e ajusta
  a comissão (de 22% a 28%) ao combustível; o fácil erra a compra e sorteia a manutenção e a comissão (de 20% a 30%).
- **Primeiras versões descartadas no balanceamento:**
  - frota nova e compras sem olhar o caixa: caminhões de R$ 90 mil e carros de R$ 38 mil viravam empréstimo emergencial
    de R$ 0,2 mi a 2,4 mi, e a locadora dava prejuízo;
  - com o combustível fora da qualidade, o premium dava de 164% a 378%;
  - a manutenção completa que custava 2,2 vezes a preventiva e recuperava 2 pontos era sempre a melhor (até 126% em 12
    meses);
  - o app de corrida com custo alto por corrida quebrava com comissão de 15% (3% do valuation) e, nas multidões, vencia
    todas as partidas (82 a 89 pontos);
  - o bot difícil vendia carros no mês 1, antes de a procura crescer, e ficava abaixo do médio.
- **Balanceamento** (empresa sozinha, gestão equilibrada, média dos locais; `npm run balance -- transporte`):
  - valuation em 6 meses: locadora R$ 2,15 mi, transportadora R$ 1,81 mi, entregas R$ 1,53 mi e app R$ 1,27 mi (o app
    guarda o caixa, que também dá pontos);
  - sem manutenção: 98% a 105% em 3 meses, 91% a 94% em 6, 71% a 78% em 12 e 48% a 66% em 24. Completa sempre: 92% a 97%
    em 6 meses. Completa só com a frota gasta (desgaste acima de 45): a melhor em 24 meses (108% a 113%);
  - sem comprar veículos: 58% a 85% em 6 meses. Comissão de 15%, 20%, 30% e 35%: 34%, 73%, 92% e 54% em 6 meses; em 3
    meses, 30% e 35% ainda rendem mais (117% e 119%), porque os motoristas saem aos poucos;
  - econômica barata: 48% a 80%. Premium: 82% a 105% em 6 meses; na locadora chega a 126% em 24 meses;
  - 30 equipes, 6 sorteios (3 a 48 meses): valuation mediana de R$ 1,46 mi a R$ 4,49 mi, sem equipe com prejuízo nem com
    empréstimo emergencial; pontos médios da locadora 64 a 82, app 71 a 79, entregas 62 a 76 e transportadora 69 a 75;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 58, 42 e 32; médio 57, 56 e 57; difícil 67, 69 e 71.

### 14.9 Construção e imóveis
- **Negócios:** construtora (casas), imobiliária (vendas), reformas (reformas) e aluguel de imóveis (aluguéis).
  - Locais próprios, sem penalidade entre negócios diferentes: área de expansão, bairro nobre, região central e
    periferia.
  - Bolsa Imobiliária, Índice da Construção e Imóveis (ICI).
- **Financiamento próprio** (decisão `financeShare`, de 0 a 70%, metade por padrão):
  - juros de 1,2% ao mês mais os eventos (as mudanças nos juros do banco contam 25%);
  - vale para as obras começadas e para os imóveis comprados no mês: o financiamento paga essa parte na hora, os juros
    correm todo mês sobre o que falta pagar e a dívida sai do valuation, mesmo quando as parcelas passam do fim da
    partida;
  - juros altos afastam quem depende de financiamento: procura × (juros normais ÷ juros do mês)^sensibilidade
    (construtora 1,5, imobiliária 1,2 e reformas 0,5).
- **Obras** (`projects` do time: mês em que fica pronta, casas, gasto por mês, custo, dívida, parte financiada e
  acabamento):
  - a obra fica pronta em 1 mês nas partidas de até 3 meses, 2 nas de até 12 e 3 nas mais longas;
  - a empresa abre com 6 casas prontas de R$ 36 mil (o custo delas está no investimento inicial) e vende a R$ 50 mil;
  - cada casa em obra paga custo ÷ meses de obra por mês (a parte financiada vira dívida) e a equipe toca 2 casas em
    obra por funcionário; casa pronta parada custa R$ 400 por mês;
  - a venda usa o custo médio das casas prontas e quita a parte financiada delas; obra que não fica pronta até o fim
    conta pelo custo já gasto no valuation;
  - o comprador vê o acabamento das casas à venda (a qualidade de quando foram construídas), não a qualidade do mês;
  - reputação: +4 quando vende para todos os compradores do mês e até −5 quando faltam casas.
- **Aluguel de imóveis** (`properties`: lotes com preço pago, valor, dívida, principal e meses desde a compra;
  `tenants`):
  - a empresa abre com 30 imóveis de R$ 30 mil, 85% deles alugados por R$ 1.000, e a manutenção custa R$ 50 por imóvel;
  - decisões: comprar imóveis pelo preço do mês e vender (vão os mais antigos, por 6% de custo, quitando a dívida deles);
  - os imóveis valorizam 0,3% ao mês (mais ou menos com os eventos) e amortizam em 120 meses; imóvel vago custa R$ 200
    por mês e recebe quem procurar;
  - inquilinos que saem no mês = 4% × qualidade (econômica ×1,3, premium ×0,75) × (preço ÷ referência)² × eventos, de 1%
    a 40%; a equipe dá conta de 40 imóveis por funcionário.
- **Imobiliária** (`portfolio`): cada contrato de administração paga R$ 250 por mês e ocupa 0,08 venda da equipe; 20% das
  vendas viram contrato novo, e os contratos saem com a mesma conta dos inquilinos. Começa com 40 contratos.
- **Reformas:** serviço rápido, com estoque de material (perde 1% por mês) e pouca sensibilidade aos juros.
- **Qualidade:** salários ×0,9 na econômica e ×1,3 no premium; na construtora o acabamento muda o custo da casa em 60%
  do normal (e é o que o comprador vê nas casas prontas).
- **Telas:** painéis "Juros e financiamento", "Obras e casas prontas", "Imóveis e inquilinos" e "Carteira de contratos";
  gastos do mês com obras, compras, venda e parcelas; seções "Obras e casas", "Imóveis e inquilinos" e "Carteira de
  contratos" no relatório, com juros, custo das casas paradas e dos imóveis vagos, custo da venda e salários pela
  qualidade no resultado do mês; colunas novas na planilha.
- **Eventos:** 12 novos (Selic sobe, crédito imobiliário, cimento caro, boom imobiliário, chuvas nas obras, habitação
  popular, reformas em alta, falta de pedreiros, aluguéis em alta, inquilinos atrasam, insegurança no centro e imóveis
  valorizam) e 6 do Clássico.
- **Bots:** o médio começa obras para a procura dos próximos meses, compra imóveis quando faltam vagos e financia
  metade; o difícil não começa obra que só fica pronta depois do fim, financia menos quando os juros sobem e só compra
  imóvel quando o aluguel paga os juros da parte financiada; o fácil erra as obras e as compras e sorteia o
  financiamento.
- **Primeiras versões descartadas no balanceamento:**
  - aluguel de R$ 900 com 25 imóveis: o negócio ficava em 46 a 53 pontos nas multidões, sempre o último;
  - sem a saída de inquilinos crescer ao quadrado com o preço, o premium dava 114% a 119%;
  - obra de 3 meses nas partidas de 12: a construtora caía para 51 pontos, contra 73 com obra de 2 meses;
  - construtora com 10 casas prontas e custo de R$ 37,5 mil: abria com 86 pontos em 3 meses e desabava para 52 em 12.
- **Balanceamento** (empresa sozinha, gestão equilibrada, média dos locais; `npm run balance -- construcao`):
  - valuation em 6 meses: construtora R$ 2,15 mi, aluguel R$ 2,08 mi, reformas R$ 1,74 mi e imobiliária R$ 1,55 mi; em
    24 meses o aluguel passa na frente (R$ 4,43 mi contra R$ 3,29 mi da construtora);
  - construtora sem financiamento: 55% (os juros de 1,2% ao mês custam menos que a obra parada); com 70%: 103%; sem
    começar obras: 13%. No aluguel, sem financiamento 94%, com 70% 99% e sem comprar imóveis 88%;
  - econômica barata: 65% a 83%. Premium: 96% na construtora e 103% a 112% nos outros (o preço alto tira inquilinos e
    contratos);
  - subdimensionada (60% da procura): 20% a 56%, menos no aluguel (100%, porque os imóveis já estão alugados);
  - 30 equipes, 6 sorteios (3 a 48 meses): valuation mediana de R$ 1,79 mi a R$ 5,58 mi, sem equipe com prejuízo nem com
    empréstimo emergencial; pontos médios da construtora 80 a 63, reformas 73 a 76, imobiliária 66 a 70 e aluguel 53 a
    67 (o aluguel guarda o dinheiro em patrimônio, que pesa menos nos pontos que o caixa);
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 59, 45 e 50; médio 66, 56 e 56; difícil 70, 65 e 68.

### 14.10 Economia completa
- **Negócios (três cadeias, 10 empresas):** grãos → indústria de alimentos → mercado de bairro e restaurante popular;
  algodão → confecção → loja de roupas; madeira (serraria) → marcenaria → loja de móveis.
  - Locais próprios, sem penalidade entre negócios diferentes: zona rural, distrito industrial, centro comercial e
    bairro popular.
  - Bolsa da Economia, Índice Geral da Economia (IGE).
- **Mercado automático entre as equipes** (`market.trades` do histórico, um por produto):
  - quem vende diz quanto oferta e o preço mínimo; quem compra diz quanto quer e o preço máximo (de metade ao dobro da
    referência do produto);
  - as ofertas são atendidas da mais barata para a mais cara e os pedidos, de quem paga mais para quem paga menos; cada
    negócio sai **pelo preço de quem vende**;
  - o que sobra da oferta vai para o **comprador de fora**, que paga 80% da referência; o que falta vem do **fornecedor
    de fora**, que cobra 120% e só entra se o preço máximo da equipe alcançar;
  - referências: grãos R$ 30, alimentos R$ 90, algodão R$ 36, roupas R$ 140, madeira R$ 55, móveis R$ 240.
- **Insumo e entrega** (`inputUnits`, `inputCost` e `incoming` da equipe):
  - a compra sai do caixa no mês do pedido e **chega no mês seguinte** (no último mês não adianta comprar);
  - o insumo usado não sai do caixa de novo: vira custo no resultado quando é consumido;
  - cada unidade produzida (ou vendida na loja) usa 1 de insumo; o que fica parado perde 2% por mês e entra no
    valuation pelo que custou;
  - fábricas e lojas começam com um mês de insumo (o custo está no investimento inicial).
- **Produção:** a empresa produz o que ofertar, até funcionários × produção por funcionário × qualidade; a fábrica só
  produz com insumo. As lojas vendem para os clientes da cidade, com preço, qualidade e marketing como nos outros modos.
- **Reputação:** as lojas ganham reputação pelo atendimento; fazendas e fábricas, por vender para as outras equipes
  (+2 quando vendem tudo para elas, −2 quando entregam mais para o comprador de fora do que para as equipes).
- **Telas:** painéis "Vender X para as outras equipes" e "Comprar Y das outras equipes" (com estoque, custo médio, o que
  chegou e os preços de fora); seção "Mercado entre equipes" no relatório; colunas novas na planilha.
- **Eventos:** 12 novos (quebra de safra, safra farta, energia no limite, frete mais caro, madeira escassa, algodão em
  alta, coleção nova na moda, bairro novo entregue, feira de alimentos, cidade cheia de turistas, desemprego em alta e
  importados baratos) e 6 do Clássico.
- **Bots:** o médio oferta o que produz pelo preço de referência e compra o insumo do mês seguinte; o difícil pede um
  pouco abaixo da referência para vender antes dos outros e ajusta a produção pelo que conseguiu vender para as equipes;
  o fácil sorteia quanto ofertar e os preços. Os dois níveis mais altos sempre alcançam o fornecedor de fora, senão
  ficariam sem produzir.
- **Primeiras versões descartadas no balanceamento:**
  - o insumo saía do caixa duas vezes (na compra e de novo como custo ao ser usado): toda fábrica e loja entrava em
    espiral de empréstimo emergencial, com dívida de R$ 166 mil a R$ 560 mil em 6 meses, mesmo dando lucro;
  - com o pedido calculado como "o que preciso − o que tenho", o estoque que ia ser usado no mês contava como reserva:
    as equipes compravam em mês sim, mês não e ficavam sem vender metade dos meses;
  - sem o mês de insumo inicial, no mês 1 fábricas e lojas pagavam tudo e não vendiam nada;
  - com o preço máximo do bot difícil abaixo do fornecedor de fora, ele ficava sem insumo e sem produção (1 a 9 pontos).
- **Balanceamento** (`npm run balance -- economia`):
  - 30 equipes, 6 sorteios, pontos médios: em 3 meses, de 44 (marcenaria e confecção) a 86 (mercado); em 6 meses, de 38
    (serraria) a 70 (mercado); em 12 meses, de 30 (serraria) a 62 (indústria de alimentos); em 24 meses a indústria de
    alimentos chega a 71;
  - valuation mediana de R$ 165 mil a R$ 186 mil em 3 meses e de R$ 245 mil a R$ 533 mil em 6; a partida de 3 meses é
    apertada (11 de 30 equipes terminam com prejuízo acumulado), porque a cadeia leva dois meses para girar — é o que o
    modo ensina;
  - empresa sozinha (sem parceiros, comprando do fornecedor de fora e vendendo para o comprador de fora): as fazendas e
    a serraria seguem de pé (R$ 137 mil a R$ 447 mil em 24 meses), enquanto a indústria de alimentos, a loja de roupas e
    a loja de móveis mal pagam os custos e chegam a zerar — negociar com as outras equipes é o que sustenta a cadeia;
  - preço baixo rende mais que o equilibrado nas pontas da cadeia (fazenda de grãos R$ 260 mil contra R$ 153 mil;
    indústria de alimentos R$ 242 mil contra R$ 117 mil); premium quebra (R$ 11 mil na fazenda, R$ 0 na indústria) e a
    estratégia agressiva, com empréstimo de R$ 30 mil, zera as duas;
  - bots (30 bots, 4 sorteios; 3, 6 e 12 meses): fácil 24, 21 e 13; médio 33, 32 e 26; difícil 56, 53 e 50.
