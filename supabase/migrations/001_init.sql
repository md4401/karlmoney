-- KarlMoney: partidas, equipes e decisões.
-- Leitura pública só em games e teams. Escrita apenas pelas funções abaixo.

create table public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'lobby'
    check (status in ('lobby', 'open', 'closing', 'results', 'finished')),
  round int not null default 0,
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.game_secrets (
  game_id uuid primary key references public.games (id) on delete cascade,
  host_token uuid not null default gen_random_uuid()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  name text not null,
  submitted_round int not null default 0,
  created_at timestamptz not null default now()
);
create unique index teams_game_name_idx on public.teams (game_id, lower(name));

create table public.team_secrets (
  team_id uuid primary key references public.teams (id) on delete cascade,
  token uuid not null default gen_random_uuid()
);

create table public.decisions (
  team_id uuid not null references public.teams (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete cascade,
  round int not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (team_id, round)
);
create index decisions_game_round_idx on public.decisions (game_id, round);

alter table public.games enable row level security;
alter table public.game_secrets enable row level security;
alter table public.teams enable row level security;
alter table public.team_secrets enable row level security;
alter table public.decisions enable row level security;

create policy "games are public" on public.games for select to anon, authenticated using (true);
create policy "teams are public" on public.teams for select to anon, authenticated using (true);

-- Organizador ----------------------------------------------------------------

create or replace function public.create_game()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_game uuid;
  v_token uuid;
begin
  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from games g where g.code = v_code);
  end loop;

  insert into games (code, state)
  values (v_code, '{"version":1,"events":{},"teams":{},"history":[]}'::jsonb)
  returning id into v_game;

  insert into game_secrets (game_id) values (v_game) returning host_token into v_token;

  return jsonb_build_object('game_id', v_game, 'code', v_code, 'host_token', v_token);
end;
$$;

create or replace function public.host_login(p_code text, p_host_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game uuid;
begin
  select g.id into v_game
  from games g join game_secrets s on s.game_id = g.id
  where g.code = upper(btrim(p_code)) and s.host_token = p_host_token;

  if v_game is null then
    raise exception 'Acesso de organizador inválido';
  end if;
  return jsonb_build_object('game_id', v_game);
end;
$$;

create or replace function public.host_get_decisions(p_game_id uuid, p_host_token uuid, p_round int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from game_secrets s where s.game_id = p_game_id and s.host_token = p_host_token) then
    raise exception 'Acesso de organizador inválido';
  end if;

  return coalesce(
    (select jsonb_object_agg(d.team_id::text, d.data)
     from decisions d
     where d.game_id = p_game_id and d.round = p_round),
    '{}'::jsonb
  );
end;
$$;

create or replace function public.host_update_game(
  p_game_id uuid,
  p_host_token uuid,
  p_status text,
  p_round int,
  p_state jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from game_secrets s where s.game_id = p_game_id and s.host_token = p_host_token) then
    raise exception 'Acesso de organizador inválido';
  end if;

  update games
  set status = p_status,
      round = p_round,
      state = coalesce(p_state, state),
      updated_at = now()
  where id = p_game_id;
end;
$$;

create or replace function public.host_remove_team(p_game_id uuid, p_host_token uuid, p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
begin
  if not exists (select 1 from game_secrets s where s.game_id = p_game_id and s.host_token = p_host_token) then
    raise exception 'Acesso de organizador inválido';
  end if;

  select * into v_game from games where id = p_game_id;
  if not (v_game.status = 'lobby' or (v_game.round = 1 and v_game.status = 'open')) then
    raise exception 'Só é possível remover equipes antes de fechar o mês 1';
  end if;

  delete from teams where id = p_team_id and game_id = p_game_id;
end;
$$;

-- Equipes --------------------------------------------------------------------

create or replace function public.join_game(p_code text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
  v_team uuid;
  v_token uuid;
begin
  if length(v_name) = 0 then
    raise exception 'Informe o nome da equipe';
  end if;
  if length(v_name) > 30 then
    raise exception 'Nome muito longo (máximo 30 caracteres)';
  end if;

  select * into v_game from games where code = upper(btrim(p_code));
  if not found then
    raise exception 'Partida não encontrada';
  end if;
  if not (v_game.status = 'lobby' or (v_game.round = 1 and v_game.status = 'open')) then
    raise exception 'A partida já começou';
  end if;
  if (select count(*) from teams where game_id = v_game.id) >= 8 then
    raise exception 'A partida já tem 8 equipes';
  end if;
  if exists (select 1 from teams where game_id = v_game.id and lower(name) = lower(v_name)) then
    raise exception 'Já existe uma equipe com esse nome';
  end if;

  insert into teams (game_id, name) values (v_game.id, v_name) returning id into v_team;
  insert into team_secrets (team_id) values (v_team) returning token into v_token;

  return jsonb_build_object('team_id', v_team, 'token', v_token, 'game_id', v_game.id, 'name', v_name);
exception
  when unique_violation then
    raise exception 'Já existe uma equipe com esse nome';
end;
$$;

create or replace function public.team_session(p_team_id uuid, p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from team_secrets s where s.team_id = p_team_id and s.token = p_token) then
    raise exception 'Sessão da equipe inválida';
  end if;

  return (
    select jsonb_build_object(
      'team', to_jsonb(t),
      'decisions', coalesce(
        (select jsonb_object_agg(d.round::text, d.data) from decisions d where d.team_id = t.id),
        '{}'::jsonb
      )
    )
    from teams t
    where t.id = p_team_id
  );
end;
$$;

create or replace function public.submit_decision(p_team_id uuid, p_token uuid, p_round int, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
begin
  if not exists (select 1 from team_secrets s where s.team_id = p_team_id and s.token = p_token) then
    raise exception 'Sessão da equipe inválida';
  end if;

  select g.* into v_game from games g join teams t on t.game_id = g.id where t.id = p_team_id;
  if v_game.status <> 'open' or v_game.round <> p_round then
    raise exception 'O mês % não está aberto para decisões', p_round;
  end if;

  insert into decisions (team_id, game_id, round, data, updated_at)
  values (p_team_id, v_game.id, p_round, p_data, now())
  on conflict (team_id, round) do update set data = excluded.data, updated_at = now();

  update teams set submitted_round = p_round where id = p_team_id;
end;
$$;

-- Tempo real -----------------------------------------------------------------

alter publication supabase_realtime add table public.games, public.teams;
