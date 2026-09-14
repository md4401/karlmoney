# KarlMoney

Jogo web de educação empreendedora. De 2 a 30 equipes administram um negócio por 6 meses, cada uma com
1 a 5 celulares; o organizador controla a partida pelo próprio celular e o ranking mostra valuation,
lucro, caixa, reputação e pontos. Eventos com duração, sorte e azar por equipe, seguro e dilemas mensais,
em modo automático ou manual.

- Site: https://karlmoney.vercel.app
- Manual do jogo: https://karlmoney.vercel.app/manual
- Design e regras: [docs/superpowers/specs/2026-09-13-karlmoney-design.md](docs/superpowers/specs/2026-09-13-karlmoney-design.md)

## Como funciona

- **Front:** Vite + React + TypeScript (`src/pages`, `src/components`), publicado na Vercel.
- **Banco:** Supabase (`supabase/migrations`). Tabelas com RLS; escrita só por funções que conferem
  o token do organizador ou da equipe. Celulares conectados de cada equipe via Realtime Presence.
- **Motor do jogo:** TypeScript puro em `src/engine`. Roda no celular do organizador ao fechar o mês.
  Números do jogo em `config.ts`; eventos em `events.ts`; sorte e azar em `luck.ts`; dilemas em `dilemmas.ts`.

## Comandos

```bash
npm install
npm run dev          # site local em http://localhost:5173
npm test             # testes do motor e da planilha
npm run balance      # simulação de balanceamento
npm run e2e -- 30    # partida completa com 30 equipes no Supabase real
npm run build        # checagem de tipos + build de produção
```
