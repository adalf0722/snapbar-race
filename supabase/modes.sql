-- 在 admin.sql 後執行一次。新版使用獨立的雙模式成績表。
create table snapbar.runs (
  event_id text not null, mode text not null check (mode in ('manual','snap')),
  player text not null, nickname text not null,
  pieces integer not null check (pieces between 0 and 100),
  mistakes integer not null check (mistakes between 0 and 10000),
  last_ms integer not null check (last_ms between pieces*80 and 20000),
  score_id uuid not null default gen_random_uuid(),
  primary key(event_id,mode,player)
);
create trigger run_changed before update on snapbar.runs
  for each row execute function snapbar.refresh_id();
-- 空的 player 代表本場整個模式重設。
create table snapbar.epochs (
  event_id text not null, mode text not null, player text not null,
  revision uuid not null default gen_random_uuid(),
  primary key(event_id,mode,player)
);
alter table snapbar.runs enable row level security;
alter table snapbar.epochs enable row level security;
revoke all on snapbar.runs,snapbar.epochs from public,anon,authenticated;

create function snapbar.standings(room text, who text, admin_view boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
  with results as (
    select mode,player,nickname,pieces,mistakes,last_ms,score_id,
      null::integer as manual,null::integer as snap
    from snapbar.runs where event_id=room
    union all
    select 'gain',s.player,s.nickname,s.pieces-m.pieces,null,null,null,m.pieces,s.pieces
    from snapbar.runs s join snapbar.runs m using(event_id,player)
    where s.event_id=room and s.mode='snap' and m.mode='manual'
      and s.pieces>0 and m.pieces>0
  ), ranked as (
    select *,rank() over(partition by mode order by pieces desc,mistakes,last_ms) as place
    from results
  ), boards as (
    select mode,jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'nickname',nickname,'pieces',pieces,'mistakes',mistakes,'last_ms',last_ms,
      'place',place,'mine',player=who,'manual',manual,'snap',snap,
      'id',case when admin_view then score_id end
    )) order by place,player) items from ranked group by mode
  )
  select coalesce(jsonb_object_agg(mode,items),'{}') from boards
$$;

create function snapbar.race(room text,token text,entries jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  who text := encode(sha256(convert_to(room || ':' || token,'UTF8')),'hex');
  kind text;
  entry jsonb;
  current_epoch text;
  versions jsonb := '{}';
  label text;
begin
  if room is null or room !~ '^[a-z0-9_-]{1,32}$' or
     token is null or token !~ '^[a-f0-9]{48}$' then raise exception 'Invalid player or room'; end if;
  if entries <> '{}'::jsonb then
    perform pg_advisory_xact_lock(hashtextextended(room,0));
  end if;
  foreach kind in array array['manual','snap'] loop
    select coalesce((select revision::text from snapbar.epochs
      where event_id=room and mode=kind and player in ('',who)
      order by player desc limit 1),'') into current_epoch;
    versions := versions || jsonb_build_object(kind,current_epoch);
    entry := entries->kind;
    if entry is null or (entry->>'revision') is distinct from current_epoch then continue; end if;
    label := entry->>'name';
    if label is null or label !~ '^[A-Za-z0-9一-鿿_-]{1,10}$'
      or (kind='snap' and (entry->>'misses')::integer>45)
      or ((entry->>'count')::integer=0 and (entry->>'ms')::integer<>20000)
      then raise exception 'Invalid result'; end if;
    insert into snapbar.events(code) values(room) on conflict do nothing;
    insert into snapbar.runs as old_run(event_id,mode,player,nickname,pieces,mistakes,last_ms)
    values(room,kind,who,label,(entry->>'count')::integer,(entry->>'misses')::integer,(entry->>'ms')::integer)
    on conflict(event_id,mode,player) do update set
      nickname=excluded.nickname,pieces=excluded.pieces,mistakes=excluded.mistakes,last_ms=excluded.last_ms
      where (-excluded.pieces,excluded.mistakes,excluded.last_ms)
        <= (-old_run.pieces,old_run.mistakes,old_run.last_ms);
    update snapbar.runs set nickname=label where event_id=room and player=who and nickname<>label;
  end loop;
  return jsonb_build_object('boards',snapbar.standings(room,who,false),'versions',versions);
end;
$$;

create function snapbar.control(access_key text,action text,room text,kind text,expected text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  removed text;
  snapshot text;
  rooms jsonb;
  target text;
begin
  if not exists(select 1 from snapbar.admin_keys where digest=sha256(convert_to(access_key,'UTF8'))) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if room is null or room !~ '^[a-z0-9_-]{1,32}$' or kind is null or
     kind not in ('manual','snap','all') then raise exception 'Invalid scope'; end if;
  perform pg_advisory_xact_lock(hashtextextended(room,0));
  if action='create' then
    insert into snapbar.events(code) values(room) on conflict do nothing;
  elsif action='remove' then
    delete from snapbar.runs where event_id=room and mode=kind and score_id=expected::uuid
      returning player into removed;
    if not found then raise exception 'Stale board'; end if;
    insert into snapbar.epochs(event_id,mode,player) values(room,kind,removed)
      on conflict(event_id,mode,player) do update set revision=excluded.revision;
  elsif action='clear' then
    select string_agg(score_id::text,',' order by score_id) into snapshot
      from snapbar.runs where event_id=room and (mode=kind or kind='all');
    if snapshot is null or snapshot is distinct from expected then raise exception 'Stale board'; end if;
    foreach target in array array['manual','snap'] loop
      if kind not in ('all',target) then continue; end if;
      delete from snapbar.runs where event_id=room and mode=target;
      delete from snapbar.epochs where event_id=room and mode=target;
      insert into snapbar.epochs(event_id,mode,player) values(room,target,'');
    end loop;
  elsif action is distinct from 'read' then raise exception 'Invalid action';
  end if;
  select jsonb_agg(jsonb_build_object('code',code,'size',n) order by code)
    into rooms from (select code,count(distinct r.player) n from snapbar.events e
      left join snapbar.runs r on e.code=r.event_id group by code) list;
  return jsonb_build_object('rooms',rooms,'boards',snapbar.standings(room,null,true));
end;
$$;

create function public.snapbar_race(room text,token text,entries jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select snapbar.race(room,token,entries)
$$;
create function public.snapbar_control(access_key text,action text,room text,kind text,expected text)
returns jsonb language sql security invoker set search_path='' as $$
  select snapbar.control(access_key,action,room,kind,expected)
$$;
revoke execute on function snapbar.standings(text,text,boolean),
  snapbar.race(text,text,jsonb),snapbar.control(text,text,text,text,text),
  public.snapbar_race(text,text,jsonb),public.snapbar_control(text,text,text,text,text)
  from public,anon,authenticated;
grant execute on function snapbar.race(text,text,jsonb),snapbar.control(text,text,text,text,text),
  public.snapbar_race(text,text,jsonb),public.snapbar_control(text,text,text,text,text) to anon;
