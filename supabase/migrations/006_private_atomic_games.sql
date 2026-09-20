-- A partida continua acessível a quem conhece o código, sem permitir listar
-- códigos, nomes e estados de todas as partidas pela Data API.
alter table public.games add column if not exists revision integer not null default 0;

create table public.game_signals (
  game_id uuid primary key references public.games (id) on delete cascade,
  changed_at timestamptz not null default clock_timestamp()
);
alter table public.game_signals enable row level security;
revoke all on public.game_signals from anon, authenticated;
grant select on public.game_signals to anon, authenticated;
create policy "game signals are public" on public.game_signals
  for select to anon, authenticated using (true);

insert into public.game_signals (game_id)
select id from public.games
on conflict (game_id) do nothing;

create or replace function public.signal_game_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.game_signals (game_id, changed_at)
  values (new.id, clock_timestamp())
  on conflict (game_id) do update set changed_at = excluded.changed_at;
  return new;
end;
$$;

create trigger signal_game_change
after insert or update on public.games
for each row execute function public.signal_game_change();

create or replace function public.signal_team_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_game_id uuid;
begin
  v_game_id := case when tg_op = 'DELETE' then old.game_id else new.game_id end;
  insert into public.game_signals (game_id, changed_at)
  values (v_game_id, clock_timestamp())
  on conflict (game_id) do update set changed_at = excluded.changed_at;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger signal_team_change
after insert or update or delete on public.teams
for each row execute function public.signal_team_change();

alter publication supabase_realtime add table public.game_signals;

create or replace function public.game_meta(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', g.id, 'status', g.status, 'round', g.round,
    'revision', g.revision, 'updated_at', g.updated_at, 'timer', g.timer
  )
  from public.games g where g.code = upper(btrim(p_code))
$$;

create or replace function public.game_view(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(g) from public.games g where g.code = upper(btrim(p_code))
$$;

create or replace function public.teams_for_code(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(
    (select jsonb_agg(to_jsonb(t) order by t.created_at, t.id)
     from public.teams t join public.games g on g.id = t.game_id
     where g.code = upper(btrim(p_code))),
    '[]'::jsonb
  )
$$;

grant execute on function public.game_meta(text), public.game_view(text), public.teams_for_code(text)
  to anon, authenticated;
-- Todas as escritas do organizador conferem a revisão observada pelo cliente.
drop function public.host_update_game(uuid, uuid, text, integer, jsonb);
create function public.host_update_game(
  p_game_id uuid, p_host_token uuid, p_revision integer,
  p_status text, p_round integer, p_state jsonb default null
)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_revision integer;
begin
  if not exists (
    select 1 from public.game_secrets s
    where s.game_id = p_game_id and s.host_token = p_host_token
  ) then
    raise exception 'Acesso de organizador inválido';
  end if;

  update public.games
  set timer = case when p_status = 'open' and status = 'open' and p_round = round then timer else null end,
      status = p_status,
      round = p_round,
      state = coalesce(p_state, state),
      revision = revision + 1,
      updated_at = clock_timestamp()
  where id = p_game_id and revision = p_revision
  returning revision into v_revision;

  if v_revision is null then
    raise exception 'A partida mudou em outro aparelho. Atualize e tente de novo';
  end if;
  return v_revision;
end;
$$;
grant execute on function public.host_update_game(uuid, uuid, integer, text, integer, jsonb)
  to anon, authenticated;

-- Bloqueia a partida, espera os envios já iniciados e devolve um retrato
-- consistente para o cálculo. Uma segunda tela com revisão antiga é recusada.
create or replace function public.host_begin_close(
  p_game_id uuid, p_host_token uuid, p_revision integer, p_round integer
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_game public.games%rowtype;
  v_teams jsonb;
  v_decisions jsonb;
begin
  if not exists (
    select 1 from public.game_secrets s
    where s.game_id = p_game_id and s.host_token = p_host_token
  ) then
    raise exception 'Acesso de organizador inválido';
  end if;

  select * into v_game from public.games where id = p_game_id for update;
  if v_game.revision <> p_revision then
    raise exception 'A partida mudou em outro aparelho. Atualize e tente de novo';
  end if;
  if v_game.round <> p_round or v_game.status not in ('open', 'closing') then
    raise exception 'Este mês não está aberto para fechamento';
  end if;

  update public.games
  set status = 'closing', timer = null,
      revision = revision + 1, updated_at = clock_timestamp()
  where id = p_game_id;

  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name)
                            order by t.created_at, t.id), '[]'::jsonb)
  into v_teams from public.teams t where t.game_id = p_game_id;
  select coalesce(jsonb_object_agg(d.team_id::text, d.data), '{}'::jsonb)
  into v_decisions from public.decisions d
  where d.game_id = p_game_id and d.round = p_round;

  return jsonb_build_object(
    'revision', v_game.revision + 1,
    'state', v_game.state,
    'teams', v_teams,
    'decisions', v_decisions
  );
