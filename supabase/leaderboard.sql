-- 在 Supabase SQL Editor 執行一次。公開端只能透過函式讀寫。
create schema if not exists snapbar;
create table if not exists snapbar.scores (
  event_id text not null,
  player text not null,
  nickname text not null,
  pieces integer not null,
  mistakes integer not null,
  last_ms integer not null,
  primary key (event_id, player)
);
alter table snapbar.scores enable row level security;
revoke all on snapbar.scores from public, anon, authenticated;

create or replace function public.snapbar_board(
  room text, token text, entry jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  identity_hash text;
begin
  if room is null or room !~ '^[a-z0-9_-]{1,32}$' or
     token is null or token !~ '^[a-f0-9]{48}$' then
    raise exception 'Invalid player or room';
  end if;
  identity_hash := encode(sha256(convert_to(room || ':' || token, 'UTF8')), 'hex');
  if entry is not null then
    if not coalesce(
      entry->>'name' ~ '^[A-Za-z0-9一-鿿_-]{1,10}$'
      and (entry->>'count')::integer between 0 and 100
      and (entry->>'misses')::integer between 0 and 45
      and (entry->>'ms')::integer between (entry->>'count')::integer * 80 and 20000
      and ((entry->>'count')::integer > 0 or (entry->>'ms')::integer = 20000),
      false) then
      raise exception 'Invalid result';
    end if;
    insert into snapbar.scores as current_score
    values (room, identity_hash, entry->>'name', (entry->>'count')::integer,
      (entry->>'misses')::integer, (entry->>'ms')::integer)
    on conflict (event_id, player) do update set
      nickname = excluded.nickname, pieces = excluded.pieces,
      mistakes = excluded.mistakes, last_ms = excluded.last_ms
    where (-excluded.pieces, excluded.mistakes, excluded.last_ms)
       <= (-current_score.pieces, current_score.mistakes, current_score.last_ms);
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', nickname, 'count', pieces, 'misses', mistakes, 'ms', last_ms,
      'mine', player = identity_hash
    ) order by pieces desc, mistakes, last_ms, player), '[]'::jsonb)
    from snapbar.scores where event_id = room
  );
end;
$$;
revoke execute on function public.snapbar_board(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.snapbar_board(text,text,jsonb) to anon;
