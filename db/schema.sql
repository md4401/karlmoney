-- KarlMoney no Neon (Postgres): esquema completo, numa ordem que roda do zero.
-- O navegador nunca fala com o banco: tudo passa por api/rpc.ts, que só chama as funções abaixo
-- e lê games/teams sem as colunas secretas. Rode com: psql "$DATABASE_URL" -f db/schema.sql

create table public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'lobby'
    check (status in ('lobby', 'open', 'closing', 'results', 'finished')),
  round int not null default 0,
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  timer jsonb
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
  created_at timestamptz not null default now(),
  last_submit_by text,
  last_submit_at timestamptz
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
  submitted_by text,
  submitted_device text,
  primary key (team_id, round)
);
create index decisions_game_round_idx on public.decisions (game_id, round);
create index teams_game_idx on public.teams (game_id, created_at);

-- Horários e timer ------------------------------------------------------------

create or replace function public.iso_time(p timestamptz)
returns text
language sql
stable
set search_path = public
as $$
  select to_char(p at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

create or replace function public.server_time()
returns text
language sql
stable
set search_path = public
as $$
  select public.iso_time(now())
$$;

create or replace function public.host_timer(
  p_game_id uuid,
  p_host_token uuid,
  p_action text,
  p_seconds int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
  v_timer jsonb;
  v_now timestamptz := now();
  v_seconds int := coalesce(p_seconds, 0);
  v_deadline timestamptz;
  v_remaining double precision;
begin
  if not exists (select 1 from game_secrets s where s.game_id = p_game_id and s.host_token = p_host_token) then
    raise exception 'Acesso de organizador inválido';
  end if;

  select * into v_game from games where id = p_game_id for update;
  v_timer := v_game.timer;
  if v_timer is not null and (v_timer->>'round')::int <> v_game.round then
    v_timer := null;
  end if;

  if p_action = 'clear' then
    v_timer := null;
  elsif v_game.status <> 'open' then
    raise exception 'O timer só funciona com o mês aberto';
  elsif p_action = 'start' then
    if v_seconds < 10 or v_seconds > 14400 then
      raise exception 'Tempo inválido';
    end if;
    v_timer := jsonb_build_object(
      'round', v_game.round,
      'duration', v_seconds,
      'deadline', public.iso_time(v_now + make_interval(secs => v_seconds::double precision)),
      'remaining', null
    );
  elsif v_timer is null then
    raise exception 'O timer não está ligado';
  elsif p_action = 'pause' then
    if v_timer->>'deadline' is not null then
      v_remaining := greatest(0, ceil(extract(epoch from ((v_timer->>'deadline')::timestamptz - v_now))));
      v_timer := v_timer || jsonb_build_object('deadline', null, 'remaining', v_remaining);
    end if;
  elsif p_action = 'resume' then
    if v_timer->>'remaining' is not null then
      v_deadline := v_now + make_interval(secs => (v_timer->>'remaining')::double precision);
      v_timer := v_timer || jsonb_build_object('deadline', public.iso_time(v_deadline), 'remaining', null);
    end if;
  elsif p_action = 'add' then
    if v_seconds < 10 or v_seconds > 3600 then
      raise exception 'Tempo inválido';
    end if;
    if v_timer->>'deadline' is not null then
      v_deadline := greatest((v_timer->>'deadline')::timestamptz, v_now) + make_interval(secs => v_seconds::double precision);
      v_timer := v_timer || jsonb_build_object('deadline', public.iso_time(v_deadline));
    else
      v_timer := v_timer || jsonb_build_object('remaining', (v_timer->>'remaining')::double precision + v_seconds);
    end if;
    v_timer := v_timer || jsonb_build_object('duration', (v_timer->>'duration')::int + v_seconds);
  else
    raise exception 'Ação inválida';
  end if;

  update games set timer = v_timer where id = p_game_id;
  return v_timer;
end;
$$;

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
  set timer = case when p_status = 'open' and status = 'open' and p_round = round then timer else null end,
      status = p_status,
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
  if v_game.status not in ('lobby', 'open', 'results') then
    raise exception 'Não é possível remover equipes enquanto o mês está sendo calculado ou depois do fim';
  end if;

  delete from teams where id = p_team_id and game_id = p_game_id;
end;
$$;

create or replace function public.host_team_token(p_game_id uuid, p_host_token uuid, p_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not exists (select 1 from game_secrets s where s.game_id = p_game_id and s.host_token = p_host_token) then
    raise exception 'Acesso de organizador inválido';
  end if;

  select jsonb_build_object('team_id', t.id, 'name', t.name, 'token', s.token)
  into v_result
  from teams t join team_secrets s on s.team_id = t.id
  where t.id = p_team_id and t.game_id = p_game_id;

  if v_result is null then
    raise exception 'Equipe não encontrada';
  end if;
  return v_result;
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
  if (select count(*) from teams where game_id = v_game.id) >= 30 then
    raise exception 'A partida já tem 30 equipes';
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
      ),
      'meta', coalesce(
        (select jsonb_object_agg(
            d.round::text,
            jsonb_build_object('by', d.submitted_by, 'device', d.submitted_device, 'at', d.updated_at)
          )
         from decisions d where d.team_id = t.id),
        '{}'::jsonb
      )
    )
    from teams t
    where t.id = p_team_id
  );