end;
$$;
grant execute on function public.host_begin_close(uuid, uuid, integer, integer)
  to anon, authenticated;

-- A mesma linha de games serializa entradas simultâneas e abertura/fechamento.
create or replace function public.join_game(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_game public.games%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
  v_team uuid;
  v_token uuid;
begin
  if length(v_name) = 0 then raise exception 'Informe o nome da equipe'; end if;
  if length(v_name) > 30 then raise exception 'Nome muito longo (máximo 30 caracteres)'; end if;

  select * into v_game from public.games
  where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'Partida não encontrada'; end if;
  if not (v_game.status = 'lobby' or (v_game.round = 1 and v_game.status = 'open')) then
    raise exception 'A partida já começou';
  end if;
  if (select count(*) from public.teams where game_id = v_game.id) >= 30 then
    raise exception 'A partida já tem 30 equipes';
  end if;
  if exists (select 1 from public.teams where game_id = v_game.id and lower(name) = lower(v_name)) then
    raise exception 'Já existe uma equipe com esse nome';
  end if;

  insert into public.teams (game_id, name) values (v_game.id, v_name) returning id into v_team;
  insert into public.team_secrets (team_id) values (v_team) returning token into v_token;
  return jsonb_build_object('team_id', v_team, 'token', v_token, 'game_id', v_game.id, 'name', v_name);
exception when unique_violation then
  raise exception 'Já existe uma equipe com esse nome';
end;
$$;

-- Uma concessão curta no banco mantém o limite de cinco aparelhos mesmo quando
-- o Realtime falha ou dois convites são abertos ao mesmo tempo.
create table public.team_devices (
  team_id uuid not null references public.teams (id) on delete cascade,
  device_id text not null,
  nickname text not null,
  expires_at timestamptz not null,
  primary key (team_id, device_id)
);
create index team_devices_expiry_idx on public.team_devices (expires_at);
alter table public.team_devices enable row level security;
revoke all on public.team_devices from anon, authenticated;

create or replace function public.claim_team_device(
  p_team_id uuid, p_token uuid, p_device text, p_nickname text
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_device text := btrim(coalesce(p_device, ''));
  v_nickname text := btrim(coalesce(p_nickname, ''));
begin
  if length(v_device) = 0 or length(v_device) > 64 then
    raise exception 'Identificação do celular inválida';
  end if;
  if length(v_nickname) = 0 or length(v_nickname) > 20 then
    raise exception 'Apelido inválido';
  end if;
  perform 1 from public.teams t
  join public.team_secrets s on s.team_id = t.id
  where t.id = p_team_id and s.token = p_token for update of t;
  if not found then raise exception 'Sessão da equipe inválida'; end if;

  delete from public.team_devices
  where team_id = p_team_id and expires_at <= clock_timestamp();
  if not exists (
    select 1 from public.team_devices
    where team_id = p_team_id and device_id = v_device
  ) and (select count(*) from public.team_devices where team_id = p_team_id) >= 5 then
    raise exception 'A equipe já tem 5 celulares conectados';
  end if;
  insert into public.team_devices (team_id, device_id, nickname, expires_at)
  values (p_team_id, v_device, v_nickname, clock_timestamp() + interval '45 seconds')
  on conflict (team_id, device_id) do update
    set nickname = excluded.nickname, expires_at = excluded.expires_at;
end;
$$;
grant execute on function public.claim_team_device(uuid, uuid, text, text)
  to anon, authenticated;

-- O bloqueio compartilhado impede o fechamento de passar por um envio em andamento.
drop function public.submit_decision(uuid, uuid, integer, jsonb, text, text);
create function public.submit_decision(
  p_team_id uuid, p_token uuid, p_round integer, p_data jsonb,
  p_by text default null, p_device text default null, p_host_token uuid default null
)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  v_game public.games%rowtype;
  v_by text := left(nullif(btrim(coalesce(p_by, '')), ''), 20);
  v_device text := left(p_device, 64);
  v_now timestamptz;
begin
  if not exists (
    select 1 from public.team_secrets s
    where s.team_id = p_team_id and s.token = p_token
  ) then
    raise exception 'Sessão da equipe inválida';
  end if;
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 65536 then
    raise exception 'Decisão inválida';
  end if;

  select g.* into v_game from public.games g
  join public.teams t on t.game_id = g.id
  where t.id = p_team_id for share of g;
  v_now := clock_timestamp();
  if not exists (
    select 1 from public.game_secrets s
    where s.game_id = v_game.id and s.host_token = p_host_token
  ) and not exists (
    select 1 from public.team_devices d
    where d.team_id = p_team_id and d.device_id = v_device
      and d.expires_at > clock_timestamp()
  ) then
    raise exception 'Celular não conectado. Reabra a equipe e tente de novo';
  end if;
  if v_game.status <> 'open' or v_game.round <> p_round then
    raise exception 'O mês % não está aberto para decisões', p_round;
  end if;
  if v_game.timer is not null
     and (v_game.timer->>'round')::integer = p_round
     and v_game.timer->>'deadline' is not null
     and v_now > (v_game.timer->>'deadline')::timestamptz + interval '2 seconds' then
    raise exception 'O tempo do mês % acabou', p_round;
  end if;

  insert into public.decisions (team_id, game_id, round, data, updated_at, submitted_by, submitted_device)
  values (p_team_id, v_game.id, p_round, p_data, v_now, v_by, v_device)
  on conflict (team_id, round) do update
    set data = excluded.data, updated_at = excluded.updated_at,
        submitted_by = excluded.submitted_by, submitted_device = excluded.submitted_device;
  update public.teams
  set submitted_round = p_round, last_submit_by = v_by, last_submit_at = v_now
  where id = p_team_id;
  return v_now;
end;
$$;
grant execute on function public.submit_decision(uuid, uuid, integer, jsonb, text, text, uuid)
  to anon, authenticated;

create or replace function public.host_remove_team(
  p_game_id uuid, p_host_token uuid, p_team_id uuid
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_game public.games%rowtype;
begin
  if not exists (
    select 1 from public.game_secrets s
    where s.game_id = p_game_id and s.host_token = p_host_token
  ) then
    raise exception 'Acesso de organizador inválido';
  end if;
  select * into v_game from public.games where id = p_game_id for update;
  if v_game.status not in ('lobby', 'open', 'results') then
    raise exception 'Não é possível remover equipes enquanto o mês está sendo calculado ou depois do fim';
  end if;
  delete from public.teams where id = p_team_id and game_id = p_game_id;
end;
$$;

drop policy "games are public" on public.games;
drop policy "teams are public" on public.teams;
revoke all on public.games, public.teams from anon, authenticated;

-- Funções são executáveis por PUBLIC por padrão no PostgreSQL. Expomos apenas
-- as RPCs usadas pelo site; funções auxiliares e triggers ficam privadas.
revoke execute on function public.create_game() from public, anon, authenticated;
revoke execute on function public.host_login(text, uuid) from public, anon, authenticated;
revoke execute on function public.host_get_decisions(uuid, uuid, integer) from public, anon, authenticated;
revoke execute on function public.host_update_game(uuid, uuid, integer, text, integer, jsonb) from public, anon, authenticated;
revoke execute on function public.host_remove_team(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.join_game(text, text) from public, anon, authenticated;
revoke execute on function public.team_session(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.submit_decision(uuid, uuid, integer, jsonb, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.host_team_token(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.iso_time(timestamptz) from public, anon, authenticated;
revoke execute on function public.server_time() from public, anon, authenticated;
revoke execute on function public.host_timer(uuid, uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.game_meta(text) from public, anon, authenticated;
revoke execute on function public.game_view(text) from public, anon, authenticated;
revoke execute on function public.teams_for_code(text) from public, anon, authenticated;
revoke execute on function public.host_begin_close(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.claim_team_device(uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.signal_game_change() from public, anon, authenticated;
revoke execute on function public.signal_team_change() from public, anon, authenticated;

grant execute on function public.create_game(), public.server_time() to anon, authenticated;
grant execute on function public.host_login(text, uuid), public.host_get_decisions(uuid, uuid, integer),
  public.host_update_game(uuid, uuid, integer, text, integer, jsonb),
  public.host_remove_team(uuid, uuid, uuid), public.host_team_token(uuid, uuid, uuid),
  public.host_timer(uuid, uuid, text, integer), public.host_begin_close(uuid, uuid, integer, integer)
  to anon, authenticated;
grant execute on function public.join_game(text, text), public.team_session(uuid, uuid),
  public.submit_decision(uuid, uuid, integer, jsonb, text, text, uuid),
  public.claim_team_device(uuid, uuid, text, text), public.game_meta(text),
  public.game_view(text), public.teams_for_code(text)
  to anon, authenticated;

