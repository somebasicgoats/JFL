-- Public totals are available only after explicit publication. Individual ballots stay private.
create or replace function public.jfl_ballot26() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('window',(now() at time zone 'America/Toronto')::date between date '2026-12-12' and date '2026-12-24',
 'admin',public.is_admin(),'categories',jsonb_agg(jsonb_build_object(
 'category',c.category,'slots',c.slots,'phase',c.phase,'revision',c.revision,'winner',case when c.phase='published' then c.winner end,
 'entries',case when c.phase<>'draft' or public.is_admin() then c.entries else '[]'::jsonb end,
 'mine',(select choice from jfl_awards.votes v where v.category=c.category and voter=auth.uid()),
 'limit',c.rank_count,
 'source',case when public.is_admin() then c.nomination_source end,
 'ranking',(select ranking from jfl_awards.votes v where v.category=c.category and voter=auth.uid()),
 'results',case when c.category='player' and (public.is_admin() or c.phase='published') then
  (select jsonb_agg(to_jsonb(r) order by place,candidate) from jfl_awards.tally26() r) end,
 'counts',case when public.is_admin() or (c.phase='published' and c.slots>1) then (select jsonb_object_agg(choice,n) from
 (select choice,count(*) n from jfl_awards.votes v where v.category=c.category group by choice) t) end)))
 from jfl_awards.categories c
$$;
