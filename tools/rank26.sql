-- Apply after ballot26.sql. Player nominations and ranking indexes freeze on opening.
lock table jfl_awards.categories, jfl_awards.votes in share row exclusive mode;
do $$ begin
 if exists(select 1 from jfl_awards.votes where category='player') or
 not exists(select 1 from jfl_awards.categories where category='player' and phase='draft') then
  raise exception 'Player ballot must be an unused draft';
 end if;
end $$;
alter table jfl_awards.categories
 add column manual_entries jsonb,
 add column nomination_source text not null default 'manual' check (nomination_source in ('manual','points')),
 add column rank_count int check(rank_count between 1 and slots);
update jfl_awards.categories set manual_entries=entries,rank_count=20,revision=revision+1 where category='player';
alter table jfl_awards.votes add column ranking integer[],
 add constraint ranked_player check ((category='player')=(ranking is not null));

create function jfl_awards.tally26()
returns table(candidate integer,points bigint,firsts bigint,place bigint)
language sql stable set search_path='' as $$
 with totals as (
  select x.id, coalesce(sum(v.weight),0)::bigint pts, count(*) filter(where v.pos=1) wins
  from jfl_awards.categories c
  cross join lateral generate_series(0,c.slots-1) x(id)
  left join (
    select r.id,r.pos,cardinality(b.ranking)+1-r.pos as weight
    from jfl_awards.votes b cross join lateral unnest(b.ranking) with ordinality r(id,pos)
    where b.category='player'
  ) v on v.id=x.id
  where c.category='player'
  group by x.id
 )
 select id,pts,wins,rank() over(order by pts desc,wins desc) from totals
$$;
revoke all on function jfl_awards.tally26() from public,anon,authenticated;

create or replace function public.jfl_ballot26() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('window',(now() at time zone 'America/Toronto')::date between date '2026-12-12' and date '2026-12-24',
 'admin',public.is_admin(),'categories',jsonb_agg(jsonb_build_object(
 'category',c.category,'slots',c.slots,'phase',c.phase,'revision',c.revision,'winner',c.winner,
 'entries',case when c.phase<>'draft' or public.is_admin() then c.entries else '[]'::jsonb end,
 'mine',(select choice from jfl_awards.votes v where v.category=c.category and voter=auth.uid()),
 'limit',c.rank_count,
 'source',case when public.is_admin() then c.nomination_source end,
 'ranking',(select ranking from jfl_awards.votes v where v.category=c.category and voter=auth.uid()),
 'results',case when c.category='player' and (public.is_admin() or c.phase='published') then
  (select jsonb_agg(to_jsonb(r) order by place,candidate) from jfl_awards.tally26() r) end,
 'counts',case when public.is_admin() then (select jsonb_object_agg(choice,n) from
 (select choice,count(*) n from jfl_awards.votes v where v.category=c.category group by choice) t) end)))
 from jfl_awards.categories c
