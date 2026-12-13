-- Apply after rank26.sql. Only the league can change an unused draft.
create or replace function public.jfl_slots26(cat text, rev int, size_in int)
returns void language plpgsql security definer set search_path='' as $$
declare c jfl_awards.categories;
begin
 if auth.uid() is null or public.is_admin() is not true then raise exception 'admin'; end if;
 select * into strict c from jfl_awards.categories where category=cat for update;
 if c.revision is distinct from rev then raise exception 'stale'; end if;
 if c.phase<>'draft' or c.slots=1 or c.nomination_source<>'manual'
    or exists(select 1 from jfl_awards.votes where category=cat) then raise exception 'locked'; end if;
 if size_in is null or size_in not between 2 and 100 or size_in<jsonb_array_length(c.entries)
    then raise exception 'size'; end if;
 update jfl_awards.categories set slots=size_in,revision=revision+1,
   rank_count=case when cat='player' then size_in else rank_count end where category=cat;
end $$;
revoke all on function public.jfl_slots26(text,int,int) from public,anon,authenticated;
grant execute on function public.jfl_slots26(text,int,int) to authenticated;
