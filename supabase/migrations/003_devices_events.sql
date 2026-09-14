-- Vários celulares por equipe: cada envio guarda o apelido e o aparelho de quem enviou.

alter table public.teams
  add column if not exists last_submit_by text,
  add column if not exists last_submit_at timestamptz;

alter table public.decisions
  add column if not exists submitted_by text,
  add column if not exists submitted_device text;

drop function if exists public.submit_decision(uuid, uuid, int, jsonb);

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
