-- Termos simples: "pregão" virou "mês" na mensagem de erro do timer.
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
