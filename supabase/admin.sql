-- 先執行 leaderboard.sql，再執行本次升級一次。既有分數保留。
create table snapbar.admin_keys (digest bytea primary key);
create table snapbar.events (
  code text primary key,
  epoch text not null default ''
);
create table snapbar.resets (
  event_id text not null, player text not null, epoch text not null,
  primary key (event_id, player)
);
alter table snapbar.admin_keys enable row level security;
alter table snapbar.events enable row level security;
alter table snapbar.resets enable row level security;
revoke all on all tables in schema snapbar from public, anon, authenticated;
alter table snapbar.scores add column score_id uuid not null default gen_random_uuid();
create function snapbar.refresh_id() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.nickname,new.pieces,new.mistakes,new.last_ms) is distinct from
     (old.nickname,old.pieces,old.mistakes,old.last_ms) then
    new.score_id := gen_random_uuid();
  end if;
  return new;
end;
$$;
create trigger score_changed before update on snapbar.scores
  for each row execute function snapbar.refresh_id();
insert into snapbar.events(code)
select distinct event_id from snapbar.scores
union select 'summit' union select 'rehearsal' union select 'ai-summit';

-- 原本的計分只供內部使用，兩版公開介面都要經過重設檢查。
alter function public.snapbar_board(text,text,jsonb) set schema snapbar;
revoke all on function snapbar.snapbar_board(text,text,jsonb) from public, anon, authenticated;
alter function snapbar.snapbar_board(text,text,jsonb) security invoker;

create function snapbar.sync_board(room text, token text, entry jsonb, revision text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  who text := encode(sha256(convert_to(room || ':' || token, 'UTF8')), 'hex');
  current_epoch text;
  board jsonb;
begin
  if entry is not null then
    perform pg_advisory_xact_lock(hashtextextended(room,0));
  end if;
  select coalesce(
    (select epoch from snapbar.resets where event_id=room and player=who),
    (select epoch from snapbar.events where code=room), ''
  ) into current_epoch;
  if revision is distinct from current_epoch then entry := null; end if;
  board := snapbar.snapbar_board(room,token,entry);
  if entry is not null then
    insert into snapbar.events(code) values(room) on conflict do nothing;
  end if;
  return jsonb_build_object('rows',board,'revision',current_epoch);
end;
$$;

create function public.snapbar_board_v2(room text, token text, entry jsonb, revision text)
returns jsonb language sql security invoker set search_path = '' as $$
  select snapbar.sync_board(room,token,entry,revision)
$$;
create function public.snapbar_board(room text, token text, entry jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select snapbar.sync_board(room,token,entry,'')->'rows'
$$;

create function snapbar.manage(access_key text, action text, room text, expected text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  removed text;
  snapshot text;
  standings jsonb;
  rooms jsonb;
begin
  if not exists (select 1 from snapbar.admin_keys where
    digest = sha256(convert_to(access_key,'UTF8'))) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if room is null or room !~ '^[a-z0-9_-]{1,32}$' then
    raise exception 'Invalid room';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(room,0));
  if action='create' then
    insert into snapbar.events(code) values(room) on conflict do nothing;
  elsif action='remove' then
    delete from snapbar.scores where event_id=room and score_id=expected::uuid
      returning player into removed;
    if not found then raise exception 'Stale board'; end if;
    insert into snapbar.resets values(room,removed,gen_random_uuid()::text)
      on conflict(event_id,player) do update set epoch=excluded.epoch;
  elsif action='clear' then
    select string_agg(score_id::text,',' order by score_id) into snapshot
      from snapbar.scores where event_id=room;
    if snapshot is null or snapshot is distinct from expected then
      raise exception 'Stale board';
    end if;
    update snapbar.events set epoch=gen_random_uuid()::text where code=room;
    if not found then raise exception 'Invalid room'; end if;
    delete from snapbar.resets where event_id=room;
    delete from snapbar.scores where event_id=room;
  elsif action is distinct from 'read' then raise exception 'Invalid action';
  end if;
  select jsonb_agg(jsonb_build_object('code',code,'size',n) order by code)
    into rooms from (
      select code,count(s.player) n from snapbar.events e
      left join snapbar.scores s on e.code=s.event_id group by code
    ) list;
  select coalesce(jsonb_agg(to_jsonb(t) order by place,id),'[]'::jsonb)
    into standings from (
      select score_id id,nickname,pieces,mistakes,last_ms,
        rank() over(order by pieces desc,mistakes,last_ms) place
      from snapbar.scores where event_id=room
    ) t;
  return jsonb_build_object('rooms',rooms,'rows',standings);
end;
$$;
create function public.snapbar_admin(access_key text,action text,room text,expected text)
returns jsonb language sql security invoker set search_path = '' as $$
  select snapbar.manage(access_key,action,room,expected)
$$;

grant usage on schema snapbar to anon;
revoke execute on all functions in schema snapbar from public,anon,authenticated;
grant execute on function snapbar.sync_board(text,text,jsonb,text), snapbar.manage(text,text,text,text) to anon;
revoke execute on function public.snapbar_board(text,text,jsonb),
  public.snapbar_board_v2(text,text,jsonb,text),public.snapbar_admin(text,text,text,text)
  from public,anon,authenticated;
grant execute on function public.snapbar_board(text,text,jsonb),
  public.snapbar_board_v2(text,text,jsonb,text),public.snapbar_admin(text,text,text,text) to anon;
