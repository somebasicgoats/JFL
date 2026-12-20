-- Server-owned match log sessions. No new write grants on games, profiles or settings.
create schema if not exists jfl_live;
revoke all on schema jfl_live from public,anon,authenticated;
create table jfl_live.loggers (uid uuid primary key references public.profiles(id) on delete cascade);
create table jfl_live.rooms(
 id uuid primary key default gen_random_uuid(), creator uuid not null,
 started timestamptz not null, live boolean not null, rev int not null default 1,
 body jsonb not null, original uuid unique references public.games(id) on delete cascade,
 base_ts bigint, editor uuid not null);
alter table jfl_live.rooms enable row level security;
alter table jfl_live.loggers enable row level security;
alter table public.games add column if not exists match_log jsonb;
create table if not exists jfl_live.contributors(
 uid uuid not null references public.profiles(id) on delete cascade,
 draft_id uuid references jfl_live.rooms(id) on delete cascade,
 game_id uuid references public.games(id) on delete cascade,
 check (num_nonnulls(draft_id,game_id)=1),
 unique(uid,draft_id),unique(uid,game_id)
);
alter table jfl_live.contributors enable row level security;
revoke all on jfl_live.contributors from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.jfl_log27(op text, room uuid DEFAULT NULL::uuid, version_no integer DEFAULT NULL::integer, payload jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 #variable_conflict use_variable
declare
 u uuid:=auth.uid(); adm boolean:=coalesce(public.jfl_admin(),false);
 allowed boolean:=adm or exists(select from jfl_live.loggers where uid=u);
 r jfl_live.rooms; oldgame public.games; b jsonb; tm jsonb; opp jsonb; ev jsonb; p jsonb; plist jsonb; teams jsonb:='[]';
 i int; j int; nm text; used text[]:='{}'; played text[]:='{}'; side text[]; 
 goals int[]:=array[0,0]; normal int[]:=array[0,0]; shots int; dt date; target uuid; mode text; friendly boolean; star text;
begin
 if u is null then raise exception 'Login required'; end if;
 if op='access' then return to_jsonb(allowed);end if;
 if op in ('roles','grant','revoke') then
  if not adm then raise exception 'Admin only';end if;
  if op='grant' then insert into jfl_live.loggers select id from public.profiles where id=room and not is_admin on conflict do nothing;
  elsif op='revoke' then delete from jfl_live.loggers where uid=room;end if;
  return coalesce((select jsonb_agg(uid) from jfl_live.loggers),'[]');
 end if;
 if not allowed then raise exception 'Logger required';end if;
 if op='legacy_update' then
  select * into strict oldgame from public.games g where g.id=room and g.match_log is null for update;
  if (payload->'before') is distinct from jsonb_build_object('date',oldgame.date,'type',oldgame.type,'teams',oldgame.teams,'events',oldgame.events,'friendly',oldgame.friendly,'motm',oldgame.motm,'match_notes',oldgame.match_notes) then
   raise exception 'Match modifié depuis son ouverture. Recharge la page.';
  end if;
  b:=payload->'changes';dt:=(b->>'date')::date;mode:=b->>'type';
  if dt is null or dt not between '2026-01-01' and '2026-12-31' or mode is null or mode not in ('vs','scrimmage')
    or octet_length(b::text)>100000 or jsonb_typeof(b->'friendly') is distinct from 'boolean'
    or jsonb_typeof(b->'teams') is distinct from 'array' or jsonb_array_length(b->'teams')<>2
    or jsonb_typeof(b->'events') is distinct from 'array' or length(b->>'match_notes')>3000 then raise exception 'Feuille invalide';end if;
  for i in 0..1 loop
   tm:=b->'teams'->i;
   if jsonb_typeof(tm->'players') is distinct from 'array' or jsonb_array_length(tm->'players') not between 1 and 100
   or coalesce(length(tm->>'label'),0) not between 1 and 100 or coalesce(tm->>'color','') !~ '^#[a-fA-F0-9]{6}$'
   or (tm-array['name','label','color','players'])<>'{}'::jsonb then raise exception 'Équipe invalide';end if;
   for p in select value from jsonb_array_elements(tm->'players') loop
    if coalesce(length(trim(p->>'n')),0) not between 1 and 64 or (p-array['n','g','a','c','o'])<>'{}'::jsonb
     or coalesce(p->>'g','') !~ '^[0-9]{1,3}$' or coalesce(p->>'a','') !~ '^[0-9]{1,3}$'
     or coalesce(p->>'o','') !~ '^[0-9]{1,3}$' or coalesce(p->>'c','') not in ('0','1') then raise exception 'Statistiques invalides';end if;
    played:=array_append(played,p->>'n');
   end loop;
  end loop;
  star:=nullif(b->>'motm','');friendly:=(b->>'friendly')::boolean;
  if friendly then star:=null;elsif star is not null and not(star=any(played)) then raise exception 'Joueur du match invalide';end if;
  for ev in select value from jsonb_array_elements(b->'events') loop
   if coalesce(ev->>'t','') not in ('0','1') or coalesce(ev->>'og','') not in ('0','1') or not(coalesce(ev->>'s','')=any(played))
    or (coalesce(ev->>'a','')<>'' and not(ev->>'a'=any(played))) or (ev-array['s','a','t','m','og'])<>'{}'::jsonb
    or (ev->>'m')::int not between 0 and 1440 then raise exception 'But invalide';end if;
  end loop;
  update public.games set date=dt,type=mode,teams=b->'teams',events=b->'events',friendly=friendly,motm=star,match_notes=b->>'match_notes' where id=room and match_log is null;
  return jsonb_build_object('game',room);
 end if;
 if op='editable' then
  return coalesce((select jsonb_agg(g.id) from public.games g where g.match_log is not null),'[]'::jsonb);
 end if;
 if op='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'started',x.started,'live',x.live,'labels',jsonb_build_array(x.body#>>'{teams,0,label}',x.body#>>'{teams,1,label}'),'editing',x.original is not null) order by x.started desc) from jfl_live.rooms x),'[]');
 end if;
 if op='edit' then

  select * into strict oldgame from public.games where id=room and match_log is not null for update;
  select * into r from jfl_live.rooms where original=room;
  if not found then
   insert into jfl_live.rooms(creator,started,live,body,original,base_ts,editor)
   values(u,(oldgame.match_log->>'started')::timestamptz,false,oldgame.match_log->'body',room,oldgame.ts,u) returning * into r;
  end if;
 elsif op in ('start','manual') then
  if op='manual' and (payload->>'date' is null or (payload->>'date')::date<'2026-01-01') then raise exception '2026+';end if;
  if jsonb_typeof(payload->'teams') is distinct from 'array' or jsonb_array_length(payload->'teams')<>2 or octet_length(payload::text)>100000 then raise exception 'Invalid teams';end if;
  insert into jfl_live.rooms(creator,started,live,body,editor)
   values(u,case when op='start' then clock_timestamp() else ((payload->>'date')||' '||coalesce(nullif(payload->>'time',''),'12:00'))::timestamp at time zone 'America/Toronto' end,op='start',case when op='start' then payload-'ended'-'duration' else payload end,u) returning * into r;
 else
  if op='read' then select * into r from jfl_live.rooms where id=room;
  else select * into r from jfl_live.rooms where id=room for update;end if;
  if not found then return '{"closed":true}'; end if;

  if op='read' then
   if r.rev=version_no then return jsonb_build_object('unchanged',true,'now',now());end if;
  elsif r.rev is distinct from version_no then return '{"conflict":true}';
  elsif op='discard' then
   if not adm and r.creator<>u then raise exception 'Owner only';end if;
   delete from jfl_live.rooms where id=r.id;return '{"closed":true}';
  elsif op='reschedule' then
   dt:=(payload->>'date')::date;
   if r.live or dt is null or dt<'2026-01-01' then raise exception 'Date invalide';end if;
   r.started:=(dt+(r.started at time zone 'America/Toronto')::time) at time zone 'America/Toronto';
   b:=r.body||jsonb_build_object('date',dt,'time',to_char(r.started at time zone 'America/Toronto','HH24:MI'));
   if b ? 'ended' then b:=b||jsonb_build_object('ended',r.started+make_interval(secs=>(b->>'duration')::int));end if;
   update jfl_live.rooms set body=b,started=r.started,rev=rev+1,editor=u where id=r.id returning * into r;
  elsif op='save' then
   if jsonb_typeof(payload->'teams') is distinct from 'array' or jsonb_array_length(payload->'teams')<>2 or octet_length(payload::text)>100000 then raise exception 'Invalid teams';end if;
   if r.live then
    payload:=payload-'ended'-'duration';
    if r.body ? 'ended' then payload:=payload||jsonb_build_object('ended',r.body->'ended','duration',r.body->'duration');end if;
   end if;
   if r.original is null then
    insert into jfl_live.contributors(uid,draft_id) values(u,r.id) on conflict do nothing;
   end if;
   update jfl_live.rooms set body=payload,rev=rev+1,editor=u where id=r.id returning * into r;
  elsif op='stop' and r.live and not (r.body ? 'ended') then
   update jfl_live.rooms set body=r.body||jsonb_build_object('ended',now(),'duration',greatest(1,floor(extract(epoch from now()-r.started))::int)),rev=rev+1,editor=u where id=r.id returning * into r;
  elsif op='publish' then
   b:=r.body;dt:=(r.started at time zone 'America/Toronto')::date;mode:=b->>'type';friendly:=coalesce((b->>'friendly')::boolean,false);star:=nullif(b->>'motm','');
   if (b->>'duration') is null or (b->>'duration')::int not between 1 and 86400 or (r.live and b->>'ended' is null) then raise exception 'Duration required';end if;
   if dt<'2026-01-01' and not r.live and r.original is null then raise exception '2026+';end if;
   if mode is null or mode not in ('scrimmage','vs') or jsonb_typeof(b->'events') is distinct from 'array' or length(b->>'notes')>3000 then raise exception 'Invalid match';end if;
   for i in 0..1 loop
    tm:=b->'teams'->i;side:='{}';
    if jsonb_typeof(tm->'roster') is distinct from 'array' or coalesce(length(trim(tm->>'label')),0) not between 1 and 48 or coalesce(tm->>'color','') !~ '^#[a-fA-F0-9]{6}$' then raise exception 'Invalid team';end if;
    for p in select value from jsonb_array_elements(tm->'roster') loop
     nm:=trim(p->>'n');
     if exists(select from jsonb_each(p) z where z.key in ('dribbles','attempts','completed','tackles') and (jsonb_typeof(z.value)<>'number' or z.value::text !~ '^[0-9]{1,4}$')) or (p ? 'completed')<>(p ? 'attempts') or (p->>'completed')::int>(p->>'attempts')::int then raise exception 'Invalid individual stats';end if;
     if p->>'entry' is not null and (p->>'entry')::int not between 0 and (b->>'duration')::int then raise exception 'Invalid substitution time';end if;
     if coalesce(length(nm),0) not between 1 and 64 or nm<>p->>'n' or lower(nm)=any(used) or lower(nm)='n/a' or coalesce(p->>'status','') not in ('start','sub','bench') then raise exception 'Invalid roster';end if;
     used:=array_append(used,lower(nm));
     if p->>'status'<>'bench' then side:=array_append(side,nm);played:=array_append(played,nm);end if;
    end loop;
    if not(coalesce(tm->>'captain','')=any(side)) or not(coalesce(tm->>'keeper','')=any(side)) or not exists(select from jsonb_array_elements(tm->'roster') a where a->>'status'='start') then raise exception 'Captain, starters and goalkeeper required';end if;
    for ev in select value from jsonb_array_elements(b->'events') loop
     if coalesce(ev->>'t','') not in ('0','1') or jsonb_typeof(ev->'t')<>'number' or coalesce(ev->>'og','') not in ('0','1') or jsonb_typeof(ev->'og')<>'number' then raise exception 'Invalid goal';end if;
     if (ev->>'t')::int<>i then continue;end if;
     if not(coalesce(ev->>'s','')=any(side)) or coalesce(ev->>'kind','') not in ('','free','corner','head','pen','tap','open') or (ev->>'m')::int not between 0 and 1440 or (ev->>'sec')::int not between 0 and (b->>'duration')::int then raise exception 'Invalid scorer or goal';end if;
     if coalesce(ev->>'a','')<>'' and (not((ev->>'a')=any(side)) or ev->>'a'=ev->>'s' or ev->>'og'='1') then raise exception 'Invalid assist';end if;
     j:=case when ev->>'og'='1' then 2-i else i+1 end;
     goals[j]:=goals[j]+1;if ev->>'og'='0' then normal[j]:=normal[j]+1;end if;
    end loop;
    shots:=(tm->>'shots')::int;
    if shots is null or shots not between normal[i+1] and 999 then raise exception 'Invalid shots';end if;
   end loop;
   if friendly then star:=null;elsif star is not null and not(star=any(played)) then raise exception 'Invalid MOTM';end if;
   for i in 0..1 loop
    tm:=b->'teams'->i;opp:=b->'teams'->(1-i);plist:='[]';
    for p in select value from jsonb_array_elements(tm->'roster') where value->>'status'<>'bench' loop
     nm:=p->>'n';
     select plist||jsonb_build_array(jsonb_build_object('n',nm,'g',count(*) filter(where e->>'s'=nm and e->>'og'='0'),'a',count(*) filter(where e->>'a'=nm),'o',count(*) filter(where e->>'s'=nm and e->>'og'='1'),'c',case when nm=tm->>'keeper' and goals[2-i]=0 then 1 else 0 end,'keeper',nm=tm->>'keeper','captain',nm=tm->>'captain','starter',p->>'status'='start')||jsonb_strip_nulls(jsonb_build_object('dribbles',p->'dribbles','attempts',p->'attempts','completed',p->'completed','tackles',p->'tackles'))) into plist from jsonb_array_elements(b->'events') e;
    end loop;
    teams:=teams||jsonb_build_array(jsonb_build_object('name',case when mode='vs' then (array['Sec 5','Sec 4'])[i+1] else (array['Team A','Team B'])[i+1] end,'label',tm->>'label','color',tm->>'color','players',plist,'shots',(tm->>'shots')::int,'saves',(opp->>'shots')::int-normal[2-i],'keeper',tm->>'keeper','captain',tm->>'captain'));
   end loop;
   if r.original is null then
    insert into public.games(date,type,teams,events,match_notes,motm,friendly,ts,match_log)
     values(dt,mode,teams,b->'events',b->>'notes',star,friendly,(extract(epoch from r.started)*1000)::bigint,jsonb_build_object('started',r.started,'body',b)) returning id into target;
    insert into jfl_live.contributors(uid,game_id)
     select p.id,target from public.profiles p where p.id in (u,r.creator,r.editor)
      or exists(select from jfl_live.contributors c where c.draft_id=r.id and c.uid=p.id)
     on conflict do nothing;
   else
    update public.games set date=dt,ts=(extract(epoch from r.started)*1000)::bigint,teams=teams,type=mode,events=b->'events',match_notes=b->>'notes',motm=star,friendly=friendly,match_log=jsonb_build_object('started',r.started,'body',b)
    where games.id=r.original and games.ts=r.base_ts returning games.id into target;
    if target is null then raise exception 'Match changed';end if;
   end if;
   delete from jfl_live.rooms where id=r.id;return jsonb_build_object('game',target);
  else raise exception 'Invalid operation';end if;
 end if;
 return jsonb_build_object('id',r.id,'rev',r.rev,'started',r.started,'live',r.live,'body',r.body,'now',now(),'owner',r.creator=u,'editing',r.original is not null,'by',(select name from public.profiles where id=r.editor));
end $function$
;
revoke all on function public.jfl_log27(text,uuid,integer,jsonb) from public,anon;
grant execute on function public.jfl_log27(text,uuid,integer,jsonb) to authenticated;