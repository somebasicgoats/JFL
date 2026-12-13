-- Fresh installations only. Private nominations are entered in the admin UI.
create schema if not exists jfl_awards;
revoke all on schema jfl_awards from public,anon,authenticated;
create table jfl_awards.categories(
 category text primary key, slots int not null, entries jsonb not null default '[]',
 phase text not null default 'draft' check(phase in ('draft','open','paused','published')),
 revision int not null default 1, winner int);
create table jfl_awards.votes(
 category text references jfl_awards.categories, voter uuid not null,
 choice int not null, primary key(category,voter));
alter table jfl_awards.categories enable row level security;
alter table jfl_awards.votes enable row level security;
insert into jfl_awards.categories(category,slots,entries)
values
('player',20,'[]'),
('goalkeeper',3,'[]'),
('defender',5,'[]'),
('prospect',5,'[]'),
('scorer',1,'[]'),
('playmaker',1,'[]'),
('fairplay',3,'[]'),
('performance',5,'[]'),
('match',5,'[]'),
('goal',5,'[]');

create function public.jfl_ballot26() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('window',(now() at time zone 'America/Toronto')::date between date '2026-12-12' and date '2026-12-24',
 'admin',public.is_admin(),'categories',jsonb_agg(jsonb_build_object(
 'category',c.category,'slots',c.slots,'phase',c.phase,'revision',c.revision,'winner',c.winner,
 'entries',case when c.phase<>'draft' or public.is_admin() then c.entries else '[]'::jsonb end,
 'mine',(select choice from jfl_awards.votes v where v.category=c.category and voter=auth.uid()),
 'counts',case when public.is_admin() then (select jsonb_object_agg(choice,n) from
 (select choice,count(*) n from jfl_awards.votes v where v.category=c.category group by choice) t) end)))
 from jfl_awards.categories c
$$;
create function public.jfl_action26(cat text,rev int,act text,idx int default null,entries_in jsonb default null)
returns void language plpgsql security definer set search_path='' as $$
declare c jfl_awards.categories; candidate jsonb; uid uuid:=auth.uid(); season text:='60ba3869-6e74-4005-8567-e0871d4759b3';
begin
 if uid is null or not exists(select 1 from public.profiles where id=uid) then raise exception 'login'; end if;
 select * into strict c from jfl_awards.categories where category=cat for update;
 if c.revision is distinct from rev then raise exception 'stale'; end if;
 if act='vote' then
  if c.phase<>'open' or c.slots=1 or (now() at time zone 'America/Toronto')::date not between date '2026-12-12' and date '2026-12-24' then raise exception 'closed'; end if;
  if idx is null or idx<0 or idx>=jsonb_array_length(c.entries) then raise exception 'invalid'; end if;
  insert into jfl_awards.votes values(cat,uid,idx) on conflict(category,voter) do update set choice=excluded.choice;
  return;
 end if;
 if public.is_admin() is not true then raise exception 'admin'; end if;
 if act='save' and c.phase='draft' then
  if entries_in is null or jsonb_typeof(entries_in)<>'array' or jsonb_array_length(entries_in)>c.slots then raise exception 'invalid'; end if;
  for candidate in select value from jsonb_array_elements(entries_in) loop
   if jsonb_typeof(candidate)<>'object' or candidate - array['player','match','note']::text[] <> '{}'::jsonb or length(candidate::text)>450 then raise exception 'invalid'; end if;
   if cat<>'match' and not exists(select 1 from public.players where name=candidate->>'player') then raise exception 'player'; end if;
   if cat in ('performance','goal','match') and not exists(select 1 from public.games g where g.id::text=candidate->>'match' and g.date::date between '2026-08-28' and '2026-12-11' and not coalesce((to_jsonb(g)->>'friendly')::boolean,(g.teams->0->'matchMeta'->>'friendly')::boolean,false)) then raise exception 'match'; end if;
   if cat='goal' and coalesce(trim(candidate->>'note'),'')='' then raise exception 'note'; end if;
  end loop;
  if (select count(distinct (case when cat='goal' then value when cat='performance' then value-'note' when cat='match' then value->'match' else value->'player' end)) from jsonb_array_elements(entries_in))<>jsonb_array_length(entries_in) then raise exception 'duplicate'; end if;
  update jfl_awards.categories set entries=entries_in where category=cat;
 elsif act='open' and c.phase in ('draft','paused') and c.slots>1 and jsonb_array_length(c.entries)=c.slots then
  if (now() at time zone 'America/Toronto')::date not between date '2026-12-12' and date '2026-12-24' then raise exception 'closed'; end if;
  update jfl_awards.categories set phase='open' where category=cat;
 elsif act='pause' and c.phase='open' then
  update jfl_awards.categories set phase='paused' where category=cat;
 elsif act='draft' and c.phase='paused' and not exists(select 1 from jfl_awards.votes where category=cat) then
  update jfl_awards.categories set phase='draft' where category=cat;
 elsif act='publish' and ((c.slots=1 and c.phase='draft') or c.phase='paused') and idx>=0 and idx<jsonb_array_length(c.entries) then
  insert into public.settings(key,value) values('honour:'||season||':'||cat,(c.entries->idx)||jsonb_build_object('category',cat,'season',season));
  update jfl_awards.categories set phase='published',winner=idx where category=cat;
 else raise exception 'locked'; end if;
 update jfl_awards.categories set revision=revision+1 where category=cat;
end $$;
revoke all on function public.jfl_ballot26(), public.jfl_action26(text,int,text,int,jsonb) from public,anon,authenticated;
grant execute on function public.jfl_ballot26() to anon,authenticated;
grant execute on function public.jfl_action26(text,int,text,int,jsonb) to authenticated;
