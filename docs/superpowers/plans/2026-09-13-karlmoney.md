# KarlMoney Implementation Plan

> Plano enxuto por causa do prazo (uso em 14/09/2026). Execução inline nesta sessão.
> Spec: `docs/superpowers/specs/2026-09-13-karlmoney-design.md`.

**Goal:** Jogo web multiplayer (organizador + 4 equipes no celular) de gestão de negócios em 6 meses.

**Architecture:** SPA Vite/React/TS na Vercel. Supabase guarda partidas, equipes e decisões, com
RLS e funções `security definer`. O motor do jogo é TS puro, roda no celular do organizador ao fechar
o mês e grava o estado em `games.state`.

**Tech Stack:** Vite 7, React 19, TypeScript, react-router-dom 7, @supabase/supabase-js 2,
qrcode.react 4, Vitest 3, tsx.

---

### Task 1: Scaffold
Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `vercel.json`, `src/main.tsx`
- [ ] Criar arquivos e `npm install`
- [ ] `npm run build` passa com página vazia
- [ ] Commit

### Task 2: Motor — dados
Files: `src/engine/types.ts`, `config.ts` (tabelas 3.1, 3.2, afinidade), `events.ts` (3.10), `rng.ts`
- [ ] Tipos `Decision`, `TeamState`, `MonthResult`, `RankingRow`, `GameState`
- [ ] RNG determinístico por semente de string (mulberry32 + hash)
- [ ] Commit

### Task 3: Motor — simulação (TDD)
Files: `src/engine/simulate.ts`, `src/engine/simulate.test.ts`
- [ ] Testes: equipe sozinha (demanda = base × A), dois iguais no mesmo local dividem 1,35×,
  penalidade 0,92 entre tipos diferentes, capacidade limita, estoque limita e perde 80%,
  DRE, amortização até o mês 6, emergencial quando caixa < 0, investidor ≤ 49%, reputação
  (+4 / −20×não atendidos / qualidade / preço abusivo), valuation, determinismo,
  decisão repetida para quem não enviou, troca de local cobra taxa
- [ ] Implementar `closeMonth(state, decisions, round, eventId, gameId)`
- [ ] `npm test` verde
- [ ] Commit

### Task 4: Motor — pontuação e prévia (TDD)
Files: `src/engine/score.ts`, `src/engine/preview.ts`, testes
- [ ] Testes de normalização (máximo ≤ 0 → 0, participação do investidor, desempate)
- [ ] `previewCosts(team, decision, round)` para o formulário
- [ ] Commit

### Task 5: Balanceamento
Files: `scripts/balance.ts`
- [ ] Rodar estratégias × tipos × locais; ajustar `config.ts` até cumprir os critérios da seção 3.11
- [ ] Commit

### Task 6: Supabase
Files: `supabase/migrations/001_init.sql`
- [ ] Tabelas, RLS, funções (seção 4.1), publicação realtime
- [ ] Aplicar no projeto `karlmoney`; testar funções via SQL; advisors de segurança sem erro
- [ ] Commit

### Task 7: Camada de dados do front
Files: `src/lib/supabase.ts`, `api.ts`, `useGame.ts`, `storage.ts`, `format.ts`
- [ ] Wrappers das RPCs com erros em português
- [ ] `useGame(code)`: carrega game + teams, assina realtime, consulta a cada 4 s
- [ ] Commit

### Task 8: UI
Files: `src/styles.css`, `src/components/*`, `src/pages/Home.tsx`, `Host.tsx`, `Team.tsx`, `Tv.tsx`,
`src/lib/report.ts`
- [ ] Tema bolsa (escuro, verde/vermelho, números tabulares), mobile first
- [ ] Fluxos das seções 2.1–2.5; CSV + impressão
- [ ] `npm run build` passa
- [ ] Commit

### Task 9: Ponta a ponta
- [ ] `npm run dev`; 1 aba organizador + 4 abas equipe; jogar 6 meses com evento, reabrir mês,
  troca de local, banco, investidor, equipe sem enviar; baixar CSV; conferir em 375px
- [ ] Corrigir o que aparecer; commit

### Task 10: Publicação
- [ ] Repositório privado `md4401/karlmoney` no GitHub e push
- [ ] Projeto Vercel ligado ao repositório; deploy de produção
- [ ] Smoke test na URL pública (criar partida, entrar, enviar, fechar mês)
