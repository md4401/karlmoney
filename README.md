# KarlMoney

Jogo web de educação empreendedora. De 2 a 30 equipes administram um negócio por 2 a 48 meses (durações
rápida, média, longa ou personalizada), cada uma com 1 a 5 celulares. O organizador escolhe o modo de jogo
(Clássico, Alimentação, Tecnologia, Crime, Online, Matéria-prima, Indústria, Varejo, Serviços, Turismo e lazer, Transporte e logística, Construção e imóveis ou Economia completa, cada um com negócios, eventos e regras próprios), liga um timer opcional em cada mês
e controla a partida pelo próprio celular. O ritmo se ajusta à duração (rápidas mais fáceis, reta final das
longas mais difícil) e o ranking mostra valuation, lucro, caixa, reputação e pontos. Dá para jogar sozinho contra
bots (fácil, médio ou difícil) ou completar uma partida de pessoas com bots. Eventos com duração, sorte e azar por equipe, seguro e dilemas mensais,
em modo automático ou manual. Visual de bolsa de valores (código da ação, cotação, Índice KarlMoney, letreiro,
notícias do mês e formulário de decisões) e explicação passo a passo para equipes, organizador e telão.

- Site: https://karlmoney.vercel.app
- Manual do jogo: https://karlmoney.vercel.app/manual
- Design e regras: [docs/superpowers/specs/2026-09-13-karlmoney-design.md](docs/superpowers/specs/2026-09-13-karlmoney-design.md)

## Como funciona

- **Front:** Vite + React + TypeScript (`src/pages`, `src/components`), publicado na Vercel.
- **Banco:** Supabase (`supabase/migrations`). Tabelas com RLS; escrita só por funções que conferem
  o token do organizador ou da equipe. Celulares conectados de cada equipe via Realtime Presence.
- **Motor do jogo:** TypeScript puro em `src/engine`. Roda no celular do organizador ao fechar o mês.
  Números do jogo em `config.ts`; eventos em `events.ts`; sorte e azar em `luck.ts`; dilemas em `dilemmas.ts`; modos de jogo em `modes.ts`, com as etapas próprias de cada modo em `sectors/`; bots em `bots.ts`.
- **Bolsa:** `src/lib/market.ts` gera códigos das ações, cotações (valuation ÷ 10 mil ações) e o índice;
  `src/components/Market.tsx` desenha letreiro, gráficos e altas/baixas; `src/components/Intro.tsx` é a
  explicação passo a passo.

## Comandos

```bash
npm install
npm run dev          # site local em http://localhost:5173
npm run lint         # regras de TypeScript e hooks do React
npm test             # testes do motor e da planilha
npm run balance      # simulação de balanceamento (outro modo: npm run balance -- crime)
npm run bots         # partidas só de bots para comparar os níveis (um modo: npm run bots -- online)
npm run e2e -- 30    # partida completa com 30 equipes no Supabase local
npm run build        # checagem de tipos + build de produção
```

Para trabalhar com outro projeto Supabase, copie `.env.example` para `.env.local`
e preencha a URL e a chave publicável desse projeto.

O teste ponta a ponta exige Docker e `npx supabase start`. Ele só aceita
`VITE_SUPABASE_URL` apontando para `localhost` ou `127.0.0.1`, junto com a
`VITE_SUPABASE_ANON_KEY` mostrada por `npx supabase status -o env`. O CI cria
esse ambiente e aplica as migrações antes de rodar o teste. As migrações devem
ser publicadas no Supabase junto com a versão correspondente do site, pois as
funções RPC mudam de assinatura.
