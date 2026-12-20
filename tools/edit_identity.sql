CREATE OR REPLACE FUNCTION public.jfl_edit_identity(account_id uuid, expected_name text, new_name text, given_name text, family_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 oldn text; oldk text; newk text; src text; dst text;
 nn text:=btrim(regexp_replace(new_name,'[[:space:]]+',' ','g'));
 fn text:=btrim(regexp_replace(given_name,'[[:space:]]+',' ','g'));
 ln text:=btrim(regexp_replace(family_name,'[[:space:]]+',' ','g'));
begin
 if not coalesce(public.jfl_admin(),false) then raise exception 'Admin access required'; end if;
 if nn is null or length(nn)>40 or nn !~ '^[[:upper:]][.](-[[:upper:]][.]| [[:upper:]][.])? [[:upper:]][[:alpha:]''’-]*( [[:alpha:]][[:alpha:]''’-]*)*$'
 or fn is null or ln is null or length(fn) not between 1 and 60 or length(ln) not between 1 and 60
 or fn !~ '^[[:alpha:]][[:alpha:] .''’-]*$' or ln !~ '^[[:alpha:]][[:alpha:] .''’-]*$'
 then raise exception 'JFL_INVALID_NAME';end if;
 lock table public.profiles in share row exclusive mode;
 select p.name,p.name_key into strict oldn,oldk from public.profiles p where p.id=$1;
 if oldn is distinct from expected_name then raise exception 'JFL_STALE';end if;
 newk:=lower(nn);src:=to_jsonb(oldn)::text;dst:=to_jsonb(nn)::text;
 if oldn<>nn then
  -- Retire only untouched edit copies. Changes or live sheets still block renaming.
  delete from jfl_live.rooms r using public.games g
   where r.original=g.id and not r.live and r.rev=1 and r.body=g.match_log->'body'
   and position(src in r.body::text)>0;
  if exists(select from jfl_live.rooms r where position(src in r.body::text)>0 or exists(select from public.games g where g.id=r.original and position(src in g.teams::text)>0)) then raise exception 'JFL_IN_MATCH';end if;
  if oldk<>newk and (
   exists(select from public.players where name_key=newk)
   or exists(select from public.positions where name_key=newk)
   or exists(select from public.profiles where name_key=newk)
   or exists(select from public.settings where key in ('photo:'||newk,'bio:'||newk))
   or exists(select from public.jfl_group_guests where player_key=newk)
   or exists(select from public.games where position(to_jsonb(newk)::text in lower(teams::text))>0)
   or exists(select from public.awards where lower(player)=newk)
  ) then raise exception 'JFL_DUPLICATE';end if;
  perform public.jfl_rename($1,nn);
  update public.players set name_key=newk,name=nn where name_key=oldk;
  update public.positions set name_key=newk,name=nn where name_key=oldk;
  update public.games set teams=replace(teams::text,src,dst)::jsonb,events=replace(events::text,src,dst)::jsonb,
   motm=case when motm=oldn then nn else motm end,
   match_log=case when match_log->'body'->'teams' is not null and match_log->'body'->'events' is not null then
    jsonb_set(jsonb_set(match_log,'{body,teams}',replace((match_log#>'{body,teams}')::text,src,dst)::jsonb),
    '{body,events}',replace((match_log#>'{body,events}')::text,src,dst)::jsonb)
    else match_log end
   where motm=oldn or position(src in teams::text)>0 or position(src in events::text)>0 or position(src in match_log::text)>0;
  update public.games set match_log=jsonb_set(match_log,'{body,motm}',to_jsonb(nn)) where match_log#>>'{body,motm}'=oldn;
  update public.awards set player=nn where player=oldn;
  update public.submissions set name=nn where name=oldn;
  update public.jfl_group_members gm set player=nn where gm.player=oldn and gm.account_id=$1;
  update public.jfl_group_guests set player_key=newk,player=nn where player_key=oldk;
  update public.jfl_daily_cards set player=nn where player=oldn;
  update public.jfl_comments set player_key=newk where player_key=oldk;
  update public.settings set key=split_part(key,':',1)||':'||newk where key in ('photo:'||oldk,'bio:'||oldk);
  update public.settings set value=jsonb_set(value,'{player}',to_jsonb(nn)) where key like 'honour:%' and value->>'player'=oldn;
  update public.settings set value=replace(value::text,to_jsonb(oldk)::text,to_jsonb(newk)::text)::jsonb where key='career-roster' and value ? oldk;
  update public.lineups set slots=replace(slots::text,src,dst)::jsonb where position(src in slots::text)>0;
  update public.jfl_user_lineups set slots=replace(slots::text,src,dst)::jsonb where position(src in slots::text)>0;
  update public.league_polls set candidates=replace(candidates::text,src,dst)::jsonb where position(src in candidates::text)>0;
  update public.league_votes set choice=nn where choice=oldn;
 end if;
 insert into public.players(name_key,name,first,last) values(newk,nn,fn,ln)
 on conflict(name_key) do update set name=excluded.name,first=excluded.first,last=excluded.last,ts=(extract(epoch from now())*1000)::bigint;
end $function$
;
revoke all on function public.jfl_edit_identity(uuid,text,text,text,text) from public,anon;
grant execute on function public.jfl_edit_identity(uuid,text,text,text,text) to authenticated;