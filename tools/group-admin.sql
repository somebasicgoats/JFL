-- Players without a login can also be placed on a group roster.
create table public.jfl_group_guests(
 player_key text primary key, player text not null, group_id text not null
);
alter table public.jfl_group_guests enable row level security;
revoke all on public.jfl_group_guests from public,anon,authenticated;
grant select on public.jfl_group_guests to anon,authenticated;
create policy read_guest_groups on public.jfl_group_guests for select using(true);

create function public.jfl_claim_membership() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from public.jfl_group_guests where player_key=lower(trim(new.player));
 return new;
end $$;
revoke all on function public.jfl_claim_membership() from public,anon,authenticated;
create trigger claim_membership after insert or update on public.jfl_group_members
 for each row execute function public.jfl_claim_membership();

create function public.jfl_manage_member(person text, destination text, previous text)
returns void language plpgsql security definer set search_path='' as $$
declare k text:=lower(trim(person)); account uuid; label text; prior text;
begin
 if public.jfl_admin() is not true then raise exception 'admin'; end if;
 if destination is not null and not exists(
  select 1 from public.settings s cross join lateral jsonb_array_elements(case when jsonb_typeof(s.value)='array' then s.value else '[]'::jsonb end) g
  where s.key='groups' and g->>'id'=destination
 ) then raise exception 'group'; end if;
 lock table public.jfl_group_members,public.jfl_group_guests in share row exclusive mode;
 select m.group_id,m.account_id into prior,account from public.jfl_group_members m where lower(trim(m.player))=k;
 if prior is null then select g.group_id into prior from public.jfl_group_guests g where g.player_key=k; end if;
 if prior is distinct from previous then raise exception 'stale'; end if;
 delete from public.jfl_group_guests where player_key=k;
 if destination is null then
  delete from public.jfl_group_members where account_id=account;
  return;
 end if;
 select p.id,p.name into account,label from public.profiles p where lower(trim(p.name))=k;
 if account is not null then
  insert into public.jfl_group_members(account_id,player,group_id) values(account,label,destination)
  on conflict(account_id) do update set player=excluded.player,group_id=excluded.group_id;
 else
  select p.name into strict label from public.players p where lower(trim(p.name))=k;
  insert into public.jfl_group_guests values(k,label,destination);
 end if;
end $$;
revoke all on function public.jfl_manage_member(text,text,text) from public,anon,authenticated;
grant execute on function public.jfl_manage_member(text,text,text) to authenticated;
