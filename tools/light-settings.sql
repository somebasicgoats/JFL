-- Keep existing settings untouched. Use a security-invoker view to preserve the original RLS.
create or replace view public.jfl_light_settings with (security_invoker=true) as
select s.key,
case
  when (s.key like 'photo:%' or s.key like 'team-logo:%') and jsonb_typeof(s.value)='string' and (s.value #>> '{}') ~ '^data:image/webp;base64,[A-Za-z0-9+/=]+$'
    then to_jsonb('/api/image?k=' || encode(convert_to(s.key,'UTF8'),'hex') || '&v=' || md5(s.value #>> '{}'))
  when s.key='groups' and jsonb_typeof(s.value)='array' then
    coalesce((select jsonb_agg(case when jsonb_typeof(item->'logo')='string' and item->>'logo' ~ '^data:image/webp;base64,[A-Za-z0-9+/=]+$' and item->>'id' is not null
      then jsonb_set(item,'{logo}',to_jsonb('/api/image?k=' || encode(convert_to('groups','UTF8'),'hex') || '&g=' || encode(convert_to(item->>'id','UTF8'),'hex') || '&v=' || md5(item->>'logo')))
      else item end order by ordinality) from jsonb_array_elements(s.value) with ordinality as elem(item,ordinality)), '[]'::jsonb)
  else s.value
end as value from public.settings s;
revoke all on public.jfl_light_settings from public,anon,authenticated;
grant select on public.jfl_light_settings to anon,authenticated;
