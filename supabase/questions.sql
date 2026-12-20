-- 每個場次只儲存與內建題庫的差異。版本號防止兩個後台互相覆蓋。
create table snapbar.question_sets (
  event_id text primary key references snapbar.events(code) on delete cascade,
  revision integer not null,
  config jsonb not null
);
alter table snapbar.question_sets enable row level security;
revoke all on snapbar.question_sets from public,anon,authenticated;

create function snapbar.bank(room text,access_key text,expected integer,changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  editor boolean := access_key is not null;
  ver integer;
  data jsonb;
  item jsonb;
  kind text;
  field text;
  limits jsonb;
begin
  if room is null or room !~ '^[a-z0-9_-]{1,32}$' then raise exception 'Invalid room'; end if;
  if editor and not exists(select 1 from snapbar.admin_keys
    where digest=sha256(convert_to(access_key,'UTF8'))) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if changes is not null then
    if not editor then raise insufficient_privilege using message='Access denied'; end if;
    perform pg_advisory_xact_lock(hashtextextended(room,0));
  end if;
  select revision,config into ver,data from snapbar.question_sets where event_id=room;
  ver := coalesce(ver,0);
  data := coalesce(data,'{"items":[],"custom":[]}');
  if changes is not null then
    if expected is distinct from ver then raise exception 'Stale bank'; end if;
    if jsonb_typeof(changes->'items') is distinct from 'array'
      or jsonb_typeof(changes->'custom') is distinct from 'array'
      or not (changes->'custom' <@ '["search","mail","translate","pop"]'::jsonb)
      or octet_length(changes::text)>180000 or jsonb_array_length(changes->'items')>500 then
      raise exception 'Invalid bank';
    end if;
    if (select count(distinct x->>'id') from jsonb_array_elements(changes->'items') x)
        <> jsonb_array_length(changes->'items') then raise exception 'Duplicate id'; end if;
    for item in select value from jsonb_array_elements(changes->'items') loop
      kind := item->>'type';
      if kind is null or kind not in ('search','mail','translate','pop')
        or (item->>'id') !~ ('^'||kind||'([0-9]{2}|_[a-f0-9]{24})$')
        or jsonb_typeof(item->'disabled') is distinct from 'boolean'
        then raise exception 'Invalid item'; end if;
      if kind='pop' then
        limits := '{"text":18,"button":5,"place":3}';
        if item->>'place' not in ('top','mid','low') then raise exception 'Invalid placement'; end if;
      else
        limits := '{"from":6,"pre":8,"word":20,"post":10,"answer":16,"emoji":6,"theme":10}';
        if char_length((item->>'pre')||(item->>'word')||(item->>'post'))>24 then
          raise exception 'Long message';
        end if;
      end if;
      for field in select jsonb_object_keys(limits) loop
        if jsonb_typeof(item->field) is distinct from 'string'
          or char_length(item->>field)>(limits->>field)::int
          or (field not in ('pre','post') and btrim(item->>field)='')
          or item->>field ~ '[[:cntrl:]<>]' then raise exception 'Invalid field'; end if;
      end loop;
    end loop;
    foreach kind in array array['search','mail','translate','pop'] loop
      if (changes->'custom' ? kind or
        (select count(*) from jsonb_array_elements(changes->'items') x
         where x->>'type'=kind and x->>'id' ~ '[a-z][0-9]{2}$' and x->>'id' !~ '_' and (x->>'disabled')::boolean)
        >= (case when kind='pop' then 30 else 50 end))
        and not exists(select 1 from jsonb_array_elements(changes->'items') x
          where x->>'type'=kind and x->>'id' ~ '_' and not (x->>'disabled')::boolean)
        then raise exception 'Empty pool'; end if;
    end loop;
    ver := ver+1;
    data := changes;
    insert into snapbar.question_sets values(room,ver,data)
      on conflict(event_id) do update set revision=excluded.revision,config=excluded.config;
  end if;
  if not editor then
    data := jsonb_build_object('custom',data->'custom','items',coalesce((
      select jsonb_agg(case when (x->>'disabled')::boolean then
        jsonb_build_object('id',x->>'id','disabled',true) else x end)
      from jsonb_array_elements(data->'items') x),'[]'));
  end if;
  return jsonb_build_object('revision',ver,'config',data);
end;
$$;
create function public.snapbar_bank(room text,access_key text,expected integer,changes jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select snapbar.bank(room,access_key,expected,changes)
$$;
revoke execute on function snapbar.bank(text,text,integer,jsonb),public.snapbar_bank(text,text,integer,jsonb)
  from public,anon,authenticated;
grant execute on function snapbar.bank(text,text,integer,jsonb),public.snapbar_bank(text,text,integer,jsonb) to anon;
