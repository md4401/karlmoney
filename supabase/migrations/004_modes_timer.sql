-- Timer de cada pregão, remover equipes no meio da partida.
-- A duração da partida (modos) fica em games.state.settings e não precisa de banco.

alter table public.games add column if not exists timer jsonb;

-- Horário em texto ISO com milissegundos (todos os navegadores entendem).
create or replace function public.iso_time(p timestamptz)
returns text
language sql
stable
set search_path = public
as $$
  select to_char(p at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- Relógio do servidor: todos os aparelhos contam o timer pelo mesmo horário.
create or replace function public.server_time()
returns text
language sql
stable
set search_path = public
as $$
  select public.iso_time(now())
$$;

-- timer = { round, duration (s), deadline (ISO) | null, remaining (s) | null }
-- Rodando: deadline preenchido. Pausado: remaining preenchido.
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
    raise exception 'O timer só funciona com o pregão aberto';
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

  -- updated_at não muda: o timer é leve e não deve fazer os aparelhos baixarem o estado inteiro.
  update games set timer = v_timer where id = p_game_id;
  return v_timer;
end;
$$;

-- Abrir, fechar ou reabrir um mês desliga o timer; mudar só a configuração com o pregão aberto mantém.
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

-- Quando o tempo acaba, as boletas travam (2 segundos de tolerância para a internet).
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

-- O organizador pode remover equipes a qualquer momento, menos enquanto o mês está sendo calculado.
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
