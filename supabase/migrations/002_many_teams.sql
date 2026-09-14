-- Até 30 equipes por partida (MAX_TEAMS em src/engine/config.ts)
-- e link de recuperação de equipe gerado pelo organizador.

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