$$;
create or replace function public.jfl_action26(cat text,rev int,act text,idx int default null,entries_in jsonb default null)
returns void language plpgsql security definer set search_path='' as $$
declare c jfl_awards.categories; picks integer[]; candidate jsonb; uid uuid:=auth.uid(); season text:='60ba3869-6e74-4005-8567-e0871d4759b3';
begin
 if uid is null or not exists(select 1 from public.profiles where id=uid) then raise exception 'login'; end if;
 select * into strict c from jfl_awards.categories where category=cat for update;
 if c.revision is distinct from rev then raise exception 'stale'; end if;
 if act='vote' then
  if c.phase<>'open' or c.slots=1 or (now() at time zone 'America/Toronto')::date not between date '2026-12-12' and date '2026-12-24' then raise exception 'closed'; end if;
  if cat='player' then
   if entries_in is null or jsonb_typeof(entries_in)<>'array' or jsonb_array_length(entries_in)<>c.rank_count then raise exception 'ranking'; end if;
   if exists(select 1 from jsonb_array_elements(entries_in) a where jsonb_typeof(a)<>'number' or a::text !~ '^[0-9]+$') then raise exception 'ranking'; end if;
   select array_agg(i::int order by ord) into picks from jsonb_array_elements_text(entries_in) with ordinality r(i,ord);
   if (select count(distinct i) from unnest(picks) i where i>=0 and i<c.slots)<>c.rank_count then raise exception 'ranking'; end if;
   insert into jfl_awards.votes(category,voter,choice,ranking) values(cat,uid,picks[1],picks)
    on conflict(category,voter) do update set ranking=excluded.ranking,choice=excluded.choice;
   return;
  end if;
  if idx is null or idx<0 or idx>=jsonb_array_length(c.entries) then raise exception 'invalid'; end if;
  insert into jfl_awards.votes(category,voter,choice) values(cat,uid,idx) on conflict(category,voter) do update set choice=excluded.choice;
  return;
 end if;
 if public.is_admin() is not true then raise exception 'admin'; end if;
 if act='manual' and cat='player' and c.phase='draft' then
  update jfl_awards.categories set entries=manual_entries,nomination_source='manual' where category=cat;
 elsif (act='save' or (act='points' and cat='player')) and c.phase='draft' then
  if act='points' and (entries_in is null or jsonb_array_length(entries_in)<>c.slots) then raise exception 'incomplete'; end if;
  if act='save' and c.nomination_source='points' then raise exception 'locked'; end if;
  if entries_in is null or jsonb_typeof(entries_in)<>'array' or jsonb_array_length(entries_in)>c.slots then raise exception 'invalid'; end if;
  for candidate in select value from jsonb_array_elements(entries_in) loop
   if jsonb_typeof(candidate)<>'object' or candidate - array['player','match','note']::text[] <> '{}'::jsonb or length(candidate::text)>450 then raise exception 'invalid'; end if;
   if cat<>'match' and not exists(select 1 from public.players where name=candidate->>'player') then raise exception 'player'; end if;
   if cat in ('performance','goal','match') and not exists(select 1 from public.games g where g.id::text=candidate->>'match' and g.date::date between '2026-08-28' and '2026-12-11' and not coalesce((to_jsonb(g)->>'friendly')::boolean,(g.teams->0->'matchMeta'->>'friendly')::boolean,false)) then raise exception 'match'; end if;
   if cat='goal' and coalesce(trim(candidate->>'note'),'')='' then raise exception 'note'; end if;
  end loop;
  if (select count(distinct (case when cat='goal' then value when cat='performance' then value-'note' when cat='match' then value->'match' else value->'player' end)) from jsonb_array_elements(entries_in))<>jsonb_array_length(entries_in) then raise exception 'duplicate'; end if;
  update jfl_awards.categories set entries=entries_in,
   nomination_source=case when act='points' then 'points' else 'manual' end,
   manual_entries=case when cat='player' and act='save' then entries_in else manual_entries end
   where category=cat;
 elsif act='open' and c.phase in ('draft','paused') and c.slots>1 and jsonb_array_length(c.entries)=c.slots then
  if (now() at time zone 'America/Toronto')::date not between date '2026-12-12' and date '2026-12-24' then raise exception 'closed'; end if;
  update jfl_awards.categories set phase='open' where category=cat;
 elsif act='pause' and c.phase='open' then
  update jfl_awards.categories set phase='paused' where category=cat;
 elsif act='draft' and c.phase='paused' and not exists(select 1 from jfl_awards.votes where category=cat) then
  update jfl_awards.categories set phase='draft' where category=cat;
 elsif act='publish' and ((c.slots=1 and c.phase='draft') or c.phase='paused') and idx>=0 and idx<jsonb_array_length(c.entries) then
  if cat='player' and not exists(select 1 from jfl_awards.tally26() t where place=1 and t.candidate=idx and points>0) then raise exception 'leader'; end if;
  insert into public.settings(key,value) values('honour:'||season||':'||cat,(c.entries->idx)||jsonb_build_object('category',cat,'season',season));
  update jfl_awards.categories set phase='published',winner=idx where category=cat;
 else raise exception 'locked'; end if;
 update jfl_awards.categories set revision=revision+1 where category=cat;
end $$;
revoke all on function public.jfl_ballot26(), public.jfl_action26(text,int,text,int,jsonb) from public,anon,authenticated;
grant execute on function public.jfl_ballot26() to anon,authenticated;
grant execute on function public.jfl_action26(text,int,text,int,jsonb) to authenticated;