end;
$$;

create or replace function public.submit_decision(
  p_team_id uuid,
  p_token uuid,
  p_round int,
  p_data jsonb,
  p_by text default null,
  p_device text default null
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game games%rowtype;
  v_by text := left(nullif(btrim(coalesce(p_by, '')), ''), 20);
  v_device text := left(p_device, 64);
  v_now timestamptz := now();
begin
  if not exists (select 1 from team_secrets s where s.team_id = p_team_id and s.token = p_token) then
    raise exception 'Sessão da equipe inválida';
  end if;

  select g.* into v_game from games g join teams t on t.game_id = g.id where t.id = p_team_id;
  if v_game.status <> 'open' or v_game.round <> p_round then
    raise exception 'O mês % não está aberto para decisões', p_round;
  end if;
  if v_game.timer is not null
     and (v_game.timer->>'round')::int = p_round
     and v_game.timer->>'deadline' is not null
     and v_now > (v_game.timer->>'deadline')::timestamptz + interval '2 seconds' then
    raise exception 'O tempo do mês % acabou', p_round;
  end if;

  insert into decisions (team_id, game_id, round, data, updated_at, submitted_by, submitted_device)
  values (p_team_id, v_game.id, p_round, p_data, v_now, v_by, v_device)
  on conflict (team_id, round) do update
    set data = excluded.data,
        updated_at = excluded.updated_at,
        submitted_by = excluded.submitted_by,
        submitted_device = excluded.submitted_device;

  update teams
  set submitted_round = p_round, last_submit_by = v_by, last_submit_at = v_now
  where id = p_team_id;

  return v_now;
end;
$$;

-- Celulares conectados ------------------------------------------------------------
-- Cada aparelho da equipe avisa que está na tela a cada poucos segundos; quem não avisa há 30 s sai da lista.

create table public.presence (
  team_id uuid not null references public.teams (id) on delete cascade,
  device_id text not null,
  nickname text not null,
  seen_at timestamptz not null default now(),
  primary key (team_id, device_id)
);

create or replace function public.presence_list(p_team_id uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('deviceId', p.device_id, 'nickname', p.nickname) order by p.seen_at),
    '[]'::jsonb
  )
  from presence p
  where p.team_id = p_team_id and p.seen_at > now() - interval '30 seconds'
$$;

create or replace function public.presence_ping(p_team_id uuid, p_device text, p_nickname text)
returns jsonb
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from teams where id = p_team_id) then
    return '[]'::jsonb;
  end if;
  insert into presence (team_id, device_id, nickname, seen_at)
  values (p_team_id, left(p_device, 64), left(coalesce(nullif(btrim(p_nickname), ''), '?'), 20), now())
  on conflict (team_id, device_id) do update set nickname = excluded.nickname, seen_at = excluded.seen_at;
  delete from presence where team_id = p_team_id and seen_at < now() - interval '10 minutes';
  return presence_list(p_team_id);
end;
$$;

create or replace function public.presence_leave(p_team_id uuid, p_device text)
returns void
language sql
set search_path = public
as $$
  delete from presence where team_id = p_team_id and device_id = left(p_device, 64)
$$;
